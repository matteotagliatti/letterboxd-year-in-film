import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Film, MetaMap } from '../lib/types'
import { Poster } from './ui'

const MIN_COLUMN = 72
const GAP = 8

/** Every poster logged. Windowed by row: all-time views run to thousands of films. */
export function FilmGrid({ films, metaMap }: { films: Film[]; metaMap: MetaMap }) {
  const ref = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState({ width: 0, top: 0 })

  // The body is observed too, because content above the grid can change height and move it.
  useLayoutEffect(() => {
    const el = ref.current!
    const measure = () => {
      const rect = el.getBoundingClientRect()
      const next = { width: Math.floor(rect.width), top: Math.round(rect.top + window.scrollY) }
      setLayout(prev => (prev.width === next.width && prev.top === next.top ? prev : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(document.body)
    return () => observer.disconnect()
  }, [])

  const columns = Math.max(1, Math.floor((layout.width + GAP) / (MIN_COLUMN + GAP)))
  const columnWidth = (layout.width - GAP * (columns - 1)) / columns
  const rowHeight = Math.max(1, columnWidth * 1.5)

  const virtualizer = useWindowVirtualizer({
    count: layout.width ? Math.ceil(films.length / columns) : 0,
    estimateSize: () => rowHeight,
    gap: GAP,
    overscan: 4,
    scrollMargin: layout.top,
  })
  useEffect(() => virtualizer.measure(), [virtualizer, rowHeight])

  return (
    <div ref={ref} className="relative" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map(row => (
        <div
          key={row.key} className="absolute inset-x-0 top-0 grid gap-2"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, transform: `translateY(${row.start - layout.top}px)` }}
        >
          {films.slice(row.index * columns, (row.index + 1) * columns).map(f => (
            <Poster key={f.key} film={f} meta={metaMap.get(f.key)} size="fill" />
          ))}
        </div>
      ))}
    </div>
  )
}
