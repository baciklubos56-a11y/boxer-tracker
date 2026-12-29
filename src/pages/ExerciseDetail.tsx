import { ChevronLeft, Pencil, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ProgressChart } from '../components/ExerciseCharts'
import { Gone } from '../components/Gone'
import { Button, Card, Empty, Field, IconButton, PageHeader, Section, Sheet, Stat, confirmDialog, cx, toast } from '../components/ui'
import { deleteExercise, saveSettings } from '../db/actions'
import { db } from '../db/db'
import { fmtDate } from '../lib/dates'
import { formatSet, num } from '../lib/format'
import { METRIC_LABEL } from '../lib/labels'
import { delta, heaviest, performances, personalBest } from '../lib/progress'
import { useApp } from '../state/AppData'
import type { Exercise, Metric } from '../types'

function EditSheet({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const { categories, templates } = useApp()
  const go = useNavigate()
  const [d, setD] = useState(ex)
  const usedIn = templates.filter((t) => t.exercises.some((e) => e.exerciseId === ex.id)).map((t) => t.name)
  return (
    <Sheet
      title="Edit exercise" onClose={onClose}
      footer={
        <>
          <Button className="flex-1" onClick={onClose}>Cancel</Button>
          <Button variant="primary" className="flex-1" disabled={!d.name.trim()} onClick={async () => { await db.exercises.put({ ...d, name: d.name.trim() }); onClose(); toast('Changes saved') }}>Save changes</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Name" hint="Finished workouts keep the name they were logged with."><input className="field" value={d.name} maxLength={60} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
        <Field label="Category"><select className="field" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Each set records">
          <select className="field" value={d.metric} onChange={(e) => setD({ ...d, metric: e.target.value as Metric })}>{Object.entries(METRIC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <Field label="Notes"><textarea className="field" rows={3} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} /></Field>
        <Button
          variant="danger"
          onClick={async () => {
            onClose()
            const ok = await confirmDialog({
              title: `Delete ${ex.name}?`,
              body: `${usedIn.length ? `It is also removed from ${usedIn.join(', ')}. ` : ''}Finished workouts keep their records.`,
              action: 'Delete exercise', danger: true,
            })
            if (!ok) return
            go('/library', { replace: true })
            await deleteExercise(ex.id)
            toast(`${ex.name} deleted`)
          }}
        >
          <Trash2 size={18} />Delete exercise
        </Button>
      </div>
    </Sheet>
  )
}

export default function ExerciseDetail() {
  const { id = '' } = useParams()
  const { exerciseMap, sessions, settings } = useApp()
  const go = useNavigate()
  const [editing, setEditing] = useState(false)
  const ex = exerciseMap.get(id)
  const all = performances(sessions, id)
  const metric = ex?.metric ?? all.at(-1)?.exercise.metric
  const list = all.filter((p) => p.exercise.metric === metric)
  const name = ex?.name ?? all.at(-1)?.exercise.name
  if (!name || !metric) return <Gone what="This exercise" to="/library" action="Exercise library" />

  const last = list.at(-1)
  const before = list.at(-2)
  const best = personalBest(list)
  const heavy = heaviest(list)
  const change = last && before && delta(metric, last.top, before.top)
  const pinned = settings.keyLifts.includes(id)
  const hasWeight = list.some((p) => p.top.weight)
  return (
    <>
      <Button variant="ghost" className="-ml-3 mb-1 px-3!" onClick={() => go(-1)}><ChevronLeft size={18} />Back</Button>
      <PageHeader
        title={name} sub={ex ? `${ex.category}, ${METRIC_LABEL[ex.metric].toLowerCase()}` : 'Deleted from the library'}
        action={
          <>
            <IconButton
              label={pinned ? 'Remove from Progress' : 'Show on Progress'} aria-pressed={pinned}
              onClick={() => {
                void saveSettings({ keyLifts: pinned ? settings.keyLifts.filter((k) => k !== id) : [...settings.keyLifts, id] })
                toast(pinned ? 'Removed from Progress' : 'Shown on Progress')
              }}
            >
              <Star size={20} fill={pinned ? 'currentColor' : 'none'} className={pinned ? 'text-accent' : ''} />
            </IconButton>
            {ex && <IconButton label="Edit exercise" onClick={() => setEditing(true)}><Pencil size={20} /></IconButton>}
          </>
        }
      />
      {ex?.notes && <p className="mb-4 max-w-prose whitespace-pre-wrap text-muted">{ex.notes}</p>}
      {!last || !best ? (
        <Empty>No sets logged yet. Results and charts appear after the first workout with this exercise.</Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Stat label="Last performance" value={formatSet(metric, last.top)} sub={fmtDate(last.session.date)} />
            <Stat label="Personal record" value={formatSet(metric, best.set)} sub={fmtDate(best.perf.session.date)} />
            {heavy && <Stat label="Highest weight" value={`${num(heavy.top.weight!)} kg`} sub={fmtDate(heavy.session.date)} />}
            {change && <Stat label="Since previous workout" value={<span className={cx(change.dir > 0 && 'text-good', change.dir < 0 && 'text-bad')}>{change.dir ? change.text : 'No change'}</span>} />}
          </div>
          <div className="mt-2 grid gap-2 lg:grid-cols-2">
            {metric === 'weight' && hasWeight && <Card><h2 className="mb-3 font-bold">Weight, best set (kg)</h2><ProgressChart list={list} measure="weight" name={name} /></Card>}
            {(metric === 'weight' || metric === 'reps') && <Card><h2 className="mb-3 font-bold">Reps, best set</h2><ProgressChart list={list} measure="reps" name={name} /></Card>}
            {metric === 'time' && <Card className="lg:col-span-2"><h2 className="mb-3 font-bold">Longest set (min:s)</h2><ProgressChart list={list} measure="duration" name={name} /></Card>}
            {metric === 'distance' && <Card><h2 className="mb-3 font-bold">Distance, best set (m)</h2><ProgressChart list={list} measure="distance" name={name} /></Card>}
            {metric === 'distance' && list.some((p) => p.top.duration) && <Card><h2 className="mb-3 font-bold">Time, best set (s)</h2><ProgressChart list={list.filter((p) => p.top.duration)} measure="duration" name={name} /></Card>}
          </div>
          <Section title="All workouts">
            <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-surface">
              {[...list].reverse().map((p) => (
                <li key={p.session.id}>
                  <Link to={`/session/${p.session.id}`} className="block px-4 py-3 transition hover:bg-raised">
                    <span className="flex justify-between gap-3 text-sm text-muted"><span>{fmtDate(p.session.date)}</span><span>{p.session.name}</span></span>
                    <span className="mt-0.5 block font-semibold">{p.sets.map((s) => formatSet(metric, s)).join(', ')}</span>
                    {p.exercise.notes && <span className="block text-sm text-muted">{p.exercise.notes}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
      {editing && ex && <EditSheet ex={ex} onClose={() => setEditing(false)} />}
    </>
  )
}
