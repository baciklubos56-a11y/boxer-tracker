import { ChevronLeft, Pencil, Trash2, Trophy } from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Gone } from '../components/Gone'
import { SessionBody } from '../components/SessionBody'
import { plannedNote } from '../components/WeekBoard'
import { Button, Card, IconButton, PageHeader, Section, Stat, confirmDialog, toast } from '../components/ui'
import { deleteSession, lastPerformance } from '../db/actions'
import { dayName, fmtDate, mondayOf } from '../lib/dates'
import { longDuration, num } from '../lib/format'
import { bestSet, byTime, delta, doneSets, recordsIn, sessionVolume } from '../lib/progress'
import { useApp } from '../state/AppData'

export default function SessionDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { sessions } = useApp()
  const go = useNavigate()
  const s = sessions.find((x) => x.id === id)
  if (!s) return <Gone what="This workout" to="/history" action="History" />
  const fresh = params.get('finished') === '1'
  const records = recordsIn(s, sessions)
  const sets = doneSets(s)
  const volume = sessionVolume(s)
  const trained = s.exercises.filter((e) => e.sets.some((x) => x.done))
  const earlier = sessions.filter((x) => byTime(x, s) < 0)
  const changes = trained.flatMap((e) => {
    const prev = lastPerformance(earlier, e.exerciseId)
    if (!prev || prev.exercise.metric !== e.metric) return []
    return [{ name: e.name, id: e.id, ...delta(e.metric, bestSet(e.metric, e.sets.filter((x) => x.done)), prev.top) }]
  })
  return (
    <div className="max-w-3xl">
      {!fresh && <Button variant="ghost" className="-ml-3 mb-1 px-3!" onClick={() => go(-1)}><ChevronLeft size={18} />Back</Button>}
      <PageHeader
        title={fresh ? `${s.name} done` : s.name}
        sub={<>{dayName(s.date)} {fmtDate(s.date)}{plannedNote(s) && <><br />{plannedNote(s)}</>}</>}
        action={
          <>
            <IconButton label="Edit workout" onClick={() => go(`/session/${s.id}/edit`)}><Pencil size={20} /></IconButton>
            <IconButton
              label="Delete workout"
              onClick={async () => {
                if (!(await confirmDialog({ title: 'Delete this workout?', body: `${s.name} from ${fmtDate(s.date)} and its sets are removed from the history and from your progress.`, action: 'Delete workout', danger: true }))) return
                go(`/history/${mondayOf(s.date)}`, { replace: true })
                await deleteSession(s)
                toast('Workout deleted')
              }}
            >
              <Trash2 size={20} />
            </IconButton>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Duration" value={s.duration ? longDuration(s.duration) : '–'} />
        {s.boxing ? (
          <>
            <Stat label="Session type" value={s.boxing.focus} sub={s.boxing.style} />
            <Stat label="Intensity" value={`${s.boxing.intensity}/10`} />
          </>
        ) : null}
        {s.exercises.length > 0 && <Stat label="Exercises" value={trained.length} />}
        {s.exercises.length > 0 && <Stat label="Sets done" value={sets} />}
        {volume > 0 && <Stat label="Weight lifted" value={`${num(Math.round(volume))} kg`} />}
      </div>
      {records.length > 0 && (
        <div className="mt-2 rounded-2xl bg-accent p-4 text-on-accent">
          <h2 className="flex items-center gap-2 font-bold"><Trophy size={19} />{records.length === 1 ? 'New personal record' : `${records.length} personal records`}</h2>
          <ul className="mt-2 grid gap-2">
            {records.map((r) => (
              <li key={r.exerciseId + r.label} className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{r.exercise}<span className="block text-sm font-medium">{r.label}</span></span>
                <span className="wide text-xl">{r.value}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {changes.length > 0 && (
        <Section title="Compared with last time">
          <ul className="divide-y divide-line rounded-2xl bg-surface px-4">
            {changes.map((c) => (
              <li key={c.id} className="flex min-h-12 items-center justify-between gap-3">
                <span className="font-semibold">{c.name}</span>
                <span className={c.dir > 0 ? 'font-semibold text-good' : c.dir < 0 ? 'font-semibold text-bad' : 'text-muted'}>{c.dir ? c.text : 'Same'}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {(s.exercises.length > 0 || s.notes) && <Section title="What you did"><Card><SessionBody session={s} /></Card></Section>}
      {fresh && <Button variant="primary" className="mt-6 min-h-14 w-full" onClick={() => go('/', { replace: true })}>Back to Dashboard</Button>}
    </div>
  )
}
