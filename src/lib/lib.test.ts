import { describe, expect, it } from 'vitest'
import type { Exercise, Session, TemplateExercise } from '../types'
import { addDays, mondayOf, weekDays, weekLabel } from './dates'
import { clock, formatSet, parseNum, repsFromTarget } from './format'
import { delta, performances, personalBest, prefillSets, recordsIn, sessionVolume } from './progress'

const session = (date: string, sets: [weight: number | null, reps: number, done?: boolean][]): Session => ({
  id: date, date, name: 'Strength A', typeName: 'Strength', group: 'strength', templateId: null, planEntryId: null,
  planned: null, startedAt: Date.parse(date), savedAt: Date.parse(date), duration: 3600, notes: '', boxing: null,
  exercises: [{
    id: 'x', exerciseId: 'bench', name: 'Bench press', category: 'Chest', metric: 'weight', target: '', notes: '',
    sets: sets.map(([weight, reps, done = true], i) => ({ id: String(i), weight, reps, duration: null, distance: null, done })),
  }],
})
// The four weeks from the brief.
const w1 = session('2026-12-01', [[25, 5]])
const w2 = session('2026-12-08', [[27.5, 5]])
const w3 = session('2026-12-15', [[30, 5], [30, 5], [40, 5, false]])
const w4 = session('2026-12-22', [[30, 7]])
const all = [w4, w2, w1, w3]
const bench: Exercise = { id: 'bench', name: 'Bench', category: 'Chest', metric: 'weight', notes: '', createdAt: 0 }
const target: TemplateExercise = { id: 't', exerciseId: 'bench', sets: 3, reps: '6–8', weight: 20, duration: null, distance: null, notes: '', targetsEditedAt: 0 }

describe('dates', () => {
  it('uses Monday-based weeks across the new year', () => {
    expect(mondayOf('2027-01-03')).toBe('2026-12-28')
    expect(weekDays('2026-12-28')[6]).toBe('2027-01-03')
    expect(weekLabel('2026-12-28', '2026-12-29')).toBe('Week 01')
    expect(weekLabel('2027-01-04', '2026-12-29')).toBe('Week 02')
    expect(weekLabel('2026-12-21', '2026-12-29')).toBe('Week −01')
  })
  it('survives daylight-saving changes', () => {
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29')
    expect(mondayOf('2027-10-31')).toBe('2027-10-25')
  })
})

describe('format', () => {
  it('reads decimal commas and points', () => {
    expect(parseNum('27,5')).toBe(27.5)
    expect(parseNum('27.5')).toBe(27.5)
    expect(parseNum('')).toBeNull()
    expect(repsFromTarget('6–8')).toBe(6)
    expect(clock(95)).toBe('1:35')
    expect(formatSet('weight', { weight: 27.5, reps: 5, duration: null, distance: null })).toBe('27,5 kg × 5')
  })
})

describe('progress', () => {
  it('orders performances and ignores unticked sets', () => {
    const list = performances(all, 'bench')
    expect(list.map((p) => p.top.weight)).toEqual([25, 27.5, 30, 30])
    expect(sessionVolume(w3)).toBe(300)
  })
  it('recognises weight records, rep records and baselines', () => {
    expect(recordsIn(w1, all)).toEqual([])
    expect(recordsIn(w2, all)[0]).toMatchObject({ label: 'Heaviest weight', value: '27,5 kg × 5' })
    expect(recordsIn(w4, all)[0]).toMatchObject({ label: 'Best set', value: '30 kg × 7' })
    expect(personalBest(performances(all, 'bench'))!.set.reps).toBe(7)
  })
  it('counts bodyweight records by reps', () => {
    const a = session('2026-12-01', [[null, 6]])
    const b = session('2026-12-08', [[null, 8]])
    expect(recordsIn(b, [a, b])[0]).toMatchObject({ label: 'Most reps', value: '8 reps' })
  })
  it('compares with the previous workout', () => {
    expect(delta('weight', w4.exercises[0].sets[0], w3.exercises[0].sets[0])).toEqual({ text: '+2 reps', dir: 1 })
  })
  it('prefills from the last workout unless the plan was edited later', () => {
    expect(prefillSets(target, bench, all).map((s) => [s.weight, s.reps, s.done])).toEqual([[30, 7, false], [30, 7, false], [30, 7, false]])
    expect(prefillSets({ ...target, targetsEditedAt: Date.parse('2026-12-28') }, bench, all)[0]).toMatchObject({ weight: 20, reps: 6 })
    expect(prefillSets(target, bench, [])[0]).toMatchObject({ weight: 20, reps: 6 })
  })
})
