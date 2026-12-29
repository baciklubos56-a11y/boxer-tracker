import { fmtDate, fmtShort } from '../lib/dates'
import { clock, formatSet, num } from '../lib/format'
import type { Performance } from '../lib/progress'
import type { SetLog } from '../types'
import { LineChart, type LinePoint } from './Charts'

export type Measure = 'weight' | 'reps' | 'duration' | 'distance'

const UNIT: Record<Measure, string> = { weight: 'kg', reps: 'reps', duration: '', distance: 'm' }

/** One point per workout, taken from its best set. */
export function ProgressChart({ list, measure, name, height }: { list: Performance[]; measure: Measure; name: string; height?: number }) {
  const format = measure === 'duration' && list.at(-1)?.exercise.metric === 'time' ? clock : num
  const value = (s: SetLog) => s[measure] ?? 0
  const points: LinePoint[] = list.map((p) => ({
    x: p.session.startedAt,
    y: value(p.top),
    label: fmtShort(p.session.date),
    tip: formatSet(p.exercise.metric, p.top),
    detail: fmtDate(p.session.date),
  }))
  return <LineChart points={points} unit={UNIT[measure]} label={`${name}, ${measure}`} format={format} integer={measure === 'reps'} height={height} />
}
