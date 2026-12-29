import type { Exercise, Metric, Session, SessionExercise, SetLog, TemplateExercise } from '../types'
import { formatSet, num, repsFromTarget } from './format'
import { newId } from './id'

/** One exercise as performed in one finished session. Only completed sets count. */
export interface Performance {
  session: Session
  exercise: SessionExercise
  sets: SetLog[]
  top: SetLog
  volume: number
}

export const byTime = (a: Session, b: Session) =>
  a.date === b.date ? a.startedAt - b.startedAt : a.date < b.date ? -1 : 1

/** Epley estimate; lets 30 kg × 7 count as progress over 30 kg × 5. */
export const e1rm = (s: SetLog) => (s.weight ?? 0) * (1 + (s.reps ?? 0) / 30)

/** Positive when a is a better set than b. */
export const compareSets = (metric: Metric, a: SetLog, b: SetLog): number => {
  switch (metric) {
    case 'weight':
      return (a.weight ?? 0) - (b.weight ?? 0) || (a.reps ?? 0) - (b.reps ?? 0)
    case 'reps':
      return (a.reps ?? 0) - (b.reps ?? 0)
    case 'time':
      return (a.duration ?? 0) - (b.duration ?? 0)
    case 'distance':
      // Longer wins; at the same distance the faster time wins.
      return (a.distance ?? 0) - (b.distance ?? 0) || (b.duration || Infinity) - (a.duration || Infinity) || 0
  }
}

export const bestSet = (metric: Metric, sets: SetLog[]) =>
  sets.reduce((best, s) => (compareSets(metric, s, best) > 0 ? s : best), sets[0])

export const setVolume = (metric: Metric, sets: SetLog[]) =>
  metric === 'weight' ? sets.reduce((sum, s) => sum + (s.done ? (s.weight ?? 0) * (s.reps ?? 0) : 0), 0) : 0

export const sessionVolume = (s: Session) =>
  s.exercises.reduce((sum, e) => sum + setVolume(e.metric, e.sets), 0)

export const doneSets = (s: Session) => s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0)

/** Oldest first. `sessions` may be in any order. */
export const performances = (sessions: Session[], exerciseId: string): Performance[] =>
  [...sessions].sort(byTime).flatMap((session) => {
    const found = session.exercises.filter((e) => e.exerciseId === exerciseId)
    const sets = found.flatMap((e) => e.sets.filter((s) => s.done))
    if (!sets.length) return []
    const exercise = found[0]
    return [{ session, exercise, sets, top: bestSet(exercise.metric, sets), volume: setVolume(exercise.metric, sets) }]
  })

export interface PersonalRecord {
  exerciseId: string
  exercise: string
  label: string
  value: string
}

/** Records set in `current` compared with everything performed before it. First time = baseline, not a record. */
export const recordsIn = (current: Session, sessions: Session[]): PersonalRecord[] => {
  const earlier = sessions.filter((s) => s.id !== current.id && byTime(s, current) < 0)
  const out: PersonalRecord[] = []
  for (const id of new Set(current.exercises.map((e) => e.exerciseId))) {
    const [now] = performances([current], id)
    if (!now) continue
    const { metric, name } = now.exercise
    const before = performances(earlier, id).filter((p) => p.exercise.metric === metric)
    if (!before.length) continue
    const old = before.flatMap((p) => p.sets)
    const add = (label: string, value: string) => out.push({ exerciseId: id, exercise: name, label, value })
    const max = (sets: SetLog[], f: (s: SetLog) => number) => Math.max(...sets.map(f))

    if (metric === 'weight') {
      const oldWeight = max(old, (s) => s.weight ?? 0)
      const newWeight = max(now.sets, (s) => s.weight ?? 0)
      if (newWeight > oldWeight) add('Heaviest weight', formatSet(metric, now.top))
      else if (newWeight === 0) {
        if (max(now.sets, (s) => s.reps ?? 0) > max(old, (s) => s.reps ?? 0)) add('Most reps', formatSet(metric, now.top))
      } else {
        const best = now.sets.reduce((a, b) => (e1rm(b) > e1rm(a) ? b : a))
        if (e1rm(best) > max(old, e1rm) + 1e-9) add('Best set', formatSet(metric, best))
      }
    } else if (metric === 'reps') {
      if ((now.top.reps ?? 0) > max(old, (s) => s.reps ?? 0)) add('Most reps', formatSet(metric, now.top))
    } else if (metric === 'time') {
      if ((now.top.duration ?? 0) > max(old, (s) => s.duration ?? 0)) add('Longest time', formatSet(metric, now.top))
    } else {
      const oldFar = max(old, (s) => s.distance ?? 0)
      if ((now.top.distance ?? 0) > oldFar) add('Longest distance', formatSet(metric, now.top))
      const fastest = now.sets.find((s) => {
        if (!s.duration) return false
        const same = old.filter((o) => o.distance === s.distance && o.duration)
        const mine = now.sets.filter((o) => o.distance === s.distance && o.duration)
        return (
          same.length > 0 &&
          s.duration < Math.min(...same.map((o) => o.duration!)) &&
          s.duration === Math.min(...mine.map((o) => o.duration!))
        )
      })
      if (fastest) add('Fastest time', formatSet(metric, fastest))
    }
  }
  return out
}

/** All-time best set of an exercise, by the rule used for records. */
export const personalBest = (list: Performance[]) => {
  if (!list.length) return null
  const metric = list[list.length - 1].exercise.metric
  let best: { perf: Performance; set: SetLog } | null = null
  for (const perf of list) {
    if (perf.exercise.metric !== metric) continue
    for (const set of perf.sets) {
      const better =
        !best ||
        (metric === 'weight' && (set.weight || best.set.weight)
          ? e1rm(set) > e1rm(best.set)
          : compareSets(metric, set, best.set) > 0)
      if (better) best = { perf, set }
    }
  }
  return best && { metric, ...best }
}

/** Highest weight ever used, or null for exercises without weight. */
export const heaviest = (list: Performance[]) =>
  list.reduce<Performance | null>(
    (best, p) => ((p.top.weight ?? 0) > (best?.top.weight ?? 0) ? p : best),
    null,
  )

/**
 * Sets for a new workout: last performance first, plan targets when there is none
 * or when the targets were edited after it.
 */
export const prefillSets = (t: TemplateExercise, ex: Exercise, sessions: Session[]): SetLog[] => {
  const last = performances(sessions, t.exerciseId)
    .filter((p) => p.exercise.metric === ex.metric)
    .at(-1)
  const useLast = last && last.session.savedAt >= t.targetsEditedAt
  return Array.from({ length: Math.max(1, t.sets) }, (_, i) => {
    const src = useLast ? (last.sets[i] ?? last.sets[last.sets.length - 1]) : null
    return {
      id: newId(),
      weight: src ? src.weight : t.weight,
      reps: src ? src.reps : repsFromTarget(t.reps),
      duration: src ? src.duration : t.duration,
      distance: src ? src.distance : t.distance,
      done: false,
    }
  })
}

/** Short comparison with the previous performance, e.g. "+2,5 kg". */
export const delta = (metric: Metric, now: SetLog, before: SetLog): { text: string; dir: -1 | 0 | 1 } => {
  const fmt = (d: number, unit: string, lowerIsBetter = false) => ({
    text: `${d > 0 ? '+' : '−'}${num(Math.abs(d))} ${unit}`,
    dir: ((d > 0) !== lowerIsBetter ? 1 : -1) as 1 | -1,
  })
  const dw = (now.weight ?? 0) - (before.weight ?? 0)
  const dr = (now.reps ?? 0) - (before.reps ?? 0)
  const dt = Math.round(((now.duration ?? 0) - (before.duration ?? 0)) * 100) / 100
  const dd = (now.distance ?? 0) - (before.distance ?? 0)
  if (metric === 'weight' && dw) return fmt(dw, 'kg')
  if ((metric === 'weight' || metric === 'reps') && dr) return fmt(dr, Math.abs(dr) === 1 ? 'rep' : 'reps')
  if (metric === 'time' && dt) return fmt(dt, 's')
  if (metric === 'distance' && dd) return fmt(dd, 'm')
  if (metric === 'distance' && dt && now.duration && before.duration) return fmt(dt, 's', true)
  return { text: 'Same as last time', dir: 0 }
}
