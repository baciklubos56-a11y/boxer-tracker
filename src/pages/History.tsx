import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { SessionRow } from '../components/SessionRow'
import { SessionBody } from '../components/SessionBody'
import { dayItems, plannedNote } from '../components/WeekBoard'
import { Button, Empty, GROUP_BG, PageHeader, Stat, cx } from '../components/ui'
import { addDays, dayName, fmtDate, fmtShort, mondayOf, today, weekDays, weekLabel } from '../lib/dates'
import { longDuration, num } from '../lib/format'
import { countGroup, totalVolume, trainings, within } from '../lib/stats'
import { useApp } from '../state/AppData'

function Mark({ done, past }: { done: boolean; past: boolean }) {
  if (done) return <><Check size={18} strokeWidth={3} className="text-good" /><span className="sr-only">Completed</span></>
  if (past) return <><X size={18} className="text-muted" /><span className="sr-only">Not done</span></>
  return <span className="text-sm text-muted">Planned</span>
}

function WeekCard({ monday }: { monday: string }) {
  const { plan, sessions, settings } = useApp()
  return (
    <Link to={`/history/${monday}`} className="block rounded-2xl bg-surface p-4 transition hover:bg-raised">
      <span className="flex items-center justify-between gap-2">
        <span>
          <span className="wide block text-xl">{weekLabel(monday, settings.programStart)}</span>
          <span className="text-sm text-muted">{fmtDate(monday)} – {fmtDate(addDays(monday, 6))}</span>
        </span>
        <ChevronRight size={20} className="text-muted" />
      </span>
      <ul className="mt-3 grid gap-1.5">
        {weekDays(monday).flatMap((d) => {
          const items = dayItems(d, plan, sessions)
          if (!items.length) return [<li key={d} className="flex gap-3 text-muted"><span className="w-10">{dayName(d).slice(0, 3)}</span><span aria-label="Nothing planned">–</span></li>]
          return items.map((i, k) => {
            const group = i.session?.group ?? i.entry!.group
            return (
              <li key={i.key} className="flex items-center gap-3">
                <span className="w-10 text-muted">{k === 0 && dayName(d).slice(0, 3)}</span>
                <span className={cx('size-2.5 shrink-0 rounded-sm', GROUP_BG[group], !i.session && 'opacity-40')} />
                <span className={cx('min-w-0 flex-1 truncate font-semibold', !i.session && 'text-muted')}>{i.session?.name ?? i.entry!.name}</span>
                <Mark done={!!i.session} past={d < today()} />
              </li>
            )
          })
        })}
      </ul>
    </Link>
  )
}

function WeekDetail({ monday }: { monday: string }) {
  const { plan, sessions, settings } = useApp()
  const go = useNavigate()
  const week = within(sessions, { from: monday, to: addDays(monday, 6) })
  return (
    <div className="max-w-3xl">
      <Button variant="ghost" className="-ml-3 mb-1 px-3!" onClick={() => go('/history')}><ChevronLeft size={18} />History</Button>
      <PageHeader title={weekLabel(monday, settings.programStart)} sub={`${fmtDate(monday)} – ${fmtDate(addDays(monday, 6))}`} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Workouts" value={trainings(week).length} />
        <Stat label="Boxing" value={countGroup(week, 'boxing')} />
        <Stat label="Training time" value={longDuration(trainings(week).reduce((n, s) => n + s.duration, 0))} />
        <Stat label="Weight lifted" value={`${num(Math.round(totalVolume(week)))} kg`} />
      </div>
      {weekDays(monday).map((d) => {
        const items = dayItems(d, plan, sessions)
        return (
          <section key={d} className="mt-6">
            <h2 className="mb-2 font-bold">{dayName(d)} <span className="font-medium text-muted">{fmtShort(d)}</span></h2>
            {!items.length && <p className="text-muted">Nothing planned or logged</p>}
            <div className="grid gap-2">
              {items.map((i) =>
                i.session ? (
                  <div key={i.key} className="rounded-2xl bg-surface">
                    <SessionRow session={i.session} />
                    {plannedNote(i.session) && <p className="px-4 pb-3 text-sm text-muted">{plannedNote(i.session)}</p>}
                    {(i.session.exercises.length > 0 || i.session.notes) && <div className="border-t border-line p-4"><SessionBody session={i.session} /></div>}
                  </div>
                ) : (
                  <div key={i.key} className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3">
                    <span className="flex-1 font-semibold text-muted">{i.entry!.name}</span>
                    <span className="text-sm text-muted">{d < today() ? 'Planned, not done' : 'Planned'}</span>
                  </div>
                ),
              )}
            </div>
          </section>
        )
      })}
      <Button className="mt-8 w-full" onClick={() => go(`/plan?week=${monday}`)}>Open this week in Weekly Plan</Button>
    </div>
  )
}

export default function History() {
  const { week } = useParams()
  const { plan, sessions } = useApp()
  if (week && /^\d{4}-\d{2}-\d{2}$/.test(week)) return <WeekDetail monday={mondayOf(week)} />
  const current = mondayOf(today())
  const weeks = [...new Set([...sessions.map((s) => s.date), ...plan.map((p) => p.date)].map(mondayOf))]
    .filter((m) => m <= current).sort().reverse()
  return (
    <>
      <PageHeader title="History" />
      {weeks.length ? (
        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">{weeks.map((m) => <WeekCard key={m} monday={m} />)}</div>
      ) : (
        <Empty>Every week you plan or train in is kept here, day by day.</Empty>
      )}
    </>
  )
}
