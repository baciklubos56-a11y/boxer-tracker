import { Check, ChevronRight, Play, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkline } from '../components/Charts'
import { SessionRow } from '../components/SessionRow'
import { WorkoutList } from '../components/pickers'
import { Button, Empty, PageHeader, Section, Sheet, Stat } from '../components/ui'
import { useStart } from '../components/useStart'
import { AddSheet, WeekBoard, dayItems } from '../components/WeekBoard'
import { buildSession, saveSession } from '../db/actions'
import { addDays, dayName, fmtDate, mondayOf, today, weekLabel } from '../lib/dates'
import { formatSet, plural } from '../lib/format'
import { performances } from '../lib/progress'
import { countGroup, recoveryDays, trainings, within } from '../lib/stats'
import { useApp } from '../state/AppData'

function Today() {
  const app = useApp()
  const start = useStart()
  const [choosing, setChoosing] = useState(false)
  const items = dayItems(today(), app.plan, app.sessions)
  const next = items.find((i) => i.entry && !i.session)?.entry ?? null
  const done = items.filter((i) => i.session)
  const template = app.templates.find((t) => t.id === next?.templateId) ?? null
  const names = template?.exercises.flatMap((e) => app.exerciseMap.get(e.exerciseId)?.name ?? []) ?? []
  const simple = next?.group === 'recovery' && !template?.exercises.length

  const chooser = choosing && (
    <Sheet title="Start which workout?" onClose={() => setChoosing(false)}>
      <WorkoutList onPick={(t) => { setChoosing(false); start(t) }} />
    </Sheet>
  )

  if (next && !simple) {
    return (
      <div className="rounded-3xl bg-accent p-5 text-on-accent md:p-7">
        <p className="font-semibold">Today, {dayName(today())}</p>
        <h2 className="wide mt-1 text-[clamp(2rem,10vw,3.5rem)] break-words">{next.name}</h2>
        <p className="mt-2 max-w-2xl font-medium">
          {names.length ? `${plural(names.length, 'exercise')}: ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}` : (template?.focus || 'Log time, intensity and notes')}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button" onClick={() => start(template, next)}
            className="inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-on-accent px-5 text-lg whitespace-nowrap font-extrabold text-white transition active:scale-[.98] sm:flex-none"
          >
            <Play size={20} fill="currentColor" />START WORKOUT
          </button>
          <button type="button" onClick={() => setChoosing(true)} className="min-h-14 rounded-xl px-4 font-bold underline underline-offset-4">Start another</button>
        </div>
        {chooser}
      </div>
    )
  }
  return (
    <div className="rounded-3xl bg-surface p-5 md:p-7">
      <p className="font-semibold text-muted">Today, {dayName(today())}</p>
      <h2 className="wide mt-1 text-[clamp(1.75rem,8vw,3rem)] break-words">
        {next ? next.name : done.length ? `${done[done.length - 1].session!.name} done` : 'Nothing planned'}
      </h2>
      <p className="mt-2 text-muted">
        {next ? 'Recovery is part of the plan.' : done.length ? 'That was everything planned for today.' : 'Pick a workout to start, or add one to the week below.'}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {next && (
          <Button
            variant="primary" className="min-h-14 flex-1 sm:flex-none sm:px-6"
            onClick={() => void saveSession(buildSession({ template, entry: next, date: today(), exercises: app.exerciseMap, types: app.types, sessions: app.sessions }))}
          >
            <Check size={20} />Mark as completed
          </Button>
        )}
        <Button variant={next || done.length ? 'secondary' : 'primary'} className="min-h-14 flex-1 text-lg! sm:flex-none sm:px-6" onClick={() => setChoosing(true)}>
          <Play size={20} fill="currentColor" />START WORKOUT
        </Button>
      </div>
      {chooser}
    </div>
  )
}

function KeyLifts() {
  const { sessions, settings } = useApp()
  const rows = settings.keyLifts
    .map((id) => ({ id, list: performances(sessions, id) }))
    .filter((r) => r.list.length)
  if (!rows.length) return <Empty>Finish your first strength workout and your main lifts show up here.</Empty>
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {rows.map(({ id, list }) => {
        const p = list[list.length - 1]
        const values = list.slice(-10).map((x) => (p.top.weight ? (x.top.weight ?? 0) : (x.top.reps ?? x.top.duration ?? x.top.distance ?? 0)))
        return (
          <li key={id}>
            <Link to={`/exercise/${id}`} className="flex min-h-18 items-center gap-3 rounded-2xl bg-surface px-4 py-3 transition hover:bg-raised">
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-muted">{p.exercise.name}</span>
                <span className="block text-xl font-bold">{formatSet(p.exercise.metric, p.top)}</span>
              </span>
              <Sparkline values={values} />
              <ChevronRight size={18} className="shrink-0 text-muted" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export default function Dashboard() {
  const { sessions, plan, settings } = useApp()
  const [logging, setLogging] = useState(false)
  const monday = mondayOf(today())
  const week = within(sessions, { from: monday, to: addDays(monday, 6) })
  const planned = plan.filter((p) => p.date >= monday && p.date <= addDays(monday, 6) && p.group !== 'recovery').length
  const more = <ChevronRight size={18} />
  return (
    <>
      <PageHeader title={weekLabel(monday, settings.programStart)} sub={`${fmtDate(monday)} – ${fmtDate(addDays(monday, 6))}`} />
      <Today />
      <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label="Workouts this week" value={trainings(week).length} sub={planned ? `${planned} planned` : undefined} />
        <Stat label="Boxing" value={countGroup(week, 'boxing')} />
        <Stat label="Strength" value={countGroup(week, 'strength')} />
        <Stat label="Recovery days" value={recoveryDays(week)} />
      </div>
      <Section title="This week" action={<Link to="/plan" className="flex min-h-11 items-center text-sm font-semibold text-muted">Weekly plan{more}</Link>}>
        <WeekBoard monday={monday} />
      </Section>
      <Section title="Progress" action={<Link to="/progress" className="flex min-h-11 items-center text-sm font-semibold text-muted">All progress{more}</Link>}>
        <KeyLifts />
      </Section>
      <Section title="Recent workouts" action={<Link to="/history" className="flex min-h-11 items-center text-sm font-semibold text-muted">History{more}</Link>}>
        {sessions.length ? (
          <div className="grid gap-2 lg:grid-cols-2">{sessions.slice(-4).reverse().map((s) => <SessionRow key={s.id} session={s} />)}</div>
        ) : (
          <Empty action={<Button onClick={() => setLogging(true)}><Plus size={18} />Log a workout</Button>}>
            Finished workouts appear here. Already trained today? Log it now.
          </Empty>
        )}
      </Section>
      {logging && <AddSheet date={today()} initial="done" onClose={() => setLogging(false)} />}
    </>
  )
}
