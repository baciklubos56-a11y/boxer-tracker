import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { db } from '../db/db'
import { BASE_CATEGORIES } from '../db/seed'
import { byTime } from '../lib/progress'
import type { Exercise, PlanEntry, Session, Settings, Template, WorkoutType } from '../types'

export interface AppData {
  exercises: Exercise[]
  exerciseMap: Map<string, Exercise>
  categories: string[]
  types: WorkoutType[]
  templates: Template[]
  plan: PlanEntry[]
  /** Finished sessions, oldest first. */
  sessions: Session[]
  active: Session | null
  settings: Settings
}

const Ctx = createContext<AppData | null>(null)

export const useApp = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside AppDataProvider')
  return v
}

/** Every screen reads from IndexedDB through this live query, so a write anywhere updates all of them. */
export function AppDataProvider({ children }: { children: ReactNode }) {
  const raw = useLiveQuery(async () => {
    const [exercises, types, templates, plan, sessions, active, settings] = await Promise.all([
      db.exercises.orderBy('name').toArray(),
      db.workoutTypes.orderBy('order').toArray(),
      db.templates.orderBy('order').toArray(),
      db.plan.toArray(),
      db.sessions.toArray(),
      db.active.get('current'),
      db.settings.get('app'),
    ])
    return { exercises, types, templates, plan, sessions, active, settings }
  }, [])

  const value = useMemo<AppData | null>(() => {
    if (!raw?.settings) return null
    const used = raw.exercises.map((e) => e.category)
    return {
      exercises: raw.exercises,
      exerciseMap: new Map(raw.exercises.map((e) => [e.id, e])),
      categories: [...new Set([...BASE_CATEGORIES, ...raw.settings.customCategories, ...used])],
      types: raw.types,
      templates: raw.templates,
      plan: raw.plan.sort((a, b) => a.order - b.order),
      sessions: raw.sessions.sort(byTime),
      active: raw.active?.session ?? null,
      settings: raw.settings,
    }
  }, [raw])

  const theme = value?.settings.theme
  useEffect(() => {
    if (!theme) return
    document.documentElement.dataset.theme = theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#0D0D0E' : '#F1F2F3')
  }, [theme])

  if (!value) return <div className="min-h-dvh bg-bg" aria-busy="true" />
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
