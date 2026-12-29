import { ChevronLeft, ChevronRight, Copy } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { WeekBoard, dayItems } from '../components/WeekBoard'
import { Button, IconButton, PageHeader, toast } from '../components/ui'
import { copyPreviousWeek } from '../db/actions'
import { addDays, fmtDate, mondayOf, today, weekDays, weekLabel } from '../lib/dates'
import { plural } from '../lib/format'
import { useApp } from '../state/AppData'

export default function Plan() {
  const { settings, plan, sessions } = useApp()
  const [params, setParams] = useSearchParams()
  const thisWeek = mondayOf(today())
  const q = params.get('week')
  const monday = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? mondayOf(q) : thisWeek
  const go = (m: string) => setParams(m === thisWeek ? {} : { week: m }, { replace: true })
  const items = weekDays(monday).flatMap((d) => dayItems(d, plan, sessions))
  const completed = items.filter((i) => i.session).length
  return (
    <>
      <PageHeader
        title="Weekly plan"
        sub={`${weekLabel(monday, settings.programStart)}, ${fmtDate(monday)} – ${fmtDate(addDays(monday, 6))}`}
        action={
          <>
            <IconButton label="Previous week" onClick={() => go(addDays(monday, -7))}><ChevronLeft /></IconButton>
            <IconButton label="Next week" onClick={() => go(addDays(monday, 7))}><ChevronRight /></IconButton>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-muted">
          {items.length ? `${completed} of ${items.length} completed` : 'Nothing planned yet'}
        </p>
        {monday !== thisWeek && <Button onClick={() => go(thisWeek)}>This week</Button>}
        <Button
          onClick={async () => {
            const n = await copyPreviousWeek(monday)
            toast(n ? `${plural(n, 'workout')} copied into empty days` : 'Nothing to copy into empty days')
          }}
        >
          <Copy size={17} />Copy last week
        </Button>
      </div>
      <WeekBoard monday={monday} />
      <p className="mt-6 max-w-prose text-sm text-muted">
        Drag a planned workout by its handle to another day, or tap it to start, change, move or log it.
      </p>
    </>
  )
}
