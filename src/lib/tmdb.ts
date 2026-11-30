import { enrichFilms } from './enrich'
import { browserFetch, getJson } from './http'
import type { FetchFn, FilmMeta, FilmRef, MetaCache, MetaClient, MetaMap, OnProgress } from './types'

const API = 'https://api.themoviedb.org/3'
const IMG = 'https://image.tmdb.org/t/p/'
const KEEP_JOBS = new Set(['Director', 'Screenplay', 'Writer', 'Producer', 'Original Music Composer', 'Director of Photography', 'Editor', 'Casting'])

export const TMDB_UNAUTHORIZED = 'TMDB_UNAUTHORIZED'
export const TMDB_UNAVAILABLE = 'TMDB_UNAVAILABLE'

interface SearchHit { id: number; title?: string; original_title?: string; name?: string; original_name?: string }

interface Details {
  id: number
  title?: string
  name?: string
  runtime?: number | null
  episode_run_time?: number[]
  release_date?: string
  first_air_date?: string
  genres?: { name: string }[]
  production_countries?: { iso_3166_1: string; name: string }[]
  spoken_languages?: { english_name?: string; name?: string }[]
  poster_path?: string | null
  popularity?: number
  vote_average?: number
  vote_count?: number
  credits?: {
    cast?: { name: string; profile_path?: string | null }[]
    crew?: { name: string; job: string }[]
  }
}

function normTitle(s: string | undefined): string {
  return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
}

function mapMeta(d: Details, mediaType: 'movie' | 'tv'): FilmMeta {
  const movie = mediaType === 'movie'
  return {
    id: d.id,
    title: (movie ? d.title : d.name) ?? '',
    runtime: (movie ? d.runtime : d.episode_run_time?.[0]) || 0,
    releaseDate: (movie ? d.release_date : d.first_air_date) || null,
    mediaType,
    genres: (d.genres || []).map(g => g.name),
    countries: (d.production_countries || []).map(c => ({ code: c.iso_3166_1, name: c.name })),
    languages: (d.spoken_languages || []).map(l => l.english_name || l.name || '').filter(Boolean),
    posterUrl: d.poster_path ? `${IMG}w342${d.poster_path}` : null,
    popularity: d.popularity || 0,
    voteAverage: d.vote_average || 0,
    voteCount: d.vote_count || 0,
    cast: (d.credits?.cast || []).slice(0, 15).map(p => ({ name: p.name, profileUrl: p.profile_path ? `${IMG}w185${p.profile_path}` : null })),
    crew: (d.credits?.crew || []).filter(p => KEEP_JOBS.has(p.job)).map(p => ({ name: p.name, job: p.job })),
  }
}

export interface TmdbOptions { apiKey: string; cache: MetaCache; fetchFn?: FetchFn; concurrency?: number }

export class TmdbClient implements MetaClient {
  private apiKey: string
  private cache: MetaCache
  private fetchFn: FetchFn
  private concurrency: number

  constructor({ apiKey, cache, fetchFn = browserFetch, concurrency = 12 }: TmdbOptions) {
    this.apiKey = apiKey
    this.cache = cache
    this.fetchFn = fetchFn
    this.concurrency = concurrency
  }

  private get(path: string, params: Record<string, string>) {
    const qs = new URLSearchParams({ api_key: this.apiKey, ...params })
    return getJson(this.fetchFn, `${API}${path}?${qs}`, TMDB_UNAVAILABLE, TMDB_UNAUTHORIZED)
  }

  private async search(type: 'movie' | 'tv', name: string, year: number | null): Promise<SearchHit | null> {
    const params: Record<string, string> = { query: name }
    if (year) params[type === 'movie' ? 'primary_release_year' : 'first_air_date_year'] = String(year)
    const json = await this.get(`/search/${type}`, params)
    const results: SearchHit[] = json?.results || []
    const nt = normTitle(name)
    const titles = (r: SearchHit) => (type === 'movie' ? [r.title, r.original_title] : [r.name, r.original_name])
    return results.find(r => titles(r).some(t => normTitle(t) === nt)) ?? results[0] ?? null
  }

  async lookup(film: FilmRef): Promise<FilmMeta | null> {
    for (const type of ['movie', 'tv'] as const) {
      let hit = await this.search(type, film.name, film.year)
      if (!hit && film.year) hit = await this.search(type, film.name, null)
      if (!hit) continue
      const details: Details | null = await this.get(`/${type}/${hit.id}`, { append_to_response: 'credits' })
      return details ? mapMeta(details, type) : null
    }
    return null
  }

  enrich(films: FilmRef[], onProgress?: OnProgress | null): Promise<MetaMap> {
    return enrichFilms({
      films, onProgress,
      cache: this.cache,
      concurrency: this.concurrency,
      cacheKey: film => film.key,
      lookup: film => this.lookup(film),
      isFatal: e => e instanceof Error && e.message === TMDB_UNAUTHORIZED,
      countsAsOutage: () => true,
    })
  }
}
