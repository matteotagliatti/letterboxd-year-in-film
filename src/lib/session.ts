import { Store } from '@tanstack/react-store'
import { buildFilmIndex, parseExport, synthesizeDiary } from './parse'
import { availableYears, splitFilmsByPriority } from './stats'
import type { ExportData, Film, FilmIndex, YearSelection } from './types'

/** One loaded export. Lives in memory only: a reload starts again from the export folder. */
export interface Session {
  id: number
  data: ExportData
  filmIndex: FilmIndex
  apiKey: string
  years: number[]
  defaultYear: YearSelection
  /** The default year's films, looked up before the stats page is shown. */
  priority: Film[]
  /** Everything else, looked up in the background. */
  rest: Film[]
}

export const sessionStore = new Store<Session | null>(null)

let nextId = 1

export function createSession(files: Record<string, string>, apiKey: string): Session {
  const data = parseExport(files)
  if (data.diary.length === 0 && data.watched.length > 0) {
    data.diary = synthesizeDiary(data)
    data.diarySynthesized = true
  }
  const filmIndex = buildFilmIndex(data)
  const years = availableYears(data)
  const defaultYear = years[0] ?? 'all'
  return { id: nextId++, data, filmIndex, apiKey, years, defaultYear, ...splitFilmsByPriority(data, filmIndex, defaultYear) }
}
