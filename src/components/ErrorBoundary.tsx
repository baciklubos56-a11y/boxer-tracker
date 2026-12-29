import { Component, type ReactNode } from 'react'
import { exportToFile } from '../db/backup'

/** Last resort: the data is safe in IndexedDB, so offer a reload and an export. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6">
        <h1 className="text-2xl font-bold">This screen could not be shown</h1>
        <p className="text-muted">Your training data is still stored on this device. Reload the app, or export a backup first.</p>
        <p className="text-sm break-words text-muted">{this.state.error.message}</p>
        <button type="button" className="min-h-12 rounded-xl bg-accent font-bold text-on-accent" onClick={() => { location.hash = '#/'; location.reload() }}>Reload app</button>
        <button type="button" className="min-h-12 rounded-xl bg-raised font-semibold" onClick={() => void exportToFile()}>Export backup</button>
      </div>
    )
  }
}
