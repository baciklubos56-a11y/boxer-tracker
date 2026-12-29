import type { Metric, SetLog, TemplateExercise } from '../types'

const nf = new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 2 })
/** Slovak number format: 27,5 and 1 250 */
export const num = (n: number) => nf.format(n)

/** Accepts both 27,5 and 27.5 */
export const parseNum = (text: string): number | null => {
  const t = text.replace(/\s/g, '').replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** 95 -> 1:35 */
export const clock = (sec: number) => {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

/** 4500 -> 1 h 15 min */
export const longDuration = (sec: number) => {
  const min = Math.round(sec / 60)
  if (min < 1) return sec > 0 ? '< 1 min' : '0 min'
  const h = Math.floor(min / 60)
  return h ? `${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`
}

export const formatSet = (metric: Metric, s: Pick<SetLog, 'weight' | 'reps' | 'duration' | 'distance'>): string => {
  switch (metric) {
    case 'weight':
      return s.weight ? `${num(s.weight)} kg × ${s.reps ?? 0}` : `${s.reps ?? 0} reps`
    case 'reps':
      return `${s.reps ?? 0} reps`
    case 'time':
      return clock(s.duration ?? 0)
    case 'distance':
      return `${num(s.distance ?? 0)} m${s.duration ? ` in ${num(s.duration)} s` : ''}`
  }
}

export const formatTarget = (metric: Metric, t: TemplateExercise): string => {
  const sets = `${t.sets} ×`
  switch (metric) {
    case 'weight':
      return `${sets} ${t.reps || '–'}${t.weight ? `, ${num(t.weight)} kg` : ''}`
    case 'reps':
      return `${sets} ${t.reps || '–'}`
    case 'time':
      return `${sets} ${clock(t.duration ?? 0)}`
    case 'distance':
      return `${sets} ${num(t.distance ?? 0)} m`
  }
}

/** Lower end of a rep target: "6–8" -> 6 */
export const repsFromTarget = (reps: string): number | null => {
  const m = reps.match(/\d+/)
  return m ? Number(m[0]) : null
}

export const plural = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`
