import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { NewWorkoutForm } from '../components/pickers'
import { Button, GROUP_BG, PageHeader, Sheet, cx } from '../components/ui'
import { plural } from '../lib/format'
import { useApp } from '../state/AppData'

export default function Workouts() {
  const { templates, types } = useApp()
  const [creating, setCreating] = useState(false)
  const go = useNavigate()
  return (
    <>
      <PageHeader title="Workouts" action={<Button variant="primary" onClick={() => setCreating(true)}><Plus size={18} />New</Button>} />
      <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((t) => {
          const type = types.find((x) => x.id === t.typeId)
          return (
            <li key={t.id}>
              <Link to={`/workouts/${t.id}`} className="flex h-full min-h-20 items-center gap-3 rounded-2xl bg-surface py-3 pr-3 pl-4 transition hover:bg-raised">
                <span className={cx('h-11 w-1.5 shrink-0 rounded-full', GROUP_BG[type?.group ?? 'other'])} />
                <span className="min-w-0 flex-1">
                  <span className="wide block text-lg break-words">{t.name}</span>
                  <span className="mt-0.5 block text-sm text-muted">
                    {t.focus || type?.name}{t.exercises.length > 0 && `, ${plural(t.exercises.length, 'exercise')}`}
                  </span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-muted" />
              </Link>
            </li>
          )
        })}
      </ul>
      {creating && (
        <Sheet title="New workout" onClose={() => setCreating(false)}>
          <NewWorkoutForm onDone={(t) => go(`/workouts/${t.id}`)} />
        </Sheet>
      )}
    </>
  )
}
