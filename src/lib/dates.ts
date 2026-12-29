/** All calendar days are local "YYYY-MM-DD" strings; noon avoids daylight-saving jumps. */
const pad = (n: number) => String(n).padStart(2, '0')

export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}
export const today = () => toKey(new Date())
export const addDays = (key: string, n: number) => {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}
export const mondayOf = (key: string) => addDays(key, -((fromKey(key).getDay() + 6) % 7))
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i))
export const diffDays = (a: string, b: string) =>
  Math.round((fromKey(a).getTime() - fromKey(b).getTime()) / 86_400_000)

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const dayName = (key: string) => DAY_NAMES[(fromKey(key).getDay() + 6) % 7]

/** 29.12.2026 */
export const fmtDate = (key: string) => {
  const [y, m, d] = key.split('-')
  return `${d}.${m}.${y}`
}
/** 29.12. */
export const fmtShort = (key: string) => {
  const [, m, d] = key.split('-')
  return `${Number(d)}.${Number(m)}.`
}

export const weekNumber = (monday: string, programStart: string) => {
  const n = Math.floor(diffDays(monday, mondayOf(programStart)) / 7)
  return n >= 0 ? n + 1 : n
}
export const weekLabel = (monday: string, programStart: string) => {
  const n = weekNumber(monday, programStart)
  return n > 0 ? `Week ${pad(n)}` : `Week −${pad(-n)}`
}

export const monthStart = (key: string) => key.slice(0, 8) + '01'
export const monthEnd = (key: string) => {
  const d = fromKey(monthStart(key))
  return toKey(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12))
}
export const addMonths = (key: string, n: number) => {
  const d = fromKey(monthStart(key))
  return toKey(new Date(d.getFullYear(), d.getMonth() + n, 1, 12))
}
export const monthName = (key: string) =>
  fromKey(key).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
