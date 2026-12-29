import { ChevronDown, Flag } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { BoxingFields } from '../components/BoxingFields'
import { RestBar, unlockAudio, useRest } from '../components/RestTimer'
import { SessionExercises } from '../components/SessionExercises'
import { Button, Field, IconButton, NumberInput, Sheet, confirmDialog, toast } from '../components/ui'
import { useElapsed } from '../components/useElapsed'
import { discardActive, saveActive, saveSession } from '../db/actions'
import { db } from '../db/db'
import { clock, plural } from '../lib/format'
import { doneSets } from '../lib/progress'
import { useApp } from '../state/AppData'
import type { Session } from '../types'

/** Keeps the phone awake while a workout is on screen, where the browser allows it. */
const useWakeLock = () => {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let gone = false
    const get = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock?.request('screen')
        if (gone) void lock?.release()
      } catch {
        /* low battery mode or unsupported */
      }
    }
    void get()
    document.addEventListener('visibilitychange', get)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', get)
      void lock?.release()
    }
  }, [])
}

function Mode({ initial }: { initial: Session }) {
  const { settings } = useApp()
  const go = useNavigate()
  const [s, setS] = useState(initial)
  const [finishing, setFinishing] = useState<{ minutes: number | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const closed = useRef(false)
  const elapsed = useElapsed(s.startedAt)
  const timer = useRest()
  useWakeLock()

  // Every change is written to IndexedDB at once: closing the app never loses a set.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (!closed.current) void saveActive(s)
  }, [s])

  const total = s.exercises.reduce((n, e) => n + e.sets.length, 0)
  const done = doneSets(s)

  const finish = async () => {
    setBusy(true)
    closed.current = true
    timer.stop()
    const minutes = finishing?.minutes ?? 0
    // An untouched duration keeps its seconds.
    const duration = minutes === Math.max(1, Math.round(elapsed / 60)) ? elapsed : minutes * 60
    await saveSession({ ...s, duration })
    go(`/session/${s.id}?finished=1`, { replace: true })
  }
  const discard = async () => {
    setFinishing(null)
    if (!(await confirmDialog({ title: 'Discard this workout?', body: 'The sets you ticked are deleted and nothing is saved to the history.', action: 'Discard workout', danger: true }))) return
    closed.current = true
    timer.stop()
    go('/', { replace: true })
    await discardActive()
    toast('Workout discarded')
  }

  return (
    <div className="min-h-dvh pb-32">
      <header className="sticky top-0 z-10 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-2xl items-center gap-2 py-2 pr-4 pl-1">
          <IconButton label="Minimise workout" onClick={() => go('/')}><ChevronDown /></IconButton>
          <div className="min-w-0 flex-1">
            <h1 className="truncate leading-tight font-bold">{s.name}</h1>
            <p className="text-sm text-muted tabular-nums">{clock(elapsed)}{total > 0 && `, ${done} of ${total} sets`}</p>
          </div>
          <Button variant="primary" onClick={() => setFinishing({ minutes: Math.max(1, Math.round(elapsed / 60)) })}><Flag size={17} />Finish</Button>
        </div>
      </header>
      <main className="mx-auto grid max-w-2xl gap-3 px-4 pt-4">
        {s.boxing && !s.exercises.length && (
          <div className="rounded-3xl bg-surface py-8 text-center">
            <p className="wide text-7xl tabular-nums" role="timer">{clock(elapsed)}</p>
            <p className="mt-2 text-muted">Session time</p>
          </div>
        )}
        {s.boxing && <BoxingFields value={s.boxing} onChange={(boxing) => setS((x) => ({ ...x, boxing }))} />}
        <SessionExercises
          live session={s} onChange={(fn) => setS(fn)}
          onSetDone={() => {
            unlockAudio()
            if (settings.autoRest) timer.start(settings.restDefault)
          }}
        />
        <Field label="Workout notes">
          <textarea className="field" rows={3} placeholder="How did it feel?" value={s.notes} onChange={(e) => { const notes = e.target.value; setS((x) => ({ ...x, notes })) }} />
        </Field>
      </main>
      <RestBar timer={timer} />
      {finishing && (
        <Sheet
          title="Finish workout" onClose={() => setFinishing(null)}
          footer={
            <>
              <Button variant="danger" className="flex-1" onClick={discard}>Discard</Button>
              <Button variant="primary" className="flex-1" disabled={busy} onClick={finish}>Save workout</Button>
            </>
          }
        >
          <div className="grid gap-4">
            {total > 0 && (
              <p className={done < total ? 'text-text' : 'text-muted'}>
                {done < total ? `${plural(total - done, 'set')} not ticked. Only ticked sets are saved to your progress.` : 'All sets done.'}
              </p>
            )}
            <Field label="Duration (min)">
              <NumberInput integer label="Duration in minutes" value={finishing.minutes} onChange={(minutes) => setFinishing({ minutes })} />
            </Field>
            <Field label="Workout notes">
              <textarea className="field" rows={3} value={s.notes} onChange={(e) => { const notes = e.target.value; setS((x) => ({ ...x, notes })) }} />
            </Field>
          </div>
        </Sheet>
      )}
    </div>
  )
}

export default function WorkoutMode() {
  // Read once, straight from the database: the live query may still be a moment behind a workout
  // that was started just now, and finishing clears it before the summary opens.
  const [initial, setInitial] = useState<Session | null | undefined>()
  useEffect(() => {
    void db.active.get('current').then((a) => setInitial(a?.session ?? null))
  }, [])
  if (initial === undefined) return <div className="min-h-dvh" aria-busy="true" />
  return initial ? <Mode initial={initial} /> : <Navigate to="/" replace />
}
