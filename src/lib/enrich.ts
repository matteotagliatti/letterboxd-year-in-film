import { poolMap } from './pool'
import type { FilmMeta, FilmRef, MetaCache, MetaMap, OnProgress } from './types'

/** This many unreachable lookups in a row means an outage: abort instead of nulling every film. */
const OUTAGE_THRESHOLD = 8

interface EnrichOptions {
  films: FilmRef[]
  cache: MetaCache
  cacheKey: (film: FilmRef) => string
  lookup: (film: FilmRef) => Promise<FilmMeta | null>
  concurrency: number
  isFatal: (e: unknown) => boolean
  countsAsOutage: (e: unknown) => boolean
  onProgress?: OnProgress | null
}

/** Cache-first bulk lookup shared by both metadata clients. */
export async function enrichFilms(o: EnrichOptions): Promise<MetaMap> {
  const out: MetaMap = new Map()
  let done = 0
  let consecutiveFailures = 0
  await poolMap(o.films, o.concurrency, async film => {
    // A cached null (earlier no-match) is retried, in case the source has since added the film.
    let meta = (await o.cache.get(o.cacheKey(film))) ?? null
    if (!meta) {
      try {
        meta = await o.lookup(film)
        await o.cache.set(o.cacheKey(film), meta)
        consecutiveFailures = 0
      } catch (e) {
        if (o.isFatal(e)) throw e
        if (o.countsAsOutage(e) && ++consecutiveFailures >= OUTAGE_THRESHOLD) throw e
        meta = null // unreachable: not cached, so the next run retries it
      }
    }
    out.set(film.key, meta)
    done++
    o.onProgress?.(done, o.films.length, film)
  })
  return out
}
