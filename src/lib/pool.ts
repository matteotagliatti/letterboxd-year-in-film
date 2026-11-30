/**
 * Runs at most `concurrency` workers at once; results keep input order. If a worker throws,
 * the whole map rejects and no new work starts (in-flight work is left to finish).
 */
export async function poolMap<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  const limit = Math.max(1, Math.min(concurrency, items.length))
  let next = 0
  let failed = false
  const run = async () => {
    while (!failed && next < items.length) {
      const i = next++
      try {
        results[i] = await worker(items[i], i)
      } catch (e) {
        failed = true
        throw e
      }
    }
  }
  await Promise.all(Array.from({ length: limit }, run))
  return results
}
