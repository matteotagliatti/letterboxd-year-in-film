import Papa from 'papaparse'
import type { Entry, ExportData, Film, FilmIndex } from './types'

type Row = Record<string, string | undefined>

export function parseCsv(text: string | undefined): Row[] {
  if (!text) return []
  return Papa.parse<Row>(text.replace(/^﻿/, '').trim(), { header: true, skipEmptyLines: true }).data
}

function toEntry(row: Row): Entry {
  return {
    name: row['Name'] || '',
    year: row['Year'] ? parseInt(row['Year'], 10) : null,
    uri: row['Letterboxd URI'] || null,
    rating: row['Rating'] ? parseFloat(row['Rating']) : null,
    rewatch: row['Rewatch'] === 'Yes',
    tags: row['Tags'] ? row['Tags'].split(',').map(t => t.trim()).filter(Boolean) : [],
    date: row['Date'] || null,
    watchedDate: row['Watched Date'] || null,
    review: row['Review'] || undefined,
  }
}

export function parseExport(files: Record<string, string>): ExportData {
  const entries = (name: string) => parseCsv(files[name]).map(toEntry)
  const profileRow = parseCsv(files['profile.csv'])[0] || {}
  return {
    profile: {
      username: profileRow['Username'] || '',
      displayName: profileRow['Given Name'] || profileRow['Username'] || '',
      joined: profileRow['Date Joined'] || null,
    },
    diary: entries('diary.csv'),
    watched: entries('watched.csv'),
    ratings: entries('ratings.csv'),
    reviews: entries('reviews.csv'),
    watchlist: entries('watchlist.csv'),
    likedFilms: entries('likes/films.csv'),
    lists: Object.keys(files)
      .filter(p => /^lists\/.+\.csv$/.test(p))
      .map(p => ({ name: p.slice('lists/'.length, -'.csv'.length), count: parseCsv(files[p]).length }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  }
}

const ROOT_CSV_RE = /^(diary|watched|ratings|reviews|watchlist|profile|comments)\.csv$/
const LIKES_FILMS_RE = /^likes\/films\.csv$/
const LISTS_RE = /^lists\/([^/]+)\.csv$/

/**
 * Picks the canonical CSVs out of an export's file list, as { canonicalKey: originalPath }.
 * Matches are anchored to the whole path (minus one optional shared top-level folder), so
 * likes/reviews.csv or deleted/diary.csv can never stand in for a root file.
 */
export function selectExportFiles(paths: string[]): Record<string, string> {
  let prefix = ''
  if (paths.length && paths.every(p => p.includes('/'))) {
    const firstSegments = new Set(paths.map(p => p.slice(0, p.indexOf('/'))))
    if (firstSegments.size === 1) prefix = `${[...firstSegments][0]}/`
  }

  const result: Record<string, string> = {}
  for (const original of paths) {
    const p = prefix && original.startsWith(prefix) ? original.slice(prefix.length) : original
    let key: string | null = null
    if (ROOT_CSV_RE.test(p)) key = p
    else if (LIKES_FILMS_RE.test(p)) key = 'likes/films.csv'
    else {
      const m = p.match(LISTS_RE)
      if (m) key = `lists/${m[1]}.csv`
    }
    if (key && !(key in result)) result[key] = original
  }
  return result
}

export function filmKey(name: string | null, year: number | null): string {
  return `${(name || '').toLowerCase()}|${year || ''}`
}

/**
 * Diary-shaped entries built from watched.csv, for exports with no diary at all. Never merge
 * these into a partial diary: that would double-count or misdate real entries.
 */
export function synthesizeDiary(data: Pick<ExportData, 'watched' | 'ratings'>): Entry[] {
  const ratingByKey = new Map<string, number>()
  for (const r of data.ratings) {
    if (r.rating != null) ratingByKey.set(filmKey(r.name, r.year), r.rating)
  }
  return data.watched
    .filter(w => w.date)
    .map(w => ({
      name: w.name,
      year: w.year,
      uri: w.uri,
      rating: ratingByKey.get(filmKey(w.name, w.year)) ?? null,
      rewatch: false,
      tags: [],
      date: w.date,
      watchedDate: w.date,
    }))
}

export function buildFilmIndex(data: ExportData): FilmIndex {
  const index: FilmIndex = new Map()
  const ensure = (e: Entry): Film => {
    const key = filmKey(e.name, e.year)
    let f = index.get(key)
    if (!f) {
      f = {
        key, name: e.name, year: e.year, uri: e.uri, rating: null,
        watchedDates: [], rewatchCount: 0, reviewed: false, liked: false,
        inWatchlist: false, watched: false,
      }
      index.set(key, f)
    }
    if (!f.uri && e.uri) f.uri = e.uri
    return f
  }
  for (const e of data.watched) ensure(e).watched = true
  for (const e of data.diary) {
    const f = ensure(e)
    f.watched = true
    if (e.watchedDate) f.watchedDates.push(e.watchedDate)
    if (e.rewatch) f.rewatchCount++
    if (e.rating != null) f.rating = e.rating
  }
  for (const e of data.ratings) {
    const f = ensure(e)
    f.watched = true
    if (f.rating == null) f.rating = e.rating
  }
  for (const e of data.reviews) {
    const f = ensure(e)
    f.watched = true
    f.reviewed = true
  }
  for (const e of data.likedFilms) ensure(e).liked = true
  for (const e of data.watchlist) ensure(e).inWatchlist = true
  for (const f of index.values()) f.watchedDates.sort()
  return index
}
