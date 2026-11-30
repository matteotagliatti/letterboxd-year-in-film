import { useSelector } from '@tanstack/react-store'
import { progressStore } from '../lib/queries'

const PILL = "fixed top-3 right-4 z-20 flex items-center gap-2.5 rounded-full border border-edge bg-panel px-3.5 py-2 text-xs shadow-lg max-sm:inset-x-3 max-sm:top-auto max-sm:bottom-3 max-sm:justify-center"

export function BackgroundStatus({ pending, failed, onRetry }: { pending: boolean; failed: boolean; onRetry: () => void }) {
  const { done, total, eta } = useSelector(progressStore, s => s.rest)
  if (failed) {
    return (
      <div id="bg-status" role="status" className={PILL}>
        <span>Some films could not be loaded.</span>
        <button type="button" className="cursor-pointer text-blue underline" onClick={onRetry}>Try again</button>
      </div>
    )
  }
  if (!pending) return null
  return (
    <div id="bg-status" className={PILL}>
      <span>Loading {total - done} more films{eta && ` - ${eta}`}</span>
      <span className="h-1 w-14 overflow-hidden rounded-xs bg-card"><i className="block h-full bg-green transition-all duration-300" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></span>
    </div>
  )
}
