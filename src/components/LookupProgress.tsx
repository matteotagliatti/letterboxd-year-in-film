import { useSelector } from '@tanstack/react-store'
import { progressStore } from '../lib/queries'
import { Panel, PanelTitle, Text } from './ui'

export function LookupProgress({ tmdb }: { tmdb: boolean }) {
  const { done, total, name, eta } = useSelector(progressStore, s => s.priority)
  const percent = total ? (done / total) * 100 : 0
  return (
    <Panel id="progress">
      <PanelTitle>{tmdb ? 'Looking up your films on TMDB…' : 'Looking up your films…'}</PanelTitle>
      <div className="h-3 overflow-hidden rounded-sm bg-card" role="progressbar" aria-label="Film lookup" aria-valuenow={Math.round(percent)}>
        <div className="h-full bg-green transition-all duration-200" style={{ width: `${percent}%` }} />
      </div>
      <Text muted>{done > 0 && `${done} / ${total} - ${name}`}</Text>
      <Text muted>{eta}</Text>
      <Text muted>Only needed once - results are cached in your browser.</Text>
    </Panel>
  )
}
