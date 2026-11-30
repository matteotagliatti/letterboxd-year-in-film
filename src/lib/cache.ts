import type { FilmMeta, MetaCache } from './types'

const STORE = 'tmdb'

const request = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    const req = indexedDB.open('lbx-stats', 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    dbPromise = request(req).catch(e => {
      dbPromise = null
      throw e
    })
  }
  return dbPromise
}

const store = async (mode: IDBTransactionMode) => (await openDb()).transaction(STORE, mode).objectStore(STORE)

/** Film metadata cache in IndexedDB. A stored null is a cached "no match". */
export const filmCache: MetaCache & { clear(): Promise<void> } = {
  async get(key) {
    return request<FilmMeta | null | undefined>((await store('readonly')).get(key))
  },
  async set(key, value) {
    await request((await store('readwrite')).put(value, key))
  },
  async clear() {
    await request((await store('readwrite')).clear())
  },
}
