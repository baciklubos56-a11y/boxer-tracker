import type { Exercise, Metric, Settings, Template, TemplateExercise, WorkoutType } from '../types'
import { mondayOf, today } from '../lib/dates'

export const BASE_CATEGORIES = [
  'Chest', 'Back', 'Shoulders', 'Legs', 'Biceps / Triceps', 'Core', 'Neck',
  'Wrist / Forearms', 'Plyometrics', 'Cardio', 'Boxing', 'Mobility', 'Other',
]

export const seedTypes: WorkoutType[] = [
  { id: 'boxing', name: 'Box / Kickbox', group: 'boxing', order: 0 },
  { id: 'strength', name: 'Strength', group: 'strength', order: 1 },
  { id: 'conditioning', name: 'Speed / Conditioning', group: 'conditioning', order: 2 },
  { id: 'technique', name: 'Individual Technique', group: 'boxing', order: 3 },
  { id: 'recovery', name: 'Recovery', group: 'recovery', order: 4 },
  { id: 'rest', name: 'REST', group: 'recovery', order: 5 },
  { id: 'custom', name: 'Custom Workout', group: 'other', order: 6 },
]

type Row = [id: string, name: string, category: string, metric: Metric]
const rows: Row[] = [
  ['box-jumps', 'Box jumps', 'Plyometrics', 'reps'],
  ['bench-press', 'Bench press', 'Chest', 'weight'],
  ['squat', 'Squat', 'Legs', 'weight'],
  ['incline-db-press', 'Incline DB press', 'Chest', 'weight'],
  ['pull-ups', 'Pull-ups', 'Back', 'weight'],
  ['face-pulls', 'Face pulls', 'Shoulders', 'weight'],
  ['plate-rotations', 'Plate rotations', 'Core', 'weight'],
  ['broad-jumps', 'Broad jumps', 'Plyometrics', 'reps'],
  ['romanian-deadlift', 'Romanian deadlift', 'Legs', 'weight'],
  ['dumbbell-rows', 'Dumbbell rows', 'Back', 'weight'],
  ['shoulder-press', 'Shoulder press', 'Shoulders', 'weight'],
  ['bulgarian-split-squats', 'Bulgarian split squats', 'Legs', 'weight'],
  ['cable-rows', 'Cable rows', 'Back', 'weight'],
  ['hanging-knee-raises', 'Hanging knee raises', 'Core', 'reps'],
  ['biceps-curls', 'Biceps curls', 'Biceps / Triceps', 'weight'],
  ['shadowboxing', 'Shadowboxing', 'Boxing', 'time'],
  ['footwork', 'Footwork', 'Boxing', 'time'],
  ['jab-cross', 'Jab + Cross', 'Boxing', 'time'],
  ['hooks-uppercuts', 'Hooks + Uppercuts', 'Boxing', 'time'],
  ['defense-slips', 'Defense / Slips', 'Boxing', 'time'],
  ['combinations', 'Combinations', 'Boxing', 'time'],
  ['free-shadowboxing', 'Free Shadowboxing', 'Boxing', 'time'],
  ['sprint', 'Sprint 20–30 m', 'Cardio', 'distance'],
  ['explosive-bulgarian-squats', 'Explosive Bulgarian squats', 'Plyometrics', 'reps'],
  ['burpees', 'Burpees', 'Cardio', 'reps'],
  ['jump-rope', 'Jump rope', 'Cardio', 'time'],
  ['medicine-ball-rotations', 'Medicine ball rotations', 'Plyometrics', 'weight'],
  ['plank', 'Plank', 'Core', 'time'],
  ['russian-twists', 'Russian twists', 'Core', 'weight'],
  ['pallof-press', 'Pallof press', 'Core', 'weight'],
  ['dead-bug', 'Dead bug', 'Core', 'reps'],
  ['wrist-curls', 'Wrist curls', 'Wrist / Forearms', 'weight'],
  ['reverse-wrist-curls', 'Reverse wrist curls', 'Wrist / Forearms', 'weight'],
  ['isometric-wrist-hold', 'Isometric wrist hold', 'Wrist / Forearms', 'time'],
  ['neck-forward', 'Neck isometric forward', 'Neck', 'time'],
  ['neck-backward', 'Neck isometric backward', 'Neck', 'time'],
  ['neck-sides', 'Neck isometric sides', 'Neck', 'time'],
  ['stretching', 'Stretching', 'Mobility', 'time'],
  ['mobility', 'Mobility', 'Mobility', 'time'],
  ['walking', 'Walking', 'Cardio', 'time'],
]

export const seedExercises: Exercise[] = rows.map(([id, name, category, metric]) => ({
  id, name, category, metric, notes: '', createdAt: 0,
}))

type Target = Partial<Pick<TemplateExercise, 'reps' | 'weight' | 'duration' | 'distance' | 'notes'>>
const list = (templateId: string, items: [id: string, sets: number, target: Target][]): TemplateExercise[] =>
  items.map(([exerciseId, sets, t], i) => ({
    id: `${templateId}-${i}`, exerciseId, sets, reps: '', weight: null, duration: null, distance: null, notes: '',
    targetsEditedAt: 0, ...t,
  }))
const r = (reps: string): Target => ({ reps })
const t = (duration: number): Target => ({ duration })

const templates: Omit<Template, 'order' | 'createdAt' | 'notes'>[] = [
  {
    id: 'strength-a', name: 'Strength A', focus: 'Strength + explosiveness', typeId: 'strength',
    exercises: list('strength-a', [
      ['box-jumps', 3, r('4')], ['bench-press', 3, r('5')], ['squat', 3, r('5')], ['incline-db-press', 2, r('8')],
      ['pull-ups', 3, r('6–8')], ['face-pulls', 2, r('15')], ['plate-rotations', 2, r('12')],
    ]),
  },
  {
    id: 'strength-b', name: 'Strength B', focus: 'Strength + stability', typeId: 'strength',
    exercises: list('strength-b', [
      ['broad-jumps', 3, r('4')], ['romanian-deadlift', 3, r('6')], ['dumbbell-rows', 3, r('8')],
      ['shoulder-press', 2, r('8')], ['bulgarian-split-squats', 2, r('8')], ['cable-rows', 2, r('10')],
      ['hanging-knee-raises', 3, r('12')], ['biceps-curls', 2, r('10')],
    ]),
  },
  { id: 'box-kickbox', name: 'Box / Kickbox', focus: 'Gym session', typeId: 'boxing', exercises: [] },
  {
    id: 'individual-technique', name: 'Individual Technique', focus: 'Solo boxing drills', typeId: 'technique',
    exercises: list('individual-technique', [
      ['shadowboxing', 2, t(180)], ['footwork', 2, t(180)], ['jab-cross', 2, t(180)], ['hooks-uppercuts', 2, t(180)],
      ['defense-slips', 2, t(180)], ['combinations', 2, t(180)], ['free-shadowboxing', 1, t(180)],
    ]),
  },
  {
    id: 'speed-conditioning', name: 'Speed / Conditioning', focus: 'Speed, plyometrics, conditioning', typeId: 'conditioning',
    exercises: list('speed-conditioning', [
      ['sprint', 5, { distance: 30 }], ['box-jumps', 3, r('4')], ['broad-jumps', 3, r('4')],
      ['explosive-bulgarian-squats', 3, r('6')], ['burpees', 3, r('10')], ['jump-rope', 3, t(180)],
      ['medicine-ball-rotations', 3, r('10')],
    ]),
  },
  {
    id: 'core', name: 'Core', focus: 'Stability and rotation', typeId: 'strength',
    exercises: list('core', [
      ['plank', 3, t(45)], ['russian-twists', 3, r('20')], ['pallof-press', 3, r('10')], ['dead-bug', 3, r('10')],
      ['hanging-knee-raises', 3, r('12')], ['plate-rotations', 2, r('12')],
    ]),
  },
  {
    id: 'wrist-forearms', name: 'Wrist / Forearms', focus: 'Punch support', typeId: 'strength',
    exercises: list('wrist-forearms', [
      ['wrist-curls', 3, r('15')], ['reverse-wrist-curls', 3, r('15')], ['isometric-wrist-hold', 3, t(30)],
    ]),
  },
  {
    id: 'neck', name: 'Neck', focus: 'Isometric holds', typeId: 'strength',
    exercises: list('neck', [['neck-forward', 3, t(20)], ['neck-backward', 3, t(20)], ['neck-sides', 3, t(20)]]),
  },
  {
    id: 'recovery', name: 'Recovery', focus: 'Stretch, move, walk', typeId: 'recovery',
    exercises: list('recovery', [['stretching', 1, t(600)], ['mobility', 1, t(600)], ['walking', 1, t(1800)]]),
  },
  { id: 'rest', name: 'REST', focus: 'Day off', typeId: 'rest', exercises: [] },
]

export const seedTemplates: Template[] = templates.map((x, i) => ({ ...x, notes: '', order: i, createdAt: 0 }))

export const defaultSettings = (): Settings => ({
  id: 'app',
  programStart: mondayOf(today()),
  restDefault: 90,
  autoRest: true,
  sound: true,
  theme: 'dark',
  weightStep: 2.5,
  customCategories: [],
  keyLifts: ['bench-press', 'squat', 'romanian-deadlift', 'pull-ups'],
  lastExportAt: null,
})
