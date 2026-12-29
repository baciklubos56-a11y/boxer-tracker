import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronLeft, Copy, CopyPlus, FolderInput, GripVertical, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Gone } from '../components/Gone'
import { ExercisePicker } from '../components/pickers'
import {
  Button, Empty, Field, IconButton, MinSecInput, NumberInput, PageHeader, Sheet, confirmDialog, cx, toast,
} from '../components/ui'
import { useStart } from '../components/useStart'
import {
  deleteTemplate, duplicateTemplate, newTemplateExercise, saveTemplate, updateTemplateExercises,
} from '../db/actions'
import { db } from '../db/db'
import { formatSet, formatTarget } from '../lib/format'
import { newId } from '../lib/id'
import { METRIC_LABEL } from '../lib/labels'
import { performances } from '../lib/progress'
import { useApp } from '../state/AppData'
import type { Exercise, Metric, Template, TemplateExercise } from '../types'

function Row({ item, ex, onOpen }: { item: TemplateExercise; ex: Exercise; onOpen: () => void }) {
  const { sessions } = useApp()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })
  const last = performances(sessions, ex.id).at(-1)
  return (
    <li
      ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx('relative flex items-stretch rounded-2xl', isDragging ? 'z-10 bg-raised shadow-2xl' : 'bg-surface')}
    >
      <button type="button" {...attributes} {...listeners} aria-label={`Reorder ${ex.name}`} className="grid w-11 shrink-0 cursor-grab touch-none place-items-center text-muted">
        <GripVertical size={20} />
      </button>
      <button type="button" onClick={onOpen} className="flex min-h-18 min-w-0 flex-1 items-center gap-3 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-tight font-bold break-words">{ex.name}</span>
          <span className="mt-1 block text-sm text-muted">
            {formatTarget(ex.metric, item)}{last && `. Last: ${formatSet(last.exercise.metric, last.top)}`}
          </span>
          {item.notes && <span className="mt-1 block text-sm break-words text-muted">{item.notes}</span>}
        </span>
        <Pencil size={17} className="mr-4 shrink-0 text-muted" />
      </button>
    </li>
  )
}

function EditSheet({ template, item, ex, onClose }: { template: Template; item: TemplateExercise; ex: Exercise; onClose: () => void }) {
  const { categories, templates } = useApp()
  const [d, setD] = useState(item)
  const [name, setName] = useState(ex.name)
  const [category, setCategory] = useState(ex.category)
  const [metric, setMetric] = useState<Metric>(ex.metric)
  const [moving, setMoving] = useState<'move' | 'copy' | null>(null)
  const set = (p: Partial<TemplateExercise>) => setD((x) => ({ ...x, ...p }))

  const save = async () => {
    const changed = (['reps', 'weight', 'duration', 'distance'] as const).some((k) => d[k] !== item[k])
    const saved = { ...d, sets: Math.min(30, Math.max(1, d.sets || 1)), targetsEditedAt: changed ? Date.now() : item.targetsEditedAt }
    await db.transaction('rw', db.exercises, db.templates, async () => {
      await db.exercises.update(ex.id, { name: name.trim() || ex.name, category, metric })
      await updateTemplateExercises(template.id, (l) => l.map((e) => (e.id === item.id ? saved : e)))
    })
    onClose()
    toast('Changes saved')
  }
  const duplicate = async () => {
    onClose()
    await updateTemplateExercises(template.id, (l) => l.flatMap((e) => (e.id === item.id ? [e, { ...e, id: newId() }] : [e])))
    toast(`${ex.name} duplicated`)
  }
  const remove = async () => {
    onClose()
    const before = template.exercises
    await updateTemplateExercises(template.id, (l) => l.filter((e) => e.id !== item.id))
    toast(`${ex.name} removed`, () => updateTemplateExercises(template.id, () => before))
  }
  const send = async (to: Template) => {
    const mode = moving
    onClose()
    await db.transaction('rw', db.templates, async () => {
      await updateTemplateExercises(to.id, (l) => [...l, { ...item, id: newId() }])
      if (mode === 'move') await updateTemplateExercises(template.id, (l) => l.filter((e) => e.id !== item.id))
    })
    toast(`${ex.name} ${mode === 'move' ? 'moved' : 'copied'} to ${to.name}`)
  }

  if (moving) {
    return (
      <Sheet title={`${moving === 'move' ? 'Move' : 'Copy'} ${ex.name} to`} onClose={onClose}>
        <ul className="divide-y divide-line">
          {templates.filter((t) => t.id !== template.id).map((t) => (
            <li key={t.id}><button type="button" onClick={() => send(t)} className="min-h-14 w-full text-left font-semibold">{t.name}</button></li>
          ))}
        </ul>
      </Sheet>
    )
  }
  return (
    <Sheet
      title="Edit exercise" onClose={onClose}
      footer={<><Button className="flex-1" onClick={onClose}>Cancel</Button><Button variant="primary" className="flex-1" onClick={save}>Save changes</Button></>}
    >
      <div className="grid gap-4">
        <Field label="Name" hint={name.trim() !== ex.name ? 'Renames it in every workout and in the library. Finished workouts keep the old name.' : undefined}>
          <input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Sets"><NumberInput integer label="Sets" value={d.sets} onChange={(n) => set({ sets: n ?? 0 })} /></Field>
          {(metric === 'weight' || metric === 'reps') && (
            <Field label="Reps"><input className="field text-center font-semibold" inputMode="text" placeholder="8 or 6–8" value={d.reps} maxLength={12} onChange={(e) => set({ reps: e.target.value })} /></Field>
          )}
          {metric === 'weight' && <Field label="Weight (kg)"><NumberInput label="Weight in kg" value={d.weight} onChange={(weight) => set({ weight })} /></Field>}
          {metric === 'time' && <Field label="Duration"><MinSecInput label="Duration" value={d.duration} onChange={(duration) => set({ duration })} /></Field>}
          {metric === 'distance' && <Field label="Distance (m)"><NumberInput label="Distance in metres" value={d.distance} onChange={(distance) => set({ distance })} /></Field>}
        </div>
        <Field label="Notes">
          <textarea className="field" rows={2} value={d.notes} placeholder="Tempo, grip, cues…" onChange={(e) => set({ notes: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((c) => <option key={c}>{c}</option>)}</select>
          </Field>
          <Field label="Each set records">
            <select className="field" value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>
              {Object.entries(METRIC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-line pt-4">
          <Button onClick={duplicate}><CopyPlus size={18} />Duplicate</Button>
          <Button onClick={() => setMoving('copy')}><Copy size={18} />Copy to…</Button>
          <Button onClick={() => setMoving('move')}><FolderInput size={18} />Move to…</Button>
          <Button variant="danger" onClick={remove}><Trash2 size={18} />Remove</Button>
        </div>
      </div>
    </Sheet>
  )
}

function DetailsSheet({ template, onClose }: { template: Template; onClose: () => void }) {
  const { types } = useApp()
  const go = useNavigate()
  const [d, setD] = useState(template)
  return (
    <Sheet
      title="Workout details" onClose={onClose}
      footer={
        <>
          <Button className="flex-1" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary" className="flex-1" disabled={!d.name.trim()}
            onClick={async () => { await saveTemplate({ ...d, name: d.name.trim(), exercises: template.exercises }); onClose(); toast('Changes saved') }}
          >
            Save changes
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Name"><input className="field" value={d.name} maxLength={50} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
        <Field label="Focus"><input className="field" value={d.focus} maxLength={60} placeholder="Strength + explosiveness" onChange={(e) => setD({ ...d, focus: e.target.value })} /></Field>
        <Field label="Training category" hint="Categories can be added in Settings.">
          <select className="field" value={d.typeId} onChange={(e) => setD({ ...d, typeId: e.target.value })}>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        </Field>
        <Field label="Notes"><textarea className="field" rows={3} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2 border-t border-line pt-4">
          <Button onClick={async () => { const id = await duplicateTemplate(template); onClose(); go(`/workouts/${id}`); toast('Workout duplicated') }}><CopyPlus size={18} />Duplicate</Button>
          <Button
            variant="danger"
            onClick={async () => {
              onClose()
              const ok = await confirmDialog({
                title: `Delete ${template.name}?`,
                body: 'It disappears from your workouts and from upcoming planned days. Finished workouts stay in the history.',
                action: 'Delete workout', danger: true,
              })
              if (!ok) return
              go('/workouts', { replace: true })
              await deleteTemplate(template.id)
              toast(`${template.name} deleted`)
            }}
          >
            <Trash2 size={18} />Delete
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

export default function TemplateEditor() {
  const { id } = useParams()
  const { templates, exerciseMap, types } = useApp()
  const go = useNavigate()
  const start = useStart()
  const [picking, setPicking] = useState(false)
  const [details, setDetails] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const template = templates.find((t) => t.id === id)
  if (!template) return <Gone what="This workout" to="/workouts" action="All workouts" />
  const items = template.exercises.filter((e) => exerciseMap.has(e.exerciseId))
  const edited = items.find((e) => e.id === editing)
  const type = types.find((t) => t.id === template.typeId)
  return (
    <div className="max-w-3xl">
      <Button variant="ghost" className="-ml-3 mb-1 px-3!" onClick={() => go('/workouts')}><ChevronLeft size={18} />Workouts</Button>
      <PageHeader
        title={template.name} sub={template.focus || type?.name}
        action={<IconButton label="Edit workout details" onClick={() => setDetails(true)}><Pencil size={20} /></IconButton>}
      />
      {template.notes && <p className="mb-4 whitespace-pre-wrap text-muted">{template.notes}</p>}
      <Button variant="primary" className="mb-4 min-h-14 w-full text-lg!" onClick={() => start(template)}><Play size={20} fill="currentColor" />START WORKOUT</Button>
      {items.length ? (
        <DndContext
          sensors={sensors} collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return
            void updateTemplateExercises(template.id, (l) =>
              arrayMove(l, l.findIndex((e) => e.id === active.id), l.findIndex((e) => e.id === over.id)))
          }}
        >
          <SortableContext items={items.map((e) => e.id)} strategy={verticalListSortingStrategy}>
            <ul className="grid gap-2">
              {items.map((e) => <Row key={e.id} item={e} ex={exerciseMap.get(e.exerciseId)!} onOpen={() => setEditing(e.id)} />)}
            </ul>
          </SortableContext>
        </DndContext>
      ) : (
        <Empty>{type?.group === 'boxing' ? 'No exercises. Workout Mode records time, session type, intensity and notes. Add drills if you want to track them.' : 'No exercises yet. Add the first one.'}</Empty>
      )}
      <Button className="mt-2 w-full" onClick={() => setPicking(true)}><Plus size={18} />Add exercise</Button>
      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={async (ex) => {
            setPicking(false)
            const added = newTemplateExercise(ex)
            await updateTemplateExercises(template.id, (l) => [...l, added])
            setEditing(added.id)
          }}
        />
      )}
      {details && <DetailsSheet template={template} onClose={() => setDetails(false)} />}
      {edited && <EditSheet key={edited.id} template={template} item={edited} ex={exerciseMap.get(edited.exerciseId)!} onClose={() => setEditing(null)} />}
    </div>
  )
}
