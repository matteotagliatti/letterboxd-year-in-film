import { toCode } from './country-codes'
import { enrichFilms } from './enrich'
import { browserFetch, getJson } from './http'
import type { FetchFn, FilmMeta, FilmRef, MetaCache, MetaClient, MetaMap, OnProgress } from './types'

const API = 'https://v3-cinemeta.strem.io'
export const CINEMETA_UNAVAILABLE = 'CINEMETA_UNAVAILABLE'

interface SearchHit { id: string; imdb_id?: string; name: string; releaseInfo?: string | null }

interface Details {
  name: string
  year?: number | string
  released?: string
  runtime?: string
  genres?: string[]
  country?: string
  language?: string | null
  director?: string[]
  writer?: string[]
  cast?: string[]
  imdbRating?: string
  poster?: string | null
  popularity?: number | string
}

const NUMERAL_WORDS: Record<string, string> = {
  1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight',
  9: 'nine', 10: 'ten', 11: 'eleven', 12: 'twelve', 13: 'thirteen', 14: 'fourteen',
  15: 'fifteen', 16: 'sixteen', 17: 'seventeen', 18: 'eighteen', 19: 'nineteen', 20: 'twenty',
}

/**
 * Lowercases, strips diacritics, maps '&' to 'and', collapses non-alphanumerics, and spells
 * out standalone numerals 1-20 (never digits inside a longer token: 'f1', '1917', '21').
 */
export function normTitle(s: string | null | undefined): string {
  let t = (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  t = t.replace(/&/g, ' and ')
  t = t.replace(/[^a-z0-9]+/g, ' ').trim()
  if (!t) return t
  return t.split(' ').map(tok => NUMERAL_WORDS[tok] || tok).join(' ')
}

/** The normalised part of a title before its first ':'. */
function baseTitle(s: string | null | undefined): string {
  const raw = s || ''
  const idx = raw.indexOf(':')
  return normTitle(idx === -1 ? raw : raw.slice(0, idx))
}

function parseYear(releaseInfo: string | null | undefined): number | null {
  const m = /(\d{4})/.exec(String(releaseInfo || ''))
  return m ? parseInt(m[1], 10) : null
}

/**
 * Tier 1: exact normalised-title matches, preferring one within a year of the film. Being the
 * nearest year alone is never enough - a wrong match silently poisons the stats.
 *
 * Tier 2 (movies only, via allowSubtitleFallback): tolerate a subtitle on either side ('F1' vs
 * 'F1: The Movie') but only when the year matches EXACTLY. Not used for series, whose
 * multi-year releaseInfo would let a TV episode match its parent show.
 */
function pickBest(results: SearchHit[], name: string, year: number | null, allowSubtitleFallback: boolean): SearchHit | null {
  const nt = normTitle(name)
  const exact = results.filter(r => normTitle(r.name) === nt)
  if (exact.length) {
    if (year != null) {
      const nearYear = exact.find(r => {
        const y = parseYear(r.releaseInfo)
        return y != null && Math.abs(y - year) <= 1
      })
      if (nearYear) return nearYear
    }
    return exact[0] // year metadata legitimately differs between sources
  }
  if (allowSubtitleFallback && year != null) {
    const baseName = baseTitle(name)
    return results.find(r =>
      parseYear(r.releaseInfo) === year && (normTitle(r.name) === baseName || baseTitle(r.name) === nt),
    ) ?? null
  }
  return null
}

function mapMeta(d: Details, imdbId: string, type: 'movie' | 'series'): FilmMeta {
  return {
    id: imdbId,
    title: d.name,
    runtime: parseInt(d.runtime ?? '', 10) || 0,
    genres: d.genres || [],
    countries: (d.country || '').split(',').map(s => s.trim()).filter(Boolean).flatMap(name => {
      const code = toCode(name)
      return code ? [{ code, name }] : []
    }),
    languages: d.language ? [d.language] : [],
    releaseDate: d.released ? d.released.slice(0, 10) : d.year ? `${d.year}-01-01` : null,
    posterUrl: d.poster || null,
    popularity: Number(d.popularity) || 0,
    voteAverage: parseFloat(d.imdbRating ?? '') || 0,
    voteCount: null,
    cast: (d.cast || []).slice(0, 15).map(name => ({ name, profileUrl: null })),
    crew: [
      ...(d.director || []).map(name => ({ name, job: 'Director' })),
      ...(d.writer || []).map(name => ({ name, job: 'Writer' })),
    ],
    mediaType: type === 'series' ? 'tv' : 'movie',
  }
}

export interface CinemetaOptions { cache: MetaCache; fetchFn?: FetchFn; concurrency?: number }

export class CinemetaClient implements MetaClient {
  private cache: MetaCache
  private fetchFn: FetchFn
  private concurrency: number

  constructor({ cache, fetchFn = browserFetch, concurrency = 12 }: CinemetaOptions) {
    this.cache = cache
    this.fetchFn = fetchFn
    this.concurrency = concurrency
  }

  private get(url: string) {
    return getJson(this.fetchFn, url, CINEMETA_UNAVAILABLE)
  }

  private async search(type: 'movie' | 'series', name: string): Promise<SearchHit[]> {
    const json = await this.get(`${API}/catalog/${type}/top/search=${encodeURIComponent(name)}.json`)
    return json?.metas || []
  }

  async lookup(film: FilmRef): Promise<FilmMeta | null> {
    let type: 'movie' | 'series' = 'movie'
    let hit = pickBest(await this.search('movie', film.name), film.name, film.year, true)
    if (!hit) {
      type = 'series'
      hit = pickBest(await this.search('series', film.name), film.name, film.year, false)
    }
    if (!hit) return null
    const imdbId = hit.imdb_id || hit.id
    const json = await this.get(`${API}/meta/${type}/${imdbId}.json`)
    return json?.meta ? mapMeta(json.meta, imdbId, type) : null
  }

  enrich(films: FilmRef[], onProgress?: OnProgress | null): Promise<MetaMap> {
    return enrichFilms({
      films, onProgress,
      cache: this.cache,
      concurrency: this.concurrency,
      cacheKey: film => `cine|${film.key}`,
      lookup: film => this.lookup(film),
      isFatal: () => false,
      countsAsOutage: e => e instanceof Error && e.message === CINEMETA_UNAVAILABLE,
    })
  }
}
