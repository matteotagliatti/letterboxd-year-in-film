export type YearSelection = number | 'all'
export type RankMode = 'mostWatched' | 'highestRated'

export interface Entry {
  name: string
  year: number | null
  uri: string | null
  rating: number | null
  rewatch: boolean
  tags: string[]
  date: string | null
  watchedDate: string | null
  review?: string
}

export interface ExportData {
  profile: { username: string; displayName: string; joined: string | null }
  diary: Entry[]
  watched: Entry[]
  ratings: Entry[]
  reviews: Entry[]
  watchlist: Entry[]
  likedFilms: Entry[]
  lists: { name: string; count: number }[]
  /** True when the diary was rebuilt from watched.csv. */
  diarySynthesized?: boolean
}

export interface Film {
  key: string
  name: string
  year: number | null
  uri: string | null
  rating: number | null
  watchedDates: string[]
  rewatchCount: number
  reviewed: boolean
  liked: boolean
  inWatchlist: boolean
  watched: boolean
}

export type FilmIndex = Map<string, Film>

export interface FilmMeta {
  id: string | number
  title: string
  runtime: number
  genres: string[]
  countries: { code: string; name: string }[]
  languages: string[]
  releaseDate: string | null
  posterUrl: string | null
  popularity: number
  voteAverage: number
  /** Null under Cinemeta, which does not supply vote counts. */
  voteCount: number | null
  cast: { name: string; profileUrl: string | null }[]
  crew: { name: string; job: string }[]
  mediaType: 'movie' | 'tv'
}

/** null = looked up, no match. Missing = not looked up yet. */
export type MetaMap = Map<string, FilmMeta | null>

export type FilmRef = Pick<Film, 'key' | 'name' | 'year'>

/** get → meta, null (cached no-match) or undefined (never fetched). */
export interface MetaCache {
  get(key: string): Promise<FilmMeta | null | undefined>
  set(key: string, value: FilmMeta | null): Promise<void>
}

export type OnProgress = (done: number, total: number, film: FilmRef) => void

export interface MetaClient {
  enrich(films: FilmRef[], onProgress?: OnProgress | null): Promise<MetaMap>
}

export type FetchFn = (
  url: string,
  init?: { signal?: AbortSignal },
) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>
