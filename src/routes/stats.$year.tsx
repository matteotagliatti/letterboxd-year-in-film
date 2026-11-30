import { useQuery } from '@tanstack/react-query'
import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { useMemo } from 'react'
import { BackgroundStatus } from '../components/BackgroundStatus'
import { StatsPage } from '../components/StatsPage'
import { metaQuery } from '../lib/queries'
import { sessionStore } from '../lib/session'
import { computeStats } from '../lib/stats'
import type { RankMode, YearSelection } from '../lib/types'

interface StatsSearch { meta?: RankMode; people?: RankMode }

// Only the non-default mode is kept in the URL.
const parseMode = (v: unknown): RankMode | undefined => (v === 'highestRated' ? v : undefined)

export const Route = createFileRoute('/stats/$year')({
  params: {
    parse: ({ year }): { year: YearSelection } => {
      if (year === 'all') return { year }
      if (!/^\d{4}$/.test(year)) throw notFound()
      return { year: Number(year) }
    },
    stringify: ({ year }) => ({ year: String(year) }),
  },
  validateSearch: (search: Record<string, unknown>): StatsSearch => ({
    meta: parseMode(search.meta),
    people: parseMode(search.people),
  }),
  beforeLoad: ({ params }) => {
    const session = sessionStore.state
    if (!session) throw redirect({ to: '/', replace: true })
    if (params.year !== 'all' && !session.years.includes(params.year)) {
      throw redirect({ to: '/stats/$year', params: { year: session.defaultYear }, replace: true })
    }
  },
  component: StatsRoute,
})

function StatsRoute() {
  const session = useSelector(sessionStore, s => s)!
  const { year } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  const priority = useQuery(metaQuery(session, 'priority'))
  const rest = useQuery({ ...metaQuery(session, 'rest'), enabled: priority.isSuccess && session.rest.length > 0 })

  const metaMap = useMemo(
    () => new Map([...(priority.data ?? []), ...(rest.data ?? [])]),
    [priority.data, rest.data],
  )
  const stats = useMemo(() => computeStats(session.data, session.filmIndex, metaMap, year), [session, metaMap, year])

  const setMode = (key: keyof StatsSearch) => (mode: RankMode) =>
    navigate({ search: prev => ({ ...prev, [key]: parseMode(mode) }), replace: true, resetScroll: false })

  return (
    <>
      <BackgroundStatus pending={rest.isFetching} failed={rest.isError && !rest.isFetching} onRetry={() => rest.refetch()} />
      <StatsPage
        stats={stats}
        metaMap={metaMap}
        years={session.years}
        onYearChange={y => navigate({ params: { year: y }, search: true })}
        ratingSource={session.apiKey ? 'TMDB' : 'IMDb'}
        metaMode={search.meta ?? 'mostWatched'}
        onMetaMode={setMode('meta')}
        peopleMode={search.people ?? 'mostWatched'}
        onPeopleMode={setMode('people')}
      />
    </>
  )
}
