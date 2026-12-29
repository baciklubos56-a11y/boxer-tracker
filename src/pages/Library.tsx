import { ChevronRight, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ExerciseForm } from '../components/pickers'
import { Button, Chips, Empty, PageHeader, Sheet } from '../components/ui'
import { formatSet } from '../lib/format'
import { performances } from '../lib/progress'
import { useApp } from '../state/AppData'

export default function Library() {
  const { exercises, categories, sessions } = useApp()
  const go = useNavigate()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const list = exercises.filter((e) => (!cat || e.category === cat) && e.name.toLowerCase().includes(q.trim().toLowerCase()))
  const groups = categories.map((c) => ({ c, items: list.filter((e) => e.category === c) })).filter((g) => g.items.length)
  return (
    <>
      <PageHeader title="Exercise library" action={<Button variant="primary" onClick={() => setCreating(true)}><Plus size={18} />New</Button>} />
      <div className="relative">
        <Search size={18} className="absolute top-3.5 left-3.5 text-muted" />
        <input aria-label="Search exercises" className="field pl-10!" placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="mt-3"><Chips label="Filter by category" options={categories.filter((c) => exercises.some((e) => e.category === c))} value={cat} onChange={setCat} /></div>
      {groups.map(({ c, items }) => (
        <section key={c} className="mt-6">
          <h2 className="mb-2 font-bold text-muted">{c}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-surface">
            {items.map((e) => {
              const last = performances(sessions, e.id).at(-1)
              return (
                <li key={e.id}>
                  <Link to={`/exercise/${e.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 transition hover:bg-raised">
                    <span className="min-w-0 flex-1 font-semibold break-words">{e.name}</span>
                    {last && <span className="text-sm text-muted">{formatSet(last.exercise.metric, last.top)}</span>}
                    <ChevronRight size={18} className="shrink-0 text-muted" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {!groups.length && <div className="mt-6"><Empty>No exercise matches. Change the filter or create a new one.</Empty></div>}
      {creating && <Sheet title="New exercise" onClose={() => setCreating(false)}><ExerciseForm initialName={q.trim()} onDone={(e) => go(`/exercise/${e.id}`)} /></Sheet>}
    </>
  )
}
