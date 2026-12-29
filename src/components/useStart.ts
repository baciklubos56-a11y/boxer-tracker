import { useNavigate } from 'react-router-dom'
import { buildSession, saveActive } from '../db/actions'
import { today } from '../lib/dates'
import { useApp } from '../state/AppData'
import type { PlanEntry, Template } from '../types'
import { confirmDialog } from './ui'

/** Starts Workout Mode, asking first when another workout is still running. */
export const useStart = () => {
  const app = useApp()
  const go = useNavigate()
  return async (template: Template | null, entry: PlanEntry | null = null) => {
    if (app.active) {
      const replace = await confirmDialog({
        title: `${app.active.name} is still running`,
        body: 'Starting a new workout discards the running one and the sets you ticked in it. To keep them, cancel and finish it first.',
        action: 'Discard and start',
        danger: true,
      })
      if (!replace) return
    }
    await saveActive(
      buildSession({ template, entry, date: today(), exercises: app.exerciseMap, types: app.types, sessions: app.sessions }),
    )
    go('/workout')
  }
}
