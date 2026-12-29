import type { Group, PlanEntry, Session } from '../types'
import { addDays, addMonths, dayName, fmtShort, fromKey, mondayOf, monthEnd, monthStart, today, weekDays } from './dates'
import { sessionVolume } from './progress'

export type Period = 'week' | 'month' | 'all'
export interface Bucket {
  from: string
  to: string
  label: string
  title: string
}
export interface Range {
  from: string
  to: string
  buckets: Bucket[]
}

const inRange = (date: string, r: { from: string; to: string }) => date >= r.from && date <= r.to

export const buildRange = (period: Period, anchor: string, sessions: Session[]): Range => {
  if (period === 'week') {
    const from = mondayOf(anchor)
    const days = weekDays(from)
    return {
      from,
      to: days[6],
      buckets: days.map((d) => ({ from: d, to: d, label: dayName(d).slice(0, 3), title: `${dayName(d)} ${fmtShort(d)}` })),
    }
  }
  const weeks = (from: string, to: string): Bucket[] => {
    const out: Bucket[] = []
    for (let m = mondayOf(from); m <= to; m = addDays(m, 7)) {
      const a = m < from ? from : m
      const end = addDays(m, 6)
      const b = end > to ? to : end
      out.push({ from: a, to: b, label: fmtShort(a), title: `${fmtShort(a)} – ${fmtShort(b)}` })
    }
    return out
  }
  if (period === 'month') {
    const from = monthStart(anchor)
    const to = monthEnd(anchor)
    return { from, to, buckets: weeks(from, to) }
  }
  const now = today()
  const first = sessions.reduce((min, s) => (s.date < min ? s.date : min), now)
  const last = sessions.reduce((max, s) => (s.date > max ? s.date : max), now)
  // At least four weeks so a new user still sees a readable time axis.
  const earliest = addDays(mondayOf(last), -21)
  const from = mondayOf(first) < earliest ? mondayOf(first) : earliest
  const to = addDays(mondayOf(last), 6)
  const byWeek = weeks(from, to)
  if (byWeek.length <= 16) return { from, to, buckets: byWeek }
  const buckets: Bucket[] = []
  for (let m = monthStart(from); m <= to; m = addMonths(m, 1)) {
    const d = fromKey(m)
    buckets.push({
      from: m,
      to: monthEnd(m),
      label: `${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`,
      title: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
    })
  }
  return { from: monthStart(from), to: monthEnd(to), buckets }
}

export const within = (sessions: Session[], r: { from: string; to: string }) => sessions.filter((s) => inRange(s.date, r))
export const countGroup = (sessions: Session[], g: Group) => sessions.filter((s) => s.group === g).length
/** Everything except recovery and rest. */
export const trainings = (sessions: Session[]) => sessions.filter((s) => s.group !== 'recovery')
export const recoveryDays = (sessions: Session[]) =>
  new Set(sessions.filter((s) => s.group === 'recovery').map((s) => s.date)).size
export const totalVolume = (sessions: Session[]) => sessions.reduce((n, s) => n + sessionVolume(s), 0)

/** Share of planned trainings that were completed. Today counts only once it is done. */
export const consistency = (plan: PlanEntry[], r: { from: string; to: string }) => {
  const now = today()
  const due = plan.filter((p) => inRange(p.date, r) && p.group !== 'recovery' && (p.sessionId || p.date < now))
  const done = due.filter((p) => p.sessionId).length
  return { due: due.length, done, percent: due.length ? Math.round((done / due.length) * 100) : null }
}

/** Consecutive weeks with at least one training; the running week never breaks it. */
export const weekStreak = (sessions: Session[]) => {
  const weeks = new Set(trainings(sessions).map((s) => mondayOf(s.date)))
  let m = mondayOf(today())
  let n = weeks.has(m) ? 1 : 0
  while (weeks.has((m = addDays(m, -7)))) n++
  return n
}
