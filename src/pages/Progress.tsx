import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart } from '../components/Charts'
import { ProgressChart, type Measure } from '../components/ExerciseCharts'
import { Card, Empty, GROUP_NAME, GROUP_VAR, IconButton, PageHeader, Section, Segmented, Stat, cx } from '../components/ui'
import { addDays, addMonths, fmtDate, mondayOf, monthName, today, weekLabel } from '../lib/dates'
import { formatSet, num, plural } from '../lib/format'
import { delta, performances } from '../lib/progress'
import {
  buildRange, consistency, countGroup, recoveryDays, totalVolume, trainings, weekStreak, within, type Period,
} from '../lib/stats'
import { useApp } from '../state/AppData'
import type { Group } from '../types'

const GROUPS: Group[] = ['boxing', 'strength', 'conditioning', 'other']

function LiftCard({ id, from, to, measure }: { id: string; from: string; to: string; measure: 'weight' | 'reps' }) {
  const { sessions, exerciseMap } = useApp()
  const all = performances(sessions, id)
  const name = exerciseMap.get(id)?.name ?? all.at(-1)?.exercise.name
  if (!name) return null
  const metric = exerciseMap.get(id)?.metric ?? all.at(-1)!.exercise.metric
  const list = all.filter((p) => p.session.date >= from && p.session.date <= to && p.exercise.metric === metric)
  const last = list.at(-1)
  const change = list.length > 1 ? delta(metric, last!.top, list[0].top) : null
  // Bodyweight lifts have no weight curve, so fall back to what they do record.
  const show: Measure =
    metric === 'time' ? 'duration' : metric === 'distance' ? 'distance'
      : metric === 'reps' || (measure === 'weight' && !list.some((p) => p.top.weight)) ? 'reps' : measure
  const caption = { weight: 'Weight (kg)', reps: 'Reps', duration: 'Time', distance: 'Distance (m)' }[show]
  return (
    <Card>
      <Link to={`/exercise/${id}`} className="group flex items-start justify-between gap-3">
        <span>
          <span className="block font-bold group-hover:underline">{name}</span>
          <span className="block text-sm text-muted">{caption}, best set</span>
        </span>
        {last && (
          <span className="text-right">
            <span className="block text-lg font-bold">{formatSet(metric, last.top)}</span>
            {change && <span className={cx('block text-sm', change.dir > 0 ? 'text-good' : change.dir < 0 ? 'text-bad' : 'text-muted')}>{change.dir ? `${change.text} in this period` : 'No change'}</span>}
          </span>
        )}
      </Link>
      <div className="mt-3">
        {last ? <ProgressChart list={list} measure={show} name={name} height={170} /> : <p className="py-10 text-center text-sm text-muted">Not trained in this period</p>}
      </div>
    </Card>
  )
}

export default function Progress() {
  const { sessions, plan, settings } = useApp()
  const [period, setPeriod] = useState<Period>('all')
  const [anchor, setAnchor] = useState(today())
  const [measure, setMeasure] = useState<'weight' | 'reps'>('weight')
  const range = buildRange(period, anchor, sessions)
  const inPeriod = within(sessions, range)
  const kept = consistency(plan, range)
  const streak = weekStreak(sessions)
  const shift = (d: number) => setAnchor(period === 'week' ? addDays(anchor, 7 * d) : addMonths(anchor, d))
  const title =
    period === 'week' ? `${weekLabel(mondayOf(anchor), settings.programStart)}, ${fmtDate(range.from)} – ${fmtDate(range.to)}`
      : period === 'month' ? monthName(anchor) : `Since ${fmtDate(range.from)}`
  const unit = period === 'week' ? 'day' : range.buckets.length && period === 'all' && range.buckets[0].label.includes('/') ? 'month' : 'week'

  return (
    <>
      <PageHeader title="Progress" />
      <div className="max-w-md">
        <Segmented
          label="Period" value={period} onChange={(p) => { setPeriod(p); setAnchor(today()) }}
          options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'all', label: 'All time' }]}
        />
        <div className="mt-2 mb-4 flex min-h-11 items-center justify-between">
          {period !== 'all' && <IconButton label="Previous period" onClick={() => shift(-1)}><ChevronLeft /></IconButton>}
          <p className="font-semibold">{title}</p>
          {period !== 'all' && <IconButton label="Next period" onClick={() => shift(1)}><ChevronRight /></IconButton>}
        </div>
      </div>
      {!sessions.length && <Empty>Charts fill up as you complete workouts. Start one from the Dashboard.</Empty>}
      {sessions.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Stat label="Workouts" value={trainings(inPeriod).length} sub={plural(recoveryDays(inPeriod), 'recovery day')} />
            <Stat label="Boxing" value={countGroup(inPeriod, 'boxing')} />
            <Stat label="Strength" value={countGroup(inPeriod, 'strength')} sub={`${num(Math.round(totalVolume(inPeriod)))} kg lifted`} />
            <Stat
              label="Consistency" value={kept.percent === null ? '–' : `${kept.percent} %`}
              sub={kept.due ? `${kept.done} of ${kept.due} planned done` : `${plural(streak, 'week')} in a row`}
            />
          </div>
          <div className="mt-2 grid gap-2 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 font-bold">Workouts per {unit}</h2>
              <BarChart
                integer unit="workouts" label={`Workouts per ${unit}`}
                bars={range.buckets.map((b) => {
                  const s = within(inPeriod, b)
                  return { label: b.label, title: b.title, parts: GROUPS.map((g) => ({ name: GROUP_NAME[g], value: countGroup(s, g), color: GROUP_VAR[g] })) }
                })}
              />
            </Card>
            <Card>
              <h2 className="mb-3 font-bold">Weight lifted per {unit} (kg)</h2>
              <BarChart
                unit="kg" label={`Weight lifted per ${unit}`}
                bars={range.buckets.map((b) => ({
                  label: b.label, title: b.title,
                  parts: [{ name: 'Weight lifted', value: Math.round(totalVolume(within(inPeriod, b))), color: 'var(--c-strength)' }],
                }))}
              />
            </Card>
          </div>
          <Section title="Main lifts" action={<div className="w-44"><Segmented label="Show" value={measure} onChange={setMeasure} options={[{ value: 'weight', label: 'Weight' }, { value: 'reps', label: 'Reps' }]} /></div>}>
            <div className="grid gap-2 lg:grid-cols-2">
              {settings.keyLifts.map((id) => <LiftCard key={id} id={id} from={range.from} to={range.to} measure={measure} />)}
            </div>
            <p className="mt-3 text-sm text-muted">Every exercise has its own charts in the <Link className="underline" to="/library">exercise library</Link>. Tap the star there to show it here.</p>
          </Section>
        </>
      )}
    </>
  )
}
