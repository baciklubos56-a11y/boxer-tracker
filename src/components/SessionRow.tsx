import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { dayName, fmtShort } from '../lib/dates'
import { longDuration, num, plural } from '../lib/format'
import { doneSets, sessionVolume } from '../lib/progress'
import type { Session } from '../types'
import { GROUP_BG, cx } from './ui'

export const sessionFacts = (s: Session) =>
  [
    s.duration > 0 && longDuration(s.duration),
    s.boxing && `${s.boxing.focus}, intensity ${s.boxing.intensity}/10`,
    doneSets(s) > 0 && plural(doneSets(s), 'set'),
    sessionVolume(s) > 0 && `${num(Math.round(sessionVolume(s)))} kg`,
  ].filter(Boolean) as string[]

export function SessionRow({ session }: { session: Session }) {
  return (
    <Link to={`/session/${session.id}`} className="flex min-h-16 items-center gap-3 rounded-2xl bg-surface py-3 pr-2 pl-3 transition hover:bg-raised">
      <span className={cx('h-10 w-1.5 shrink-0 rounded-full', GROUP_BG[session.group])} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold break-words">{session.name}</span>
        <span className="block text-sm text-muted">{sessionFacts(session).join(', ') || 'Completed'}</span>
      </span>
      <span className="text-right text-sm text-muted">{dayName(session.date).slice(0, 3)}<br />{fmtShort(session.date)}</span>
      <ChevronRight size={18} className="shrink-0 text-muted" />
    </Link>
  )
}
