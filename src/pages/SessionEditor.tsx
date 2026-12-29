import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BoxingFields } from '../components/BoxingFields'
import { Gone } from '../components/Gone'
import { SessionExercises } from '../components/SessionExercises'
import { Button, Field, NumberInput, PageHeader, toast } from '../components/ui'
import { buildSession, saveSession } from '../db/actions'
import { fromKey, today } from '../lib/dates'
import { useApp } from '../state/AppData'
import type { Session } from '../types'

function Editor({ initial, title, isNew }: { initial: Session; title: string; isNew: boolean }) {
  const go = useNavigate()
  const [s, setS] = useState(initial)
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    const moved = s.date !== initial.date
    // Keep the time of day, only the calendar day changes.
    const startedAt = moved ? s.startedAt + (fromKey(s.date).getTime() - fromKey(initial.date).getTime()) : s.startedAt
    await saveSession({ ...s, startedAt })
    toast(isNew ? 'Workout logged' : 'Changes saved')
    if (isNew) go(`/session/${s.id}`, { replace: true })
    else go(-1)
  }
  return (
    <div className="max-w-2xl">
      <PageHeader title={title} />
      <div className="grid gap-4">
        <Field label="Name"><input className="field" value={s.name} maxLength={50} onChange={(e) => setS({ ...s, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date"><input type="date" className="field appearance-none" max={today()} value={s.date} onChange={(e) => e.target.value && setS({ ...s, date: e.target.value })} /></Field>
          <Field label="Duration (min)">
            <NumberInput integer label="Duration in minutes" value={s.duration ? Math.round(s.duration / 60) : null} onChange={(n) => setS({ ...s, duration: (n ?? 0) * 60 })} />
          </Field>
        </div>
        {s.boxing && <BoxingFields value={s.boxing} onChange={(boxing) => setS({ ...s, boxing })} />}
        {s.exercises.length > 0 && isNew && <p className="text-sm text-muted">Filled in from your last workout. Correct what was different and untick sets you skipped.</p>}
        <SessionExercises session={s} onChange={(fn) => setS(fn)} />
        <Field label="Workout notes"><textarea className="field" rows={3} value={s.notes} onChange={(e) => setS({ ...s, notes: e.target.value })} /></Field>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => go(-1)}>Cancel</Button>
          <Button variant="primary" className="flex-1" disabled={busy || !s.name.trim() || s.date > today()} onClick={save}>{isNew ? 'Log workout' : 'Save changes'}</Button>
        </div>
      </div>
    </div>
  )
}

export function EditSession() {
  const { id } = useParams()
  const { sessions } = useApp()
  const s = sessions.find((x) => x.id === id)
  return s ? <Editor key={s.id} initial={s} title="Edit workout" isNew={false} /> : <Gone what="This workout" to="/history" action="History" />
}

export function LogSession() {
  const [params] = useSearchParams()
  const { templates } = useApp()
  const id = params.get('template')
  if (id && !templates.some((t) => t.id === id)) return <Gone what="This workout" to="/plan" action="Weekly plan" />
  return <NewLog />
}

function NewLog() {
  const [params] = useSearchParams()
  const app = useApp()
  const [initial] = useState<Session>(() => {
    const q = params.get('date') ?? ''
    const date = /^\d{4}-\d{2}-\d{2}$/.test(q) && q <= today() ? q : today()
    const template = app.templates.find((t) => t.id === params.get('template')) ?? null
    const entry = app.plan.find((p) => p.id === params.get('plan')) ?? null
    const startedAt = date === today() ? Date.now() : fromKey(date).getTime()
    const before = app.sessions.filter((s) => s.date < date || (s.date === date && s.startedAt < startedAt))
    const s = buildSession({ template, entry, date, exercises: app.exerciseMap, types: app.types, sessions: before })
    return {
      ...s, startedAt, duration: s.group === 'recovery' ? 0 : 3600,
      exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, done: true })) })),
    }
  })
  return <Editor initial={initial} title={`Log ${initial.name}`} isNew />
}
