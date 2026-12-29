import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../state/AppData'
import { createExercise, createTemplate } from '../db/actions'
import { METRIC_LABEL } from '../lib/labels'
import type { Exercise, Metric, Template } from '../types'
import { Button, Chips, Field, GROUP_BG, Sheet, cx } from './ui'

/** Name + category + what a set records. Shared by "new exercise" everywhere. */
export function ExerciseForm({ initialName = '', onDone }: { initialName?: string; onDone: (ex: Exercise) => void }) {
  const { categories, exercises } = useApp()
  const [name, setName] = useState(initialName)
  const [category, setCategory] = useState('Other')
  const [metric, setMetric] = useState<Metric>('weight')
  const exists = exercises.find((e) => e.name.toLowerCase() === name.trim().toLowerCase())
  return (
    <form
      className="space-y-4 pb-2"
      onSubmit={async (e) => {
        e.preventDefault()
        if (name.trim() && !exists) onDone(await createExercise(name, category, metric))
      }}
    >
      <Field label="Exercise name" hint={exists ? 'This exercise is already in the library.' : undefined}>
        <input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Category">
        <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Each set records">
        <select className="field" value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>
          {Object.entries(METRIC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Button type="submit" variant="primary" className="w-full" disabled={!name.trim() || !!exists}>Create exercise</Button>
    </form>
  )
}

export function ExercisePicker({ onPick, onClose }: { onPick: (ex: Exercise) => void; onClose: () => void }) {
  const { exercises, categories } = useApp()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const list = exercises.filter((e) => (!cat || e.category === cat) && e.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Sheet title={creating ? 'New exercise' : 'Add exercise'} onClose={onClose}>
      {creating ? (
        <ExerciseForm initialName={q.trim()} onDone={onPick} />
      ) : (
        <>
          <div className="relative">
            <Search size={18} className="absolute top-3.5 left-3.5 text-muted" />
            <input aria-label="Search exercises" className="field pl-10!" placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="mt-3"><Chips label="Filter by category" options={categories.filter((c) => exercises.some((e) => e.category === c))} value={cat} onChange={setCat} /></div>
          <Button className="mt-4 w-full" onClick={() => setCreating(true)}>
            <Plus size={18} />{q.trim() && !list.length ? `Create "${q.trim()}"` : 'New exercise'}
          </Button>
          <ul className="mt-2 divide-y divide-line">
            {list.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => onPick(e)} className="flex min-h-14 w-full items-center justify-between gap-3 text-left">
                  <span className="font-semibold">{e.name}</span>
                  <span className="text-sm text-muted">{e.category}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  )
}

export function NewWorkoutForm({ onDone }: { onDone: (t: Template) => void }) {
  const { types } = useApp()
  const [name, setName] = useState('')
  const [typeId, setTypeId] = useState(types.find((t) => t.id === 'custom')?.id ?? types[0]?.id ?? '')
  return (
    <form
      className="space-y-4 pb-2"
      onSubmit={async (e) => {
        e.preventDefault()
        if (name.trim()) onDone(await createTemplate(name, typeId))
      }}
    >
      <Field label="Workout name">
        <input className="field" value={name} maxLength={50} placeholder="Leg day, hill sprints…" onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Training category">
        <select className="field" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </Field>
      <Button type="submit" variant="primary" className="w-full" disabled={!name.trim()}>Create workout</Button>
    </form>
  )
}

/** List of workout templates; also lets the person create one on the spot. */
export function WorkoutList({ onPick, currentId }: { onPick: (t: Template) => void; currentId?: string | null }) {
  const { templates, types } = useApp()
  const [creating, setCreating] = useState(false)
  if (creating) return <NewWorkoutForm onDone={onPick} />
  return (
    <>
      <ul className="divide-y divide-line">
        {templates.map((t) => {
          const type = types.find((x) => x.id === t.typeId)
          return (
            <li key={t.id}>
              <button type="button" onClick={() => onPick(t)} className="flex min-h-14 w-full items-center gap-3 text-left">
                <span className={cx('h-8 w-1.5 shrink-0 rounded-full', GROUP_BG[type?.group ?? 'other'])} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.name}</span>
                  {t.focus && <span className="block text-sm text-muted">{t.focus}</span>}
                </span>
                {t.id === currentId && <span className="text-sm text-muted">Current</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <Button className="mt-3 w-full" onClick={() => setCreating(true)}><Plus size={18} />New custom workout</Button>
    </>
  )
}
