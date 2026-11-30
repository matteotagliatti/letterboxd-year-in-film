import { round1 } from './format'
import { filmKey } from './parse'
import type { Entry, ExportData, Film, FilmIndex, FilmMeta, MetaMap, RankMode, YearSelection } from './types'

export const yearOf = (d: string | null) => (d ? parseInt(d.slice(0, 4), 10) : null)

const DAY_MS = 86_400_000
const dayMs = (ds: string) => Date.UTC(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10))
const mean1 = (ns: number[]) => (ns.length ? round1(ns.reduce((a, b) => a + b, 0) / ns.length) : null)
const bump = <K>(m: Map<K, number>, k: K) => m.set(k, (m.get(k) || 0) + 1)

/** An entry that is known to carry a watched date. */
export type DatedEntry = Entry & { watchedDate: string }
const isDated = (e: Entry): e is DatedEntry => !!e.watchedDate

// ---- export-only stats ----

export function availableYears(data: ExportData): number[] {
  const ys = new Set(data.diary.map(e => yearOf(e.watchedDate)).filter((y): y is number => !!y))
  return [...ys].sort((a, b) => b - a)
}

export function entriesForYear(data: ExportData, year: YearSelection): DatedEntry[] {
  return data.diary
    .filter(isDated)
    .filter(e => year === 'all' || yearOf(e.watchedDate) === year)
    .sort((a, b) => a.watchedDate.localeCompare(b.watchedDate))
}

export function headerTotals(data: ExportData, entries: Entry[], year: YearSelection) {
  const inYear = (d: string | null) => (year === 'all' ? !!d : yearOf(d) === year)
  return {
    diaryEntries: entries.length,
    reviews: data.reviews.filter(r => inYear(r.watchedDate)).length,
    likes: data.likedFilms.filter(l => inYear(l.date)).length,
    lists: year === 'all' ? data.lists.length : 0,
  }
}

function dayOfYear(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00Z`)
  return Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / DAY_MS)
}

export function byWeek(entries: DatedEntry[]): number[] {
  const weeks = new Array<number>(52).fill(0)
  for (const e of entries) weeks[Math.min(51, Math.floor(dayOfYear(e.watchedDate) / 7))]++
  return weeks
}

/** Monday first. */
export function weekdayCounts(entries: DatedEntry[]): number[] {
  const days = new Array<number>(7).fill(0)
  for (const e of entries) days[(new Date(`${e.watchedDate}T00:00:00Z`).getUTCDay() + 6) % 7]++
  return days
}

export function averages(entries: DatedEntry[], year: YearSelection) {
  let months = 12
  if (year === 'all' && entries.length) {
    const first = entries[0].watchedDate
    const last = entries[entries.length - 1].watchedDate
    months = Math.max(1, (yearOf(last)! - yearOf(first)!) * 12 + (+last.slice(5, 7) - +first.slice(5, 7)) + 1)
  }
  return { count: entries.length, perMonth: round1(entries.length / months), perWeek: round1(entries.length / (months * 4.345)) }
}

export function milestones(entries: DatedEntry[]) {
  return { first: entries[0] ?? null, last: entries[entries.length - 1] ?? null }
}

export function ratingsHistogram(entries: Entry[]) {
  const buckets = new Array<number>(10).fill(0)
  let total = 0
  for (const e of entries) {
    if (e.rating == null) continue
    const i = Math.round(e.rating * 2) - 1 // 0.5→0 … 5→9
    if (i >= 0 && i < 10) {
      buckets[i]++
      total++
    }
  }
  return { buckets, total }
}

export function breakdown(data: ExportData, entries: DatedEntry[], year: YearSelection) {
  const reviewKey = (e: Entry) => `${e.name.toLowerCase()}|${e.watchedDate}`
  const reviewKeys = new Set(data.reviews.map(reviewKey))
  const n = entries.length
  const premieres = entries.filter(e => e.year === yearOf(e.watchedDate)).length
  const re = entries.filter(e => e.rewatch).length
  const reviewed = entries.filter(e => reviewKeys.has(reviewKey(e))).length
  return {
    premieres: year === 'all' ? null : { yes: premieres, no: n - premieres },
    rewatches: { first: n - re, re },
    reviewed: { yes: reviewed, no: n - reviewed },
  }
}

export function decades(entries: Entry[]) {
  const m = new Map<string, number>()
  for (const e of entries) if (e.year) bump(m, `${Math.floor(e.year / 10) * 10}s`)
  return [...m].map(([decade, count]) => ({ decade, count })).sort((a, b) => a.decade.localeCompare(b.decade))
}

export function watchlistAdded(data: ExportData, year: YearSelection): number {
  return data.watchlist.filter(w => year === 'all' || yearOf(w.date) === year).length
}

export function calendar(entries: DatedEntry[], year: YearSelection) {
  if (year === 'all') return null
  const counts = new Map<string, number>()
  for (const e of entries) bump(counts, e.watchedDate)
  const yearStart = Date.UTC(year, 0, 1)
  const offset = (new Date(yearStart).getUTCDay() + 6) % 7
  const numDays = Math.round((Date.UTC(year + 1, 0, 1) - yearStart) / DAY_MS)
  const days = Array.from({ length: numDays }, (_, i) => {
    const date = new Date(yearStart + i * DAY_MS).toISOString().slice(0, 10)
    return { date, count: counts.get(date) || 0, dow: (i + offset) % 7, week: Math.floor((i + offset) / 7) }
  })
  return {
    days,
    maxCount: Math.max(0, ...days.map(d => d.count)),
    activeDays: days.filter(d => d.count > 0).length,
    total: days.reduce((a, d) => a + d.count, 0),
  }
}

interface Span { days: number; start: string; end: string }

export function streaks(entries: DatedEntry[]) {
  const counts = new Map<string, number>()
  for (const e of entries) bump(counts, e.watchedDate)
  const dates = [...counts.keys()].sort()
  if (!dates.length) return { longest: null, biggestDay: null, longestGap: null, activeDays: 0 }

  const dayNum = (ds: string) => Math.round(dayMs(ds) / DAY_MS)
  let longest: Span = { days: 1, start: dates[0], end: dates[0] }
  let current: Span = { ...longest }
  let longestGap: Span | null = null
  let biggestDay = { date: dates[0], count: counts.get(dates[0])! }

  for (let i = 1; i < dates.length; i++) {
    const [prev, date] = [dates[i - 1], dates[i]]
    const gap = dayNum(date) - dayNum(prev) - 1
    current = gap === 0 ? { days: current.days + 1, start: current.start, end: date } : { days: 1, start: date, end: date }
    if (current.days > longest.days) longest = current
    if (gap >= 1 && (!longestGap || gap > longestGap.days)) longestGap = { days: gap, start: prev, end: date }
    if (counts.get(date)! > biggestDay.count) biggestDay = { date, count: counts.get(date)! }
  }
  return { longest, biggestDay, longestGap, activeDays: dates.length }
}

export function watchlistAging(data: ExportData, today: string | null) {
  // Undated rows cannot be aged, and without any reference date neither can the rest.
  const list = today ? data.watchlist.filter((w): w is Entry & { date: string } => !!w.date) : []
  if (!today || !list.length) return { total: 0, medianDaysWaiting: null, addedByYear: [], oldest: [] }
  const todayMs = dayMs(today)
  const rows = list.map(w => ({
    name: w.name, year: w.year, uri: w.uri, added: w.date,
    daysWaiting: Math.max(0, Math.round((todayMs - dayMs(w.date)) / DAY_MS)),
  }))
  const sorted = rows.map(r => r.daysWaiting).sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const byYear = new Map<number, number>()
  for (const w of list) bump(byYear, yearOf(w.date)!)
  return {
    total: rows.length,
    medianDaysWaiting: sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2),
    addedByYear: [...byYear].map(([year, count]) => ({ year, count })).sort((a, b) => a.year - b.year),
    oldest: rows.slice().sort((a, b) => a.added.localeCompare(b.added)).slice(0, 8),
  }
}

export function reviewInsights(data: ExportData, year: YearSelection) {
  const written = data.reviews.flatMap(r => (r.review?.trim() ? [{ ...r, text: r.review.trim() }] : []))
  const byYearMap = new Map<number, number>()
  for (const r of written) if (r.watchedDate) bump(byYearMap, yearOf(r.watchedDate)!)
  const byYear = [...byYearMap].map(([year, count]) => ({ year, count })).sort((a, b) => a.year - b.year)

  const scoped = written
    .filter(r => year === 'all' || yearOf(r.watchedDate) === year)
    .map(r => ({ ...r, words: r.text.split(/\s+/).length }))
  if (!scoped.length) return { count: 0, totalWords: 0, avgWords: 0, longest: null, byYear }

  const totalWords = scoped.reduce((a, r) => a + r.words, 0)
  const top = scoped.reduce((a, b) => (b.words > a.words ? b : a))
  return {
    count: scoped.length,
    totalWords,
    avgWords: round1(totalWords / scoped.length),
    longest: {
      name: top.name, year: top.year, uri: top.uri, words: top.words,
      excerpt: top.text.length > 160 ? `${top.text.slice(0, 160)}…` : top.text,
    },
    byYear,
  }
}

export function mostRewatched(filmIndex: FilmIndex, n = 8) {
  return [...filmIndex.values()]
    .filter(f => f.watchedDates.length >= 2)
    .sort((a, b) => b.watchedDates.length - a.watchedDates.length || a.name.localeCompare(b.name))
    .slice(0, n)
    .map(film => ({ film, count: film.watchedDates.length }))
}

export function tagCounts(entries: Entry[]) {
  const counts = new Map<string, number>()
  for (const e of entries) for (const t of e.tags) bump(counts, t)
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

// ---- metadata-dependent stats ----

export function uniqueFilms(entries: Entry[], filmIndex: FilmIndex): Film[] {
  const keys = new Set(entries.map(e => filmKey(e.name, e.year)))
  return [...keys].flatMap(k => filmIndex.get(k) ?? [])
}

function matchedFilms(entries: Entry[], filmIndex: FilmIndex, metaMap: MetaMap): { film: Film; meta: FilmMeta }[] {
  return uniqueFilms(entries, filmIndex).flatMap(film => {
    const meta = metaMap.get(film.key)
    return meta ? [{ film, meta }] : []
  })
}

/** Counts rewatches. */
export function hoursWatched(entries: Entry[], metaMap: MetaMap): number {
  return round1(entries.reduce((min, e) => min + (metaMap.get(filmKey(e.name, e.year))?.runtime || 0), 0) / 60)
}

export interface RankRow { label: string; code?: string; count: number; avgRating: number | null; films: string[] }
export type Ranked = Record<RankMode, RankRow[]>

function rankBy(
  entries: Entry[], filmIndex: FilmIndex, metaMap: MetaMap,
  extract: (m: FilmMeta) => { label: string; code?: string }[],
): Ranked {
  const rows = new Map<string, { label: string; code?: string; count: number; ratings: number[]; films: string[] }>()
  for (const { film, meta } of matchedFilms(entries, filmIndex, metaMap)) {
    for (const { label, code } of extract(meta)) {
      let r = rows.get(label)
      if (!r) rows.set(label, (r = { label, code, count: 0, ratings: [], films: [] }))
      r.count++
      r.films.push(film.key)
      if (film.rating != null) r.ratings.push(film.rating)
    }
  }
  const mostWatched = [...rows.values()]
    .map(({ ratings, label, code, count, films }) => ({ label, code, count, avgRating: mean1(ratings), films }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  return {
    mostWatched,
    highestRated: mostWatched.filter(r => r.avgRating != null).sort((a, b) => b.avgRating! - a.avgRating! || b.count - a.count),
  }
}

export const genreStats = (e: Entry[], i: FilmIndex, m: MetaMap) => rankBy(e, i, m, x => x.genres.map(label => ({ label })))
export const countryStats = (e: Entry[], i: FilmIndex, m: MetaMap) => rankBy(e, i, m, x => x.countries.map(c => ({ label: c.name, code: c.code })))
export const languageStats = (e: Entry[], i: FilmIndex, m: MetaMap) => rankBy(e, i, m, x => x.languages.map(label => ({ label })))

export interface PersonStat { name: string; profileUrl: string | null; count: number; avgRating: number | null }
export interface CrewStat { name: string; job: string; count: number; avgRating: number | null }

/** Only people seen in at least two different films. */
export function castCrew(entries: Entry[], filmIndex: FilmIndex, metaMap: MetaMap) {
  const tally = <T extends object>(m: Map<string, T & { count: number; ratings: number[] }>, key: string, base: T, rating: number | null) => {
    let row = m.get(key)
    if (!row) m.set(key, (row = { ...base, count: 0, ratings: [] }))
    row.count++
    if (rating != null) row.ratings.push(rating)
  }
  const cast = new Map<string, Omit<PersonStat, 'avgRating'> & { ratings: number[] }>()
  const crew = new Map<string, Omit<CrewStat, 'avgRating'> & { ratings: number[] }>()
  for (const { film, meta } of matchedFilms(entries, filmIndex, metaMap)) {
    for (const p of meta.cast) tally(cast, p.name, { name: p.name, profileUrl: p.profileUrl }, film.rating)
    for (const p of meta.crew) tally(crew, `${p.job}|${p.name}`, { name: p.name, job: p.job }, film.rating)
  }
  const finish = <T extends { count: number; ratings: number[] }>(m: Map<string, T>) =>
    [...m.values()]
      .filter(p => p.count >= 2)
      .sort((a, b) => b.count - a.count)
      .map(({ ratings, ...p }) => ({ ...p, avgRating: mean1(ratings) }))
  const crewByJob: Record<string, CrewStat[]> = {}
  for (const c of finish(crew) as CrewStat[]) (crewByJob[c.job] ??= []).push(c)
  return { cast: (finish(cast) as PersonStat[]).slice(0, 12), crew: crewByJob }
}

export interface Extreme<V> { film: Film; meta: FilmMeta; value: V }
export type PopularityExtreme = Extreme<number> & { basis: 'votes' | 'popularity' }

export function highsLows(entries: Entry[], filmIndex: FilmIndex, metaMap: MetaMap) {
  const films = matchedFilms(entries, filmIndex, metaMap)
  const pick = <V extends number | string>(sel: (m: FilmMeta) => V | null, dir: 1 | -1): Extreme<V> | null => {
    const candidates = films.flatMap(x => {
      const value = sel(x.meta)
      return value ? [{ ...x, value }] : [] // 0 and '' mean "unknown"
    })
    if (!candidates.length) return null
    return candidates.reduce((a, b) => {
      const cmp = a.value < b.value ? -1 : a.value > b.value ? 1 : 0
      return dir * cmp >= 0 ? a : b
    })
  }
  // Cinemeta has no vote counts; record which basis was used so the tile is labelled correctly.
  const pickPopularity = (dir: 1 | -1): PopularityExtreme | null => {
    const p = pick(m => m.voteCount ?? m.popularity, dir)
    return p && { ...p, basis: p.meta.voteCount != null ? 'votes' : 'popularity' }
  }
  return {
    highestAvg: pick(m => m.voteAverage, 1), lowestAvg: pick(m => m.voteAverage, -1),
    mostPopular: pickPopularity(1), mostObscure: pickPopularity(-1),
    newest: pick(m => m.releaseDate, 1), oldest: pick(m => m.releaseDate, -1),
    longest: pick(m => m.runtime, 1), shortest: pick(m => m.runtime, -1),
  }
}

export function worldMap(entries: Entry[], filmIndex: FilmIndex, metaMap: MetaMap): Map<string, number> {
  const m = new Map<string, number>()
  for (const { meta } of matchedFilms(entries, filmIndex, metaMap)) for (const c of meta.countries) bump(m, c.code)
  return m
}

export function watchlistUnseen(filmIndex: FilmIndex, metaMap: MetaMap, n = 8): Film[] {
  return [...filmIndex.values()]
    .filter(f => f.inWatchlist && !f.watched && metaMap.get(f.key))
    .sort((a, b) => metaMap.get(b.key)!.voteAverage - metaMap.get(a.key)!.voteAverage)
    .slice(0, n)
}

export function tasteDivergence(entries: Entry[], filmIndex: FilmIndex, metaMap: MetaMap) {
  const rows = matchedFilms(entries, filmIndex, metaMap).flatMap(({ film, meta }) =>
    film.rating != null && meta.voteAverage > 0 ? [{ film, meta, delta: round1(film.rating * 2 - meta.voteAverage) }] : [],
  )
  return {
    ratedCount: rows.length,
    meanDelta: mean1(rows.map(r => r.delta)),
    meanAbsDelta: mean1(rows.map(r => Math.abs(r.delta))),
    youHigher: rows.slice().sort((a, b) => b.delta - a.delta).slice(0, 6),
    youLower: rows.slice().sort((a, b) => a.delta - b.delta).slice(0, 6),
  }
}

export function yearOverYear(data: ExportData, filmIndex: FilmIndex, metaMap: MetaMap) {
  return availableYears(data).reverse().map(year => {
    const entries = entriesForYear(data, year)
    return {
      year,
      films: entries.length,
      hours: hoursWatched(entries, metaMap),
      avgRating: mean1(entries.flatMap(e => e.rating ?? [])),
      topGenre: genreStats(entries, filmIndex, metaMap).mostWatched[0]?.label ?? null,
      rewatches: entries.filter(e => e.rewatch).length,
    }
  })
}

// ---- assembly ----

/** The default year's films come first so its page can render before the rest are looked up. */
export function splitFilmsByPriority(data: ExportData, filmIndex: FilmIndex, year: YearSelection) {
  const all = [...filmIndex.values()].filter(f => f.watched || f.inWatchlist)
  if (year === 'all') return { priority: all, rest: [] as Film[] }
  const priority = uniqueFilms(entriesForYear(data, year), filmIndex)
  const keys = new Set(priority.map(f => f.key))
  return { priority, rest: all.filter(f => !keys.has(f.key)) }
}

function latestWatchedDate(data: ExportData): string | null {
  return data.diary.reduce<string | null>((latest, e) => (e.watchedDate && (!latest || e.watchedDate > latest) ? e.watchedDate : latest), null)
}

export function computeStats(data: ExportData, filmIndex: FilmIndex, metaMap: MetaMap, year: YearSelection, today?: string) {
  const entries = entriesForYear(data, year)
  const films = uniqueFilms(entries, filmIndex)
  const voteAverage = (f: Film) => metaMap.get(f.key)?.voteAverage || 0
  return {
    year, profile: data.profile,
    diarySynthesized: !!data.diarySynthesized,
    totals: headerTotals(data, entries, year),
    hours: hoursWatched(entries, metaMap),
    highestRated: films.filter(f => f.rating != null)
      .sort((a, b) => b.rating! - a.rating! || voteAverage(b) - voteAverage(a))
      .slice(0, 8),
    week: byWeek(entries), weekdays: weekdayCounts(entries),
    averages: averages(entries, year), milestones: milestones(entries),
    genres: genreStats(entries, filmIndex, metaMap),
    countries: countryStats(entries, filmIndex, metaMap),
    languages: languageStats(entries, filmIndex, metaMap),
    breakdown: breakdown(data, entries, year),
    decades: decades(entries),
    histogram: ratingsHistogram(entries),
    castCrew: castCrew(entries, filmIndex, metaMap),
    highsLows: highsLows(entries, filmIndex, metaMap),
    filmsGrid: films, map: worldMap(entries, filmIndex, metaMap),
    watchlist: { added: watchlistAdded(data, year), unseen: watchlistUnseen(filmIndex, metaMap) },
    // Only films that were looked up and missed - not ones still loading in the background.
    unmatched: films.filter(f => metaMap.get(f.key) === null),
    taste: tasteDivergence(entries, filmIndex, metaMap),
    yearOverYear: yearOverYear(data, filmIndex, metaMap),
    calendar: calendar(entries, year),
    streaks: streaks(entries),
    watchlistAging: watchlistAging(data, today || latestWatchedDate(data)),
    reviews: reviewInsights(data, year),
    mostRewatched: mostRewatched(filmIndex),
    tags: tagCounts(entries),
  }
}

export type Stats = ReturnType<typeof computeStats>
