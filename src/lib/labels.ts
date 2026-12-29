import type { Metric } from '../types'

export const METRIC_LABEL: Record<Metric, string> = {
  weight: 'Weight and reps',
  reps: 'Reps only',
  time: 'Time',
  distance: 'Distance and time',
}
