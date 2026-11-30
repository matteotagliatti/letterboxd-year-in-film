import { expect, test } from 'vitest'
import { buildFilmIndex, parseExport } from '../src/lib/parse'
import { createSession } from '../src/lib/session'
import { computeStats, watchlistAging } from '../src/lib/stats'
import { FILES } from './fixtures'

test('films still loading are not reported as unmatched', () => {
  const data = parseExport(FILES)
  expect(computeStats(data, buildFilmIndex(data), new Map(), 2024).unmatched).toEqual([])
})

test('watchlistAging skips undated rows and copes with no reference date', () => {
  const data = parseExport({ ...FILES, 'watchlist.csv': 'Date,Name,Year,Letterboxd URI\n,Undated,2020,\n2024-02-01,Dune,2021,\n' })
  expect(watchlistAging(data, '2024-03-01').total).toBe(1)
  expect(watchlistAging(data, null).total).toBe(0)
})

test('an export with no dated films falls back to the all-time view', () => {
  expect(createSession({ 'watched.csv': 'Date,Name,Year,Letterboxd URI\n' }, '').defaultYear).toBe('all')
})
