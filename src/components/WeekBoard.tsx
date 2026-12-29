import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { ArrowLeftRight, Check, GripVertical, Moon, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  buildSession, changePlanEntry, movePlanEntry, planTemplate, saveSession, setRestDay,
} from '../db/actions'
import { db } from '../db/db'
import { DAY_NAMES, dayName, fmtDate, fmtShort, mondayOf, today, weekDays } from '../lib/dates'
import { useApp } from '../state/AppData'
import type { PlanEntry, Session, Template } from '../types'
import { WorkoutList } from './pickers'
import { Button, GROUP_BG, IconButton, Segmented, Sheet, cx, toast } from './ui'
import { useStart } from './useStart'

interface Item { key: string; entry: PlanEntry | null; session: Session | null }

export const dayItems = (date: string, plan: PlanEntry[], sessions: Session[]): Item[] => {
  const entries = plan.filter((p) => p.date === date)
  const linked = new Set(plan.map((p) => p.sessionId).filter(Boolean))
  return [
    ...entries.map((entry) => ({
      key: entry.id, entry, session: sessions.find((s) => s.id === entry.sessionId) ?? null,
    })),
    ...sessions.filter((s) => s.date === date && !linked.has(s.id)).map((session) => ({ key: session.id, entry: null, session })),
  ]
}

/** "Planned Strength A" or "Planned for Wednesday" when reality differed from the plan. */
export const plannedNote = (s: Session) =>
  !s.planned
    ? null
    : s.planned.name !== s.name
      ? `Planned: ${s.planned.name}${s.planned.date !== s.date ? `, ${dayName(s.planned.date)}` : ''}`
      : s.planned.date !== s.date
        ? `Planned for ${dayName(s.planned.date)}`
        : null

function Chip({ item, onOpen }: { item: Item; onOpen: () => void }) {
  const { entry, session } = item
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.key, disabled: !entry || !!session })
  const done = !!session
  const group = session?.group ?? entry!.group
  const missed = !done && entry!.date < today() && group !== 'recovery'
  const note = session && plannedNote(session)
  const status = done ? 'Completed' : missed ? 'Not done' : 'Planned'
  return (
    <div
      ref={setNodeRef}
      style={transform ? { transform: `translate(${transform.x}px,${transform.y}px)` } : undefined}
      className={cx(
        'relative flex min-h-12 items-stretch overflow-hidden rounded-xl transition-colors',
        done ? 'bg-raised' : 'border border-line bg-surface',
        isDragging && 'z-30 shadow-2xl shadow-black/60 bg-raised!',
      )}
    >
      <span className={cx('w-1.5 shrink-0', GROUP_BG[group], missed && 'opacity-40')} />
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 px-3 py-2 text-left">
        <span className={cx('block leading-tight font-semibold break-words', missed && 'text-muted')}>{session?.name ?? entry!.name}</span>
        <span className="block text-sm text-muted">{note ?? status}</span>
      </button>
      {done ? (
        <span className="grid w-10 shrink-0 place-items-center text-good" aria-hidden="true"><Check size={20} strokeWidth={3} /></span>
      ) : (
        <button
          type="button" {...attributes} {...listeners}
          aria-label={`Drag ${entry!.name} to another day`}
          className="grid w-10 shrink-0 cursor-grab touch-none place-items-center text-muted"
        >
          <GripVertical size={18} />
        </button>
      )}
    </div>
  )
}

function Day({ date, items, onAdd, onOpen }: { date: string; items: Item[]; onAdd: () => void; onOpen: (i: Item) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: date })
  const isToday = date === today()
  return (
    <div
      ref={setNodeRef}
      className={cx(
        'flex gap-3 rounded-2xl p-2 transition-colors xl:min-h-44 xl:flex-col xl:gap-2',
        isOver ? 'bg-raised' : isToday ? 'bg-surface' : '',
      )}
    >
      <div className="flex w-11 shrink-0 flex-col justify-center text-center xl:w-auto xl:flex-row xl:items-baseline xl:justify-between xl:px-1">
        <span className={cx('text-sm font-semibold', isToday ? 'text-text' : 'text-muted')}>{dayName(date).slice(0, 3)}</span>
        <span className={cx('text-lg leading-tight font-bold tabular-nums', isToday && 'mx-auto grid size-8 place-items-center rounded-full bg-accent text-base text-on-accent xl:mx-0')}>
          {Number(date.slice(8))}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {items.map((i) => <Chip key={i.key} item={i} onOpen={() => onOpen(i)} />)}
        <button
          type="button"
          aria-label={`Add workout on ${dayName(date)}`}
          onClick={onAdd}
          className={cx(
            'flex min-h-12 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted transition hover:bg-raised hover:text-text',
            items.length ? 'hidden xl:flex' : 'border border-dashed border-line',
          )}
        >
          <Plus size={18} />Add
        </button>
      </div>
      {items.length > 0 && (
        <IconButton label={`Add another workout on ${dayName(date)}`} onClick={onAdd} className="self-center xl:hidden"><Plus size={20} /></IconButton>
      )}
    </div>
  )
}

export function WeekBoard({ monday }: { monday: string }) {
  const { plan, sessions } = useApp()
  const go = useNavigate()
  const [adding, setAdding] = useState<string | null>(null)
  const [open, setOpen] = useState<PlanEntry | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor))
  const move = async (entry: PlanEntry, date: string) => {
    if (entry.date === date) return
    await movePlanEntry(entry.id, date)
    toast(`${entry.name} moved to ${dayName(date)}`, () => movePlanEntry(entry.id, entry.date))
  }
  return (
    <DndContext
      sensors={sensors}
      onDragEnd={({ active, over }) => {
        const entry = plan.find((p) => p.id === active.id)
        if (entry && over) move(entry, String(over.id))
      }}
    >
      <div className="grid gap-1 xl:grid-cols-7">
        {weekDays(monday).map((d) => (
          <Day
            key={d} date={d} items={dayItems(d, plan, sessions)} onAdd={() => setAdding(d)}
            onOpen={(i) => (i.session ? go(`/session/${i.session.id}`) : setOpen(i.entry))}
          />
        ))}
      </div>
      {adding && <AddSheet date={adding} onClose={() => setAdding(null)} />}
      {open && <EntrySheet entry={open} onMove={move} onClose={() => setOpen(null)} />}
    </DndContext>
  )
}

export function AddSheet({ date, onClose, initial = 'plan' }: { date: string; onClose: () => void; initial?: 'plan' | 'done' }) {
  const { types, templates } = useApp()
  const go = useNavigate()
  const canLog = date <= today()
  const [mode, setMode] = useState<'plan' | 'done'>(canLog ? initial : 'plan')
  const pick = async (t: Template) => {
    onClose()
    if (mode === 'done') return go(`/log?date=${date}&template=${t.id}`)
    await planTemplate(date, t, types)
    toast(`${t.name} planned for ${dayName(date)}`)
  }
  return (
    <Sheet title={`${dayName(date)} ${fmtDate(date)}`} onClose={onClose}>
      {canLog && (
        <div className="mb-3">
          <Segmented
            label="What to add" value={mode} onChange={setMode}
            options={[{ value: 'plan', label: 'Plan it' }, { value: 'done', label: 'Already done' }]}
          />
        </div>
      )}
      {mode === 'plan' && (
        <Button
          className="mb-2 w-full"
          onClick={async () => {
            onClose()
            await setRestDay(date, templates.find((t) => t.id === 'rest'))
            toast(`${dayName(date)} is a rest day`)
          }}
        >
          <Moon size={18} />Mark as REST day
        </Button>
      )}
      <WorkoutList onPick={pick} />
    </Sheet>
  )
}

function EntrySheet({ entry, onMove, onClose }: { entry: PlanEntry; onMove: (e: PlanEntry, d: string) => void; onClose: () => void }) {
  const app = useApp()
  const go = useNavigate()
  const start = useStart()
  const [view, setView] = useState<'main' | 'change' | 'other'>('main')
  const template = app.templates.find((t) => t.id === entry.templateId) ?? null
  const canLog = entry.date <= today()
  const simple = entry.group === 'recovery' && !template?.exercises.length
  const days = weekDays(mondayOf(entry.date))

  if (view !== 'main') {
    return (
      <Sheet title={view === 'change' ? `Change ${entry.name} to` : 'What did you do instead?'} onClose={onClose}>
        <WorkoutList
          currentId={entry.templateId}
          onPick={async (t) => {
            onClose()
            if (view === 'other') return go(`/log?date=${entry.date}&template=${t.id}&plan=${entry.id}`)
            await changePlanEntry(entry.id, t, app.types)
            toast(`Changed to ${t.name}`)
          }}
        />
      </Sheet>
    )
  }
  return (
    <Sheet title={entry.name} onClose={onClose}>
      <p className="-mt-2 mb-4 text-muted">Planned for {dayName(entry.date)} {fmtShort(entry.date)}</p>
      <div className="grid gap-2">
        {!simple && (
          <Button variant="primary" onClick={() => { onClose(); start(template, entry) }}><Play size={18} fill="currentColor" />Start workout</Button>
        )}
        {canLog && (simple ? (
          <Button
            variant="primary"
            onClick={async () => {
              onClose()
              const s = buildSession({ template, entry, date: entry.date, exercises: app.exerciseMap, types: app.types, sessions: app.sessions })
              await saveSession(s)
              toast(`${entry.name} completed`)
            }}
          >
            <Check size={18} />Mark as completed
          </Button>
        ) : (
          <Button onClick={() => { onClose(); go(`/log?date=${entry.date}&template=${entry.templateId ?? ''}&plan=${entry.id}`) }}>
            <Check size={18} />Log it as completed
          </Button>
        ))}
        {canLog && <Button onClick={() => setView('other')}><ArrowLeftRight size={18} />I did something else</Button>}
        <Button onClick={() => setView('change')}><Pencil size={18} />Change workout</Button>
      </div>
      <h3 className="mt-5 mb-2 text-sm font-semibold text-muted">Move to</h3>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d, i) => (
          <button
            key={d} type="button" disabled={d === entry.date} aria-label={`Move to ${DAY_NAMES[i]}`}
            onClick={() => { onClose(); onMove(entry, d) }}
            className={cx('min-h-12 rounded-xl text-sm font-semibold', d === entry.date ? 'bg-text text-bg' : 'bg-raised hover:brightness-125')}
          >
            {DAY_NAMES[i].slice(0, 2)}
          </button>
        ))}
      </div>
      <Button
        variant="danger" className="mt-5 w-full"
        onClick={async () => {
          onClose()
          await db.plan.delete(entry.id)
          toast(`${entry.name} removed`, () => db.plan.add(entry))
        }}
      >
        <Trash2 size={18} />Remove from plan
      </Button>
    </Sheet>
  )
}
