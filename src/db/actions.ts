import type {
  Exercise, Metric, PlanEntry, Session, SessionExercise, Settings, SetLog, Template, TemplateExercise, WorkoutType,
} from '../types'
import { addDays, today, weekDays } from '../lib/dates'
import { formatTarget } from '../lib/format'
import { newId } from '../lib/id'
import { byTime, performances, prefillSets } from '../lib/progress'
import { db } from './db'

/* ---------- settings ---------- */
export const saveSettings = (patch: Partial<Settings>) => db.settings.update('app', patch)

/* ---------- exercises ---------- */
export const createExercise = async (name: string, category: string, metric: Metric): Promise<Exercise> => {
  const ex: Exercise = { id: newId(), name: name.trim(), category, metric, notes: '', createdAt: Date.now() }
  await db.exercises.add(ex)
  return ex
}

/** Removes the exercise from the library and every workout. Finished sessions are not touched. */
export const deleteExercise = (id: string) =>
  db.transaction('rw', db.exercises, db.templates, async () => {
    await db.templates
      .filter((t) => t.exercises.some((e) => e.exerciseId === id))
      .modify((t) => {
        t.exercises = t.exercises.filter((e) => e.exerciseId !== id)
      })
    await db.exercises.delete(id)
  })

/* ---------- templates ---------- */
export const createTemplate = async (name: string, typeId: string): Promise<Template> => {
  const last = await db.templates.orderBy('order').last()
  const t: Template = {
    id: newId(), name: name.trim(), focus: '', typeId, notes: '', exercises: [],
    order: (last?.order ?? 0) + 1, createdAt: Date.now(),
  }
  await db.templates.add(t)
  return t
}

export const duplicateTemplate = async (src: Template) => {
  const copy = await createTemplate(`${src.name} copy`, src.typeId)
  const exercises = src.exercises.map((e) => ({ ...e, id: newId() }))
  await db.templates.update(copy.id, { focus: src.focus, notes: src.notes, exercises })
  return copy.id
}

/** Saves a template and keeps open plan entries from today on in step with its name and type. */
export const saveTemplate = (t: Template) =>
  db.transaction('rw', db.templates, db.plan, db.workoutTypes, async () => {
    await db.templates.put(t)
    const type = await db.workoutTypes.get(t.typeId)
    await db.plan
      .where('date')
      .aboveOrEqual(today())
      .filter((p) => p.templateId === t.id && !p.sessionId)
      .modify({ name: t.name, group: type?.group ?? 'other' })
  })

export const updateTemplateExercises = (id: string, fn: (list: TemplateExercise[]) => TemplateExercise[]) =>
  db.templates.where('id').equals(id).modify((t) => {
    t.exercises = fn(t.exercises)
  })

export const deleteTemplate = (id: string) =>
  db.transaction('rw', db.templates, db.plan, async () => {
    await db.templates.delete(id)
    await db.plan
      .where('date')
      .aboveOrEqual(today())
      .filter((p) => p.templateId === id && !p.sessionId)
      .delete()
  })

export const newTemplateExercise = (ex: Exercise): TemplateExercise => ({
  id: newId(),
  exerciseId: ex.id,
  sets: 3,
  reps: ex.metric === 'weight' || ex.metric === 'reps' ? '8' : '',
  weight: null,
  duration: ex.metric === 'time' ? 60 : null,
  distance: ex.metric === 'distance' ? 30 : null,
  notes: '',
  targetsEditedAt: 0,
})

/* ---------- plan ---------- */
export const planTemplate = async (date: string, t: Template, types: WorkoutType[]): Promise<PlanEntry> => {
  const entry: PlanEntry = {
    id: newId(), date, templateId: t.id, name: t.name,
    group: types.find((x) => x.id === t.typeId)?.group ?? 'other', order: Date.now(), sessionId: null,
  }
  await db.plan.add(entry)
  return entry
}

export const movePlanEntry = (id: string, date: string) => db.plan.update(id, { date, order: Date.now() })

export const changePlanEntry = (id: string, t: Template, types: WorkoutType[]) =>
  db.plan.update(id, {
    templateId: t.id, name: t.name, group: types.find((x) => x.id === t.typeId)?.group ?? 'other',
  })

/** A rest day replaces whatever was planned but not done yet. */
export const setRestDay = (date: string, rest: Template | undefined) =>
  db.transaction('rw', db.plan, async () => {
    await db.plan.where('date').equals(date).filter((p) => !p.sessionId).delete()
    await db.plan.add({
      id: newId(), date, templateId: rest?.id ?? null, name: rest?.name ?? 'REST', group: 'recovery',
      order: Date.now(), sessionId: null,
    })
  })

/** Copies last week's plan into every day of this week that is still empty. */
export const copyPreviousWeek = (monday: string) =>
  db.transaction('rw', db.plan, async () => {
    let copied = 0
    for (const day of weekDays(monday)) {
      if (await db.plan.where('date').equals(day).count()) continue
      const src = await db.plan.where('date').equals(addDays(day, -7)).sortBy('order')
      await db.plan.bulkAdd(src.map((p, i) => ({ ...p, id: newId(), date: day, order: Date.now() + i, sessionId: null })))
      copied += src.length
    }
    return copied
  })

/* ---------- sessions ---------- */
export interface BuildInput {
  template: Template | null
  entry: PlanEntry | null
  date: string
  exercises: Map<string, Exercise>
  types: WorkoutType[]
  sessions: Session[]
}

export const buildSessionExercise = (
  t: TemplateExercise, ex: Exercise, sessions: Session[],
): SessionExercise => ({
  id: newId(), exerciseId: ex.id, name: ex.name, category: ex.category, metric: ex.metric,
  target: formatTarget(ex.metric, t), notes: t.notes, sets: prefillSets(t, ex, sessions),
})

/** Freezes the current plan into a new session. */
export const buildSession = ({ template, entry, date, exercises, types, sessions }: BuildInput): Session => {
  const type = types.find((t) => t.id === template?.typeId)
  const group = type?.group ?? entry?.group ?? 'other'
  const lastBoxing = [...sessions].sort(byTime).filter((s) => s.boxing).at(-1)?.boxing
  const name = template?.name ?? entry?.name ?? 'Custom Workout'
  return {
    id: newId(), date, name,
    typeName: type?.name ?? 'Custom Workout',
    group,
    templateId: template?.id ?? null,
    planEntryId: entry?.id ?? null,
    planned: entry && (entry.name !== name || entry.date !== date) ? { name: entry.name, date: entry.date } : null,
    startedAt: Date.now(),
    savedAt: 0,
    duration: 0,
    exercises: (template?.exercises ?? []).flatMap((t) => {
      const ex = exercises.get(t.exerciseId)
      return ex ? [buildSessionExercise(t, ex, sessions)] : []
    }),
    notes: '',
    boxing: group === 'boxing' ? (lastBoxing ?? { style: 'Boxing', focus: 'Technique', intensity: 6 }) : null,
  }
}

export const emptySet = (from?: SetLog): SetLog => ({
  id: newId(), weight: from?.weight ?? null, reps: from?.reps ?? null,
  duration: from?.duration ?? null, distance: from?.distance ?? null, done: false,
})

export const saveActive = (session: Session) => db.active.put({ id: 'current', session })
export const discardActive = () => db.active.delete('current')

/** Stores a finished workout and ticks off the plan entry it belongs to. */
export const saveSession = (session: Session) =>
  db.transaction('rw', db.sessions, db.plan, db.active, async () => {
    const saved = { ...session, savedAt: Date.now() }
    await db.sessions.put(saved)
    if (saved.planEntryId) {
      await db.plan.update(saved.planEntryId, { sessionId: saved.id, date: saved.date })
    }
    const active = await db.active.get('current')
    if (active?.session.id === saved.id) await db.active.delete('current')
    return saved
  })

export const deleteSession = (session: Session) =>
  db.transaction('rw', db.sessions, db.plan, async () => {
    await db.sessions.delete(session.id)
    if (session.planEntryId) {
      await db.plan.update(session.planEntryId, {
        sessionId: null, ...(session.planned ? { date: session.planned.date } : {}),
      })
    }
  })

export const lastPerformance = (sessions: Session[], exerciseId: string, excludeId?: string) =>
  performances(sessions.filter((s) => s.id !== excludeId), exerciseId).at(-1)
