import Dexie, { type EntityTable } from 'dexie'
import type {
  ActiveWorkout, Exercise, LocalBackup, PlanEntry, Session, Settings, Template, WorkoutType,
} from '../types'
import { defaultSettings, seedExercises, seedTemplates, seedTypes } from './seed'

class TrackerDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  workoutTypes!: EntityTable<WorkoutType, 'id'>
  templates!: EntityTable<Template, 'id'>
  plan!: EntityTable<PlanEntry, 'id'>
  sessions!: EntityTable<Session, 'id'>
  active!: EntityTable<ActiveWorkout, 'id'>
  settings!: EntityTable<Settings, 'id'>
  backups!: EntityTable<LocalBackup, 'id'>

  constructor() {
    super('boxer-training-tracker')
    // When the shape of stored data changes, add this.version(2).stores(...).upgrade(...)
    // below instead of editing version 1, so existing users keep their history.
    this.version(1).stores({
      exercises: 'id, name',
      workoutTypes: 'id, order',
      templates: 'id, order',
      plan: 'id, date',
      sessions: 'id, date',
      active: 'id',
      settings: 'id',
      backups: 'id, createdAt',
    })
    this.on('populate', (tx) => {
      tx.table('exercises').bulkAdd(seedExercises)
      tx.table('workoutTypes').bulkAdd(seedTypes)
      tx.table('templates').bulkAdd(seedTemplates)
      tx.table('settings').add(defaultSettings())
    })
  }
}

export const db = new TrackerDB()
