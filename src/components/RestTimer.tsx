import { Timer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { clock } from '../lib/format'
import { useApp } from '../state/AppData'
import { Button, MinSecInput, Sheet } from './ui'

const KEY = 'boxer-rest-timer'
interface Rest { endAt: number; total: number }

let audio: AudioContext | null = null
/** Call inside a tap: iOS only lets sound play after a user gesture. */
export const unlockAudio = () => {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    audio = null
  }
}
/** Two strikes, like the bell between rounds. */
const bell = () => {
  if (!audio) return
  for (const at of [0, 0.35]) {
    for (const [freq, vol] of [[880, 0.4], [1320, 0.2], [2217, 0.12]]) {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      const t = audio.currentTime + at
      osc.frequency.value = freq
      gain.gain.setValueAtTime(vol, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9)
      osc.connect(gain).connect(audio.destination)
      osc.start(t)
      osc.stop(t + 1)
    }
  }
}

const load = (): Rest | null => {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Rest | null
    return r && r.endAt > Date.now() ? r : null
  } catch {
    return null
  }
}
const store = (r: Rest | null) => {
  try {
    if (r) localStorage.setItem(KEY, JSON.stringify(r))
    else localStorage.removeItem(KEY)
  } catch {
    /* storage may be blocked; the timer still runs */
  }
}

/** Counts towards an end time, so it stays right after a reload or with the screen off. */
export const useRest = () => {
  const { settings } = useApp()
  const [rest, setRest] = useState<Rest | null>(load)
  const [left, setLeft] = useState(() => (rest ? rest.endAt - Date.now() : 0))
  const sound = useRef(settings.sound)
  sound.current = settings.sound
  useEffect(() => {
    if (!rest) return
    const tick = () => {
      const ms = rest.endAt - Date.now()
      setLeft(ms)
      if (ms > 0) return
      setRest(null)
      store(null)
      if (ms > -3000) {
        if (sound.current) bell()
        navigator.vibrate?.([200, 100, 200])
      }
    }
    tick()
    const id = setInterval(tick, 200)
    return () => clearInterval(id)
  }, [rest])
  const set = (r: Rest | null) => {
    setRest(r)
    store(r)
    if (r) setLeft(r.endAt - Date.now())
  }
  return {
    rest, left,
    start: (sec: number) => sec > 0 && set({ endAt: Date.now() + sec * 1000, total: sec }),
    extend: (sec: number) => rest && set({ endAt: rest.endAt + sec * 1000, total: rest.total + sec }),
    stop: () => set(null),
  }
}

export function RestBar({ timer }: { timer: ReturnType<typeof useRest> }) {
  const [custom, setCustom] = useState(false)
  const [sec, setSec] = useState<number | null>(180)
  const { rest, left } = timer
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      {rest && (
        <div className="absolute inset-x-0 top-0 h-1 bg-line">
          <div className="h-full bg-accent transition-[width] duration-200 ease-linear" style={{ width: `${Math.max(0, Math.min(100, (left / (rest.total * 1000)) * 100))}%` }} />
        </div>
      )}
      <div className="mx-auto flex min-h-18 max-w-2xl items-center gap-2 px-4 py-2">
        {rest ? (
          <>
            <span className="text-sm text-muted">Rest</span>
            <span role="timer" className="wide flex-1 text-4xl tabular-nums">{clock(Math.ceil(left / 1000))}</span>
            <Button onClick={() => timer.extend(15)}>+15 s</Button>
            <Button onClick={timer.stop}>Skip</Button>
          </>
        ) : (
          <>
            <Timer size={20} className="shrink-0 text-muted" aria-label="Rest timer" />
            {[30, 60, 90, 120].map((s) => (
              <button
                key={s} type="button" aria-label={`Rest ${s} seconds`}
                onClick={() => { unlockAudio(); timer.start(s) }}
                className="min-h-12 flex-1 rounded-xl bg-raised font-semibold tabular-nums active:scale-95"
              >
                {s}
              </button>
            ))}
            <button type="button" onClick={() => setCustom(true)} className="min-h-12 rounded-xl bg-raised px-3 font-semibold">Custom</button>
          </>
        )}
      </div>
      {custom && (
        <Sheet
          title="Custom rest" onClose={() => setCustom(false)}
          footer={
            <Button variant="primary" className="flex-1" disabled={!sec} onClick={() => { unlockAudio(); timer.start(sec ?? 0); setCustom(false) }}>Start rest</Button>
          }
        >
          <MinSecInput label="Rest" value={sec} onChange={setSec} />
        </Sheet>
      )}
    </div>
  )
}
