/**
 * Time left, from a rolling window of recent completions, so it tracks real throughput
 * rather than a stale overall average.
 */
export function makeEta(total: number, now: () => number = Date.now) {
  const stamps: number[] = []
  return (done: number): string => {
    stamps.push(now())
    if (stamps.length > 40) stamps.shift()
    if (stamps.length < 8) return ''
    const span = (stamps[stamps.length - 1] - stamps[0]) / 1000
    if (span <= 0) return ''
    const secs = Math.max(0, total - done) / ((stamps.length - 1) / span)
    if (!Number.isFinite(secs) || secs <= 0) return ''
    if (secs < 45) return 'less than a minute left'
    const mins = Math.round(secs / 60)
    return mins <= 1 ? 'about a minute left' : `about ${mins} min left`
  }
}
