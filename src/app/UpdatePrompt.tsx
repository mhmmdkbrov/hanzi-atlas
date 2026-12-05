import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '@/design/ui'

/** Offline-ready / new-version notice from the service worker. */
export function UpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!offlineReady && !needRefresh) return null
  return (
    <div role="status" className="fixed right-4 bottom-4 z-50 max-w-sm rounded-xs border border-line bg-surface p-4 shadow-[var(--shadow)]">
      <p className="text-sm text-ink">
        {needRefresh ? 'A new version of the app is available.' : 'The app is ready to work offline. Datasets are cached as you open them.'}
      </p>
      <div className="mt-3 flex gap-2">
        {needRefresh && (
          <Button variant="primary" size="sm" onClick={() => void updateServiceWorker(true)}>
            Update
          </Button>
        )}
        <Button
          size="sm"
          variant="quiet"
          onClick={() => {
            setOfflineReady(false)
            setNeedRefresh(false)
          }}
        >
          Dismiss
        </Button>
      </div>
    </div>
  )
}
