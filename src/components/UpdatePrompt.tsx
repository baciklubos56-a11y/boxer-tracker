import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from './ui'

export function UpdatePrompt() {
  const { needRefresh: [ready, setReady], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Installed apps can stay open for days; look for a new version when they come back.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg?.update().catch(() => {})
      })
    },
  })
  if (!ready) return null
  return (
    <div role="status" className="fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-raised p-2 pl-4 shadow-xl">
      <span className="flex-1 font-semibold">A new version is ready</span>
      <Button variant="ghost" onClick={() => setReady(false)}>Later</Button>
      <Button variant="primary" onClick={() => void updateServiceWorker(true)}>Update</Button>
    </div>
  )
}
