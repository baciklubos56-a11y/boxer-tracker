import { CalendarDays, ChartLine, Dumbbell, History, House, LibraryBig, Menu, Play, Settings } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useApp } from '../state/AppData'
import { Sheet, cx } from './ui'
import { useElapsed } from './useElapsed'
import { clock } from '../lib/format'

const NAV = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: House },
  { to: '/plan', label: 'Weekly Plan', short: 'Plan', icon: CalendarDays },
  { to: '/workouts', label: 'Workouts', short: 'Workouts', icon: Dumbbell },
  { to: '/progress', label: 'Progress', short: 'Progress', icon: ChartLine },
  { to: '/library', label: 'Exercise Library', icon: LibraryBig },
  { to: '/history', label: 'History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
]
const TABS = NAV.slice(0, 4)
const MORE = NAV.slice(4)

function ActiveBanner() {
  const { active } = useApp()
  const sec = useElapsed(active?.startedAt)
  if (!active) return null
  return (
    <Link to="/workout" className="flex min-h-13 items-center gap-3 rounded-2xl bg-accent px-4 font-bold text-on-accent shadow-xl">
      <Play size={18} fill="currentColor" />
      <span className="min-w-0 flex-1 truncate">Continue {active.name}</span>
      <span className="tabular-nums">{clock(sec)}</span>
    </Link>
  )
}

export function Layout() {
  const { active } = useApp()
  const { pathname } = useLocation()
  const [more, setMore] = useState(false)
  const inMore = MORE.some((m) => pathname.startsWith(m.to)) || /^\/(session|exercise|log)/.test(pathname)
  const tab = 'flex min-h-15 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold'
  return (
    <div className="md:pl-60">
      <nav aria-label="Main" className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-line p-4 md:flex">
        <p className="wide px-3 pt-3 pb-7 text-xl">Boxer<br />Training<br />Tracker</p>
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to} to={to} end={to === '/'}
            className={({ isActive }) => cx('flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold transition', isActive ? 'bg-raised text-text' : 'text-muted hover:text-text')}
          >
            <Icon size={20} />{label}
          </NavLink>
        ))}
        <div className="mt-auto"><ActiveBanner /></div>
      </nav>

      <main className={cx('mx-auto max-w-6xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] md:px-8 md:pt-9 md:pb-16', active ? 'pb-44' : 'pb-28')}>
        <Outlet />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 md:hidden">
        {active && <div className="px-3 pb-2"><ActiveBanner /></div>}
        <nav aria-label="Main" className="flex border-t border-line bg-surface px-1 pb-[env(safe-area-inset-bottom)]">
          {TABS.map(({ to, short, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx(tab, isActive ? 'text-text' : 'text-muted')}>
              {({ isActive }) => <><Icon size={22} className={isActive ? 'text-accent' : ''} />{short}</>}
            </NavLink>
          ))}
          <button type="button" aria-haspopup="dialog" onClick={() => setMore(true)} className={cx(tab, inMore ? 'text-text' : 'text-muted')}>
            <Menu size={22} className={inMore ? 'text-accent' : ''} />More
          </button>
        </nav>
      </div>
      {more && (
        <Sheet title="More" onClose={() => setMore(false)}>
          {MORE.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} onClick={() => setMore(false)} className="flex min-h-15 items-center gap-4 text-lg font-semibold">
              <Icon size={22} className="text-muted" />{label}
            </Link>
          ))}
        </Sheet>
      )}
    </div>
  )
}
