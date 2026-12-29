import type { BackupData, Session } from '../types'
import { today } from '../lib/dates'
import { formatSet } from '../lib/format'
import { newId } from '../lib/id'
import { performances, personalBest } from '../lib/progress'
import { db } from './db'
import { defaultSettings } from './seed'

const recordsOf = (sessions: Session[]): BackupData['personalRecords'] =>
  [...new Set(sessions.flatMap((s) => s.exercises.map((e) => e.exerciseId)))].flatMap((id) => {
    const best = personalBest(performances(sessions, id))
    return best
      ? [{ exercise: best.perf.exercise.name, record: formatSet(best.metric, best.set), date: best.perf.session.date }]
      : []
  })

export const collectData = async (): Promise<BackupData> => {
  const [exercises, workoutTypes, templates, plan, sessions, settings] = await Promise.all([
    db.exercises.toArray(), db.workoutTypes.toArray(), db.templates.toArray(),
    db.plan.toArray(), db.sessions.toArray(), db.settings.get('app'),
  ])
  return {
    app: 'boxer-training-tracker', version: 1, exportedAt: new Date().toISOString(),
    exercises, workoutTypes, templates, plan, sessions,
    settings: settings ?? defaultSettings(), personalRecords: recordsOf(sessions),
  }
}

/** Share sheet on phones (Save to Files, AirDrop, mail), normal download elsewhere. Returns false if cancelled. */
export const exportToFile = async (): Promise<boolean> => {
  const json = JSON.stringify(await collectData(), null, 2)
  const file = new File([json], `boxer-backup-${today()}.json`, { type: 'application/json' })
  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      await db.settings.update('app', { lastExportAt: Date.now() })
      return true
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return false
      // Sharing failed for another reason: fall through to a download.
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  await db.settings.update('app', { lastExportAt: Date.now() })
  return true
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isDay = (v: unknown) => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v)
const GROUPS = ['boxing', 'strength', 'conditioning', 'recovery', 'other']
const METRICS = ['weight', 'reps', 'time', 'distance']

/** Rejects anything that would leave the app with records it cannot display. */
export const parseBackup = (text: string): BackupData => {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('This file is not valid JSON. Choose a file exported from this app.')
  }
  if (!isObj(raw) || raw.app !== 'boxer-training-tracker') {
    throw new Error('This file was not exported from Boxer Training Tracker.')
  }
  if (raw.version !== 1) throw new Error('This backup comes from a newer version of the app. Update the app first.')

  const check = (key: string, ok: (r: Record<string, unknown>) => boolean) => {
    const list = raw[key]
    if (!Array.isArray(list) || !list.every((r) => isObj(r) && isStr(r.id) && ok(r))) {
      throw new Error(`The backup is damaged: the "${key}" section cannot be read. Nothing was changed.`)
    }
  }
  const group = (v: unknown) => isStr(v) && GROUPS.includes(v)
  const metric = (v: unknown) => isStr(v) && METRICS.includes(v)
  check('exercises', (r) => isStr(r.name) && isStr(r.category) && metric(r.metric))
  check('workoutTypes', (r) => isStr(r.name) && group(r.group))
  check('templates', (r) =>
    isStr(r.name) && isStr(r.typeId) && Array.isArray(r.exercises) &&
    r.exercises.every((e) => isObj(e) && isStr(e.id) && isStr(e.exerciseId) && isNum(e.sets) && isStr(e.reps)))
  check('plan', (r) => isDay(r.date) && isStr(r.name) && group(r.group))
  check('sessions', (r) =>
    isDay(r.date) && isStr(r.name) && group(r.group) && isNum(r.startedAt) && isNum(r.duration) &&
    Array.isArray(r.exercises) &&
    r.exercises.every((e) =>
      isObj(e) && isStr(e.exerciseId) && isStr(e.name) && metric(e.metric) && Array.isArray(e.sets) && e.sets.every(isObj)))
  const settings = isObj(raw.settings) ? raw.settings : {}
  return { ...(raw as unknown as BackupData), settings: { ...defaultSettings(), ...settings, id: 'app' } }
}

/** `replace` restores the backup exactly; `merge` adds it to the current data (same record = backup wins). */
export const importData = async (data: BackupData, mode: 'replace' | 'merge') => {
  await createLocalBackup(mode === 'replace' ? 'Before restoring a backup' : 'Before merging a backup')
  await db.transaction(
    'rw', [db.exercises, db.workoutTypes, db.templates, db.plan, db.sessions, db.settings, db.active],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.exercises.clear(), db.workoutTypes.clear(), db.templates.clear(),
          db.plan.clear(), db.sessions.clear(), db.active.clear(),
        ])
        await db.settings.put(data.settings)
      }
      await db.exercises.bulkPut(data.exercises)
      await db.workoutTypes.bulkPut(data.workoutTypes)
      await db.templates.bulkPut(data.templates)
      await db.plan.bulkPut(data.plan)
      await db.sessions.bulkPut(data.sessions)
    },
  )
}

const KEEP = 7
export const createLocalBackup = async (reason: string) => {
  await db.backups.add({ id: newId(), createdAt: Date.now(), reason, data: await collectData() })
  const old = await db.backups.orderBy('createdAt').reverse().offset(KEEP).primaryKeys()
  await db.backups.bulkDelete(old)
}

/** One automatic copy a day, once there is something worth keeping. */
export const dailyBackup = async () => {
  const last = await db.backups.orderBy('createdAt').last()
  if (last && Date.now() - last.createdAt < 86_400_000) return
  if (await db.sessions.count()) await createLocalBackup('Automatic')
}

export const deleteEverything = async () => {
  await db.delete()
  try {
    // Never localStorage.clear(): other apps on the same github.io address share this storage.
    localStorage.removeItem('boxer-rest-timer')
  } catch {
    /* storage may be blocked */
  }
}
