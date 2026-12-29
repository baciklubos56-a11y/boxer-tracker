/**
 * Data model
 *
 * Plan side (editable at any time):   Exercise -> Template -> PlanEntry
 * History side (snapshots, frozen):   Session -> SessionExercise -> SetLog
 *
 * A Session copies every name, category and target it needs. Editing or deleting an
 * exercise, template or plan entry therefore never changes a finished workout.
 */

/** Drives colours and the weekly counters. */
export type Group = 'boxing' | 'strength' | 'conditioning' | 'recovery' | 'other'

/** What one set of an exercise records. */
export type Metric = 'weight' | 'reps' | 'time' | 'distance'

export interface Exercise {
  id: string
  name: string
  category: string
  metric: Metric
  notes: string
  createdAt: number
}

/** User-editable training category, e.g. "Strength" or "Sauna". */
export interface WorkoutType {
  id: string
  name: string
  group: Group
  order: number
}

export interface TemplateExercise {
  id: string
  exerciseId: string
  sets: number
  /** Free text target such as "5" or "6–8". */
  reps: string
  weight: number | null
  /** seconds */
  duration: number | null
  /** metres */
  distance: number | null
  notes: string
  /** Last time the targets were edited by hand; newer targets win over the last performance. */
  targetsEditedAt: number
}

export interface Template {
  id: string
  name: string
  focus: string
  typeId: string
  notes: string
  exercises: TemplateExercise[]
  order: number
  createdAt: number
}

export interface PlanEntry {
  id: string
  /** YYYY-MM-DD */
  date: string
  templateId: string | null
  name: string
  group: Group
  order: number
  /** Set once the planned workout has been completed (possibly by a different one). */
  sessionId: string | null
}

export interface SetLog {
  id: string
  weight: number | null
  reps: number | null
  duration: number | null
  distance: number | null
  done: boolean
}

export interface SessionExercise {
  id: string
  exerciseId: string
  name: string
  category: string
  metric: Metric
  target: string
  notes: string
  sets: SetLog[]
}

export type BoxingFocus = 'Technique' | 'Sparring' | 'Conditioning' | 'Combination'

export interface BoxingDetails {
  style: 'Boxing' | 'Kickboxing'
  focus: BoxingFocus
  /** 1–10 */
  intensity: number
}

export interface Session {
  id: string
  date: string
  name: string
  typeName: string
  group: Group
  templateId: string | null
  planEntryId: string | null
  /** What was planned, kept when it differs from what was done. */
  planned: { name: string; date: string } | null
  startedAt: number
  savedAt: number
  /** seconds */
  duration: number
  exercises: SessionExercise[]
  notes: string
  boxing: BoxingDetails | null
}

export interface ActiveWorkout {
  id: 'current'
  session: Session
}

export interface Settings {
  id: 'app'
  /** Monday of week 01 */
  programStart: string
  restDefault: number
  autoRest: boolean
  sound: boolean
  theme: 'dark' | 'light'
  weightStep: number
  customCategories: string[]
  keyLifts: string[]
  lastExportAt: number | null
}

export interface BackupData {
  app: 'boxer-training-tracker'
  version: 1
  exportedAt: string
  exercises: Exercise[]
  workoutTypes: WorkoutType[]
  templates: Template[]
  plan: PlanEntry[]
  sessions: Session[]
  settings: Settings
  /** Derived from sessions, included for readability. */
  personalRecords: { exercise: string; record: string; date: string }[]
}

export interface LocalBackup {
  id: string
  createdAt: number
  reason: string
  data: BackupData
}
