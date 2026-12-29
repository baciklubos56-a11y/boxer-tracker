import { Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatSet } from '../lib/format'
import { recordsIn } from '../lib/progress'
import { useApp } from '../state/AppData'
import type { Session } from '../types'

/** Exercises, sets, weights and notes exactly as they were logged. */
export function SessionBody({ session }: { session: Session }) {
  const { sessions } = useApp()
  const records = new Set(recordsIn(session, sessions).map((r) => r.exerciseId))
  return (
    <div className="grid gap-4">
      {session.exercises.map((e) => {
        const done = e.sets.filter((s) => s.done)
        return (
          <div key={e.id}>
            <div className="flex items-center gap-2">
              <Link to={`/exercise/${e.exerciseId}`} className="font-bold break-words hover:underline">{e.name}</Link>
              {records.has(e.exerciseId) && <span className="flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-on-accent"><Trophy size={12} />PR</span>}
            </div>
            {done.length ? (
              <ol className="mt-1.5 flex flex-wrap gap-1.5">
                {done.map((s, i) => (
                  <li key={s.id ?? i} className="rounded-lg bg-raised px-2.5 py-1 font-semibold tabular-nums">{formatSet(e.metric, s)}</li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted">Skipped</p>
            )}
            {e.notes && <p className="mt-1.5 text-sm whitespace-pre-wrap text-muted">{e.notes}</p>}
          </div>
        )
      })}
      {session.notes && (
        <div>
          <h3 className="text-sm font-semibold text-muted">Notes</h3>
          <p className="mt-1 whitespace-pre-wrap">{session.notes}</p>
        </div>
      )}
    </div>
  )
}
