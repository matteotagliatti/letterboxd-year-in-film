import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router'
import { Panel, PanelTitle } from '../components/ui'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
  notFoundComponent: () => (
    <Panel>
      <PanelTitle>Page not found</PanelTitle>
      <Link to="/" className="text-blue underline">Back to the start</Link>
    </Panel>
  ),
})

function Root() {
  return (
    <>
      <header className="border-b border-line px-6 py-3 text-white">
        <Link to="/">
          <span>{['bg-green', 'bg-blue', 'bg-orange'].map(c => <i key={c} className={`mr-0.5 inline-block size-2.5 rounded-full ${c}`} />)}</span>{' '}
          <strong className="font-bold">Year in Film</strong>
        </Link>{' '}
        <span className="text-muted">- free Letterboxd stats from your export</span>
      </header>
      <main className="mx-auto max-w-5xl p-6 max-sm:p-4"><Outlet /></main>
    </>
  )
}
