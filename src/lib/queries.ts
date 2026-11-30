import { queryOptions } from '@tanstack/react-query'
import { Store } from '@tanstack/react-store'
import { filmCache } from './cache'
import { CINEMETA_UNAVAILABLE, CinemetaClient } from './cinemeta'
import { makeEta } from './eta'
import type { Session } from './session'
import { TMDB_UNAUTHORIZED, TMDB_UNAVAILABLE, TmdbClient } from './tmdb'

export interface Progress { done: number; total: number; name: string; eta: string }
type Batch = 'priority' | 'rest'

const IDLE: Progress = { done: 0, total: 0, name: '', eta: '' }

/** Live lookup progress, kept outside the query cache because it changes on every film. */
export const progressStore = new Store<Record<Batch, Progress>>({ priority: IDLE, rest: IDLE })

export function metaQuery(session: Session, batch: Batch) {
  return queryOptions({
    queryKey: ['film-meta', session.id, batch],
    structuralSharing: false, // the result is a Map
    queryFn: () => {
      const films = session[batch]
      const report = (p: Progress) => progressStore.setState(s => ({ ...s, [batch]: p }))
      const client = session.apiKey
        ? new TmdbClient({ apiKey: session.apiKey, cache: filmCache })
        : new CinemetaClient({ cache: filmCache })
      const eta = makeEta(films.length)
      report({ ...IDLE, total: films.length })
      return client.enrich(films, (done, total, film) => report({ done, total, name: film.name, eta: eta(done) }))
    },
  })
}

export const worldMapQuery = queryOptions({
  queryKey: ['world-map'],
  // 1.2 MB of path data, so it is its own chunk and only fetched once a map is drawn.
  queryFn: async () => (await import('../data/world-map.json')).default,
})

export function errorMessage(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e)
  if (message === TMDB_UNAUTHORIZED) return 'TMDB rejected that API key - double-check it (v3 auth key), or clear the key field to continue without one.'
  if (message === CINEMETA_UNAVAILABLE || message === TMDB_UNAVAILABLE) return "Couldn't reach the film database - check your connection and try again."
  return message
}
