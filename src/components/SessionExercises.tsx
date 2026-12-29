import { ArrowDown, ArrowUp, Check, ChevronDown, Minus, Plus, StickyNote, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { buildSessionExercise, emptySet, lastPerformance, newTemplateExercise } from '../db/actions'
import { clock, formatSet, num } from '../lib/format'
import { bestSet, delta } from '../lib/progress'
import { fmtShort } from '../lib/dates'
import { useApp } from '../state/AppData'
import type { Metric, Session, SessionExercise, SetLog } from '../types'
import { ExercisePicker } from './pickers'
import { Button, IconButton, MinSecInput, NumberInput, cx, toast } from './ui'

const HEAD: Record<Metric, string[]> = {
  weight: ['Weight (kg)', 'Reps'], reps: ['Reps'], time: ['Duration'], distance: ['Distance (m)', 'Time (s)'],
}

function SetInputs({ metric, set, n, onChange }: { metric: Metric; set: SetLog; n: number; onChange: (p: Partial<SetLog>) => void }) {
  const l = `Set ${n}`
  if (metric === 'time') return <MinSecInput label={`${l} duration`} value={set.duration} onChange={(duration) => onChange({ duration })} />
  if (metric === 'distance')
    return (
      <>
        <NumberInput label={`${l} distance in metres`} value={set.distance} onChange={(distance) => onChange({ distance })} />
        <NumberInput label={`${l} time in seconds`} value={set.duration} onChange={(duration) => onChange({ duration })} />
      </>
    )
  return (
    <>
      {metric === 'weight' && <NumberInput label={`${l} weight in kg`} value={set.weight} onChange={(weight) => onChange({ weight })} />}
      <NumberInput integer label={`${l} reps`} value={set.reps} onChange={(reps) => onChange({ reps })} />
    </>
  )
}

function Stepper({ label, onDown, onUp, down, up }: { label: string; onDown: () => void; onUp: () => void; down: string; up: string }) {
  const c = 'min-h-12 flex-1 rounded-lg bg-bg font-semibold tabular-nums active:scale-95 transition'
  return (
    <div role="group" aria-label={label} className="flex flex-1 gap-1">
      <button type="button" className={c} onClick={onDown}>{down}</button>
      <button type="button" className={c} onClick={onUp}>{up}</button>
    </div>
  )
}

/** Thumb-sized controls for the set that is up next. */
function QuickAdjust({ metric, set, step, onChange, onDone, n }: {
  metric: Metric; set: SetLog; step: number; n: number; onChange: (p: Partial<SetLog>) => void; onDone: () => void
}) {
  const bump = (key: 'weight' | 'reps' | 'duration' | 'distance', d: number) =>
    onChange({ [key]: Math.max(0, Math.round(((set[key] ?? 0) + d) * 100) / 100) })
  return (
    <div className="mt-1 mb-2 rounded-xl bg-raised p-2">
      <div className="flex gap-3">
        {metric === 'weight' && (
          <Stepper label="Weight" down={`−${num(step)} kg`} up={`+${num(step)} kg`} onDown={() => bump('weight', -step)} onUp={() => bump('weight', step)} />
        )}
        {(metric === 'weight' || metric === 'reps') && (
          <Stepper label="Reps" down="−1" up="+1" onDown={() => bump('reps', -1)} onUp={() => bump('reps', 1)} />
        )}
        {metric === 'time' && <Stepper label="Duration" down="−5 s" up="+5 s" onDown={() => bump('duration', -5)} onUp={() => bump('duration', 5)} />}
        {metric === 'distance' && <Stepper label="Distance" down="−5 m" up="+5 m" onDown={() => bump('distance', -5)} onUp={() => bump('distance', 5)} />}
      </div>
      <Button variant="primary" className="mt-2 w-full" onClick={onDone}><Check size={20} strokeWidth={3} />Set {n} done</Button>
    </div>
  )
}

function ExerciseCard({ ex, open, live, onToggle, onChange, onRemove, onMove, first, last, prev }: {
  ex: SessionExercise
  open: boolean
  live: boolean
  onToggle: () => void
  onChange: (fn: (e: SessionExercise) => SessionExercise, ticked?: boolean) => void
  onRemove: () => void
  onMove: (d: -1 | 1) => void
  first: boolean
  last: boolean
  prev: ReturnType<typeof lastPerformance>
}) {
  const { settings } = useApp()
  const ref = useRef<HTMLDivElement>(null)
  const [noteOpen, setNoteOpen] = useState(!!ex.notes)
  const wasOpen = useRef(open)
  useEffect(() => {
    if (open && !wasOpen.current) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    wasOpen.current = open
  }, [open])

  const done = ex.sets.filter((s) => s.done)
  const next = ex.sets.findIndex((s) => !s.done)
  const patch = (id: string, p: Partial<SetLog>, ticked = false) =>
    onChange((e) => {
      const i = e.sets.findIndex((s) => s.id === id)
      return {
        ...e,
        sets: e.sets.map((s, k) => {
          if (k === i) return { ...s, ...p }
          // A new weight carries over to the sets still ahead.
          if (k > i && !s.done && 'weight' in p) return { ...s, weight: p.weight ?? null }
          return s
        }),
      }
    }, ticked)
  const samePrev = prev && prev.exercise.metric === ex.metric ? prev : undefined
  const diff = samePrev && done.length ? delta(ex.metric, bestSet(ex.metric, done), samePrev.top) : null
  const complete = next === -1

  return (
    <div ref={ref} className={cx('scroll-my-28 rounded-2xl bg-surface', open && 'ring-1 ring-line')}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="min-w-0 flex-1">
          <span className={cx('block break-words', open ? 'wide text-xl' : 'text-lg font-bold', complete && !open && 'text-muted')}>{ex.name}</span>
          <span className="mt-2 flex items-center gap-1" aria-label={`${done.length} of ${ex.sets.length} sets done`}>
            {ex.sets.map((s) => (
              <span key={s.id} className={cx('h-1.5 max-w-10 flex-1 rounded-full transition-colors', s.done ? 'bg-accent' : 'bg-line')} />
            ))}
            <span className="ml-2 text-sm text-muted tabular-nums">{done.length}/{ex.sets.length}</span>
          </span>
        </span>
        {complete && !open ? <Check size={22} strokeWidth={3} className="text-good" /> : <ChevronDown size={20} className={cx('text-muted transition', open && 'rotate-180')} />}
      </button>
      {open && (
        <div className="px-4 pb-3">
          <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
            {ex.target && <><dt className="text-muted">Target</dt><dd className="font-semibold">{ex.target}</dd></>}
            <dt className="text-muted">Last time</dt>
            <dd className="font-semibold">
              {samePrev ? `${samePrev.sets.map((s) => (ex.metric === 'time' ? clock(s.duration ?? 0) : formatSet(ex.metric, s))).join(', ')} (${fmtShort(samePrev.session.date)})` : 'No record yet'}
            </dd>
            {diff && (
              <><dt className="text-muted">Best set</dt><dd className={cx('font-semibold', diff.dir > 0 ? 'text-good' : diff.dir < 0 ? 'text-bad' : '')}>{diff.text}{diff.dir !== 0 && ' vs last time'}</dd></>
            )}
          </dl>
          <div className="mb-1 flex gap-2 text-center text-sm text-muted">
            <span className="w-9">Set</span>
            {HEAD[ex.metric].map((h) => <span key={h} className="flex-1">{h}</span>)}
            <span className="w-12">Done</span>
          </div>
          {ex.sets.map((s, i) => (
            <div key={s.id}>
              <div className={cx('flex items-center gap-2 rounded-xl py-1', s.done && 'opacity-80')}>
                <span className="w-9 text-center font-bold tabular-nums">{i + 1}</span>
                <div className="flex min-w-0 flex-1 gap-2 *:min-w-0 *:flex-1">
                  <SetInputs metric={ex.metric} set={s} n={i + 1} onChange={(p) => patch(s.id, p)} />
                </div>
                <button
                  type="button" role="checkbox" aria-checked={s.done} aria-label={`Set ${i + 1} done`}
                  onClick={() => patch(s.id, { done: !s.done }, !s.done)}
                  className={cx('grid size-12 shrink-0 place-items-center rounded-xl transition', s.done ? 'pop bg-accent text-on-accent' : 'border-2 border-line text-transparent hover:border-muted')}
                >
                  <Check size={22} strokeWidth={3} />
                </button>
              </div>
              {live && i === next && (
                <QuickAdjust metric={ex.metric} set={s} n={i + 1} step={settings.weightStep} onChange={(p) => patch(s.id, p)} onDone={() => patch(s.id, { done: true }, true)} />
              )}
            </div>
          ))}
          <div className="mt-2 flex gap-2">
            <Button className="flex-1 px-2!" onClick={() => onChange((e) => ({ ...e, sets: [...e.sets, emptySet(e.sets.at(-1))] }))}><Plus size={18} />Add set</Button>
            <Button className="flex-1 px-2!" disabled={ex.sets.length < 2} onClick={() => onChange((e) => ({ ...e, sets: e.sets.slice(0, -1) }))}><Minus size={18} />Remove set</Button>
          </div>
          {noteOpen && (
            <textarea
              aria-label={`Notes for ${ex.name}`} rows={2} className="field mt-2" placeholder="Notes for this exercise"
              value={ex.notes} onChange={(e) => { const notes = e.target.value; onChange((x) => ({ ...x, notes })) }}
            />
          )}
          <div className="mt-1 flex justify-between">
            <IconButton label="Notes" onClick={() => setNoteOpen((v) => !v)} aria-pressed={noteOpen}><StickyNote size={19} /></IconButton>
            <IconButton label="Move exercise up" disabled={first} onClick={() => onMove(-1)}><ArrowUp size={19} /></IconButton>
            <IconButton label="Move exercise down" disabled={last} onClick={() => onMove(1)}><ArrowDown size={19} /></IconButton>
            <IconButton label={`Remove ${ex.name} from this workout`} onClick={onRemove}><Trash2 size={19} /></IconButton>
          </div>
        </div>
      )}
    </div>
  )
}

/** Set tracker used by Workout Mode (live) and by the editor for finished workouts. */
export function SessionExercises({ session, onChange, live = false, onSetDone }: {
  session: Session
  onChange: (fn: (s: Session) => Session) => void
  live?: boolean
  onSetDone?: () => void
}) {
  const { sessions } = useApp()
  const [picking, setPicking] = useState(false)
  const firstOpen = session.exercises.find((e) => e.sets.some((s) => !s.done))?.id ?? null
  const [openId, setOpenId] = useState<string | null>(live ? firstOpen : null)
  const list = session.exercises
  // Compare only with workouts from before this one.
  const earlier = sessions.filter((s) => s.id !== session.id && (s.date < session.date || (s.date === session.date && s.startedAt < session.startedAt)))

  const update = (id: string, fn: (e: SessionExercise) => SessionExercise, ticked?: boolean) => {
    onChange((s) => ({ ...s, exercises: s.exercises.map((e) => (e.id === id ? fn(e) : e)) }))
    if (!ticked) return
    onSetDone?.()
    const i = list.findIndex((e) => e.id === id)
    if (live && list[i].sets.filter((s) => !s.done).length <= 1) {
      const next = [...list.slice(i + 1), ...list.slice(0, i)].find((e) => e.sets.some((s) => !s.done))
      setOpenId(next?.id ?? null)
    }
  }
  return (
    <div className="grid gap-2">
      {list.map((ex, i) => (
        <ExerciseCard
          key={ex.id} ex={ex} live={live} open={openId === ex.id} first={i === 0} last={i === list.length - 1}
          prev={lastPerformance(earlier, ex.exerciseId)}
          onToggle={() => setOpenId(openId === ex.id ? null : ex.id)}
          onChange={(fn, ticked) => update(ex.id, fn, ticked)}
          onMove={(d) => onChange((s) => {
            const a = [...s.exercises]
            ;[a[i], a[i + d]] = [a[i + d], a[i]]
            return { ...s, exercises: a }
          })}
          onRemove={() => {
            onChange((s) => ({ ...s, exercises: s.exercises.filter((e) => e.id !== ex.id) }))
            toast(`${ex.name} removed`, () => onChange((s) => ({ ...s, exercises: [...s.exercises.slice(0, i), ex, ...s.exercises.slice(i)] })))
          }}
        />
      ))}
      <Button onClick={() => setPicking(true)}><Plus size={18} />Add exercise</Button>
      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(x) => {
            setPicking(false)
            const added = { ...buildSessionExercise(newTemplateExercise(x), x, earlier), target: '' }
            onChange((s) => ({ ...s, exercises: [...s.exercises, added] }))
            setOpenId(added.id)
          }}
        />
      )}
    </div>
  )
}
