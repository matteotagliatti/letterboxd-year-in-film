import type { FetchFn } from './types'

const REQUEST_TIMEOUT_MS = 10_000
const ATTEMPTS = 5

export const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

export const browserFetch: FetchFn = (url, init) => fetch(url, init)

/**
 * GET with a timeout and exponential backoff on network errors, 429s and 5xx. Returns null
 * for other non-OK responses; throws Error(unavailableCode) once the retries are used up.
 */
export async function getJson(fetchFn: FetchFn, url: string, unavailableCode: string, unauthorizedCode?: string): Promise<any> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    let res
    try {
      res = await fetchFn(url, { signal: controller.signal })
    } catch {
      await sleep(500 * 2 ** attempt)
      continue
    } finally {
      clearTimeout(timer)
    }
    if (unauthorizedCode && res.status === 401) throw new Error(unauthorizedCode)
    if (res.status === 429 || res.status >= 500) {
      await sleep(500 * 2 ** attempt)
      continue
    }
    if (!res.ok) return null
    return res.json()
  }
  throw new Error(unavailableCode)
}
