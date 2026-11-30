import { useQuery } from '@tanstack/react-query'
import { fmtDateYear } from '../lib/format'
import { worldMapQuery } from '../lib/queries'
import type { Stats } from '../lib/stats'
import { Section } from './ui'

const plural = (n: number) => `${n} film${n === 1 ? '' : 's'}`

export function WeekChart({ weeks }: { weeks: number[] }) {
  const w = 720
  const h = 90
  const bw = w / weeks.length
  const max = Math.max(1, ...weeks)
  return (
    <>
      <svg className="inline w-full align-baseline" viewBox={`0 0 ${w} ${h + 16}`}>
        {weeks.map((v, i) => {
          const bh = (v / max) * h
          return (
            <rect key={i} className="fill-green" x={i * bw + 1} y={h - bh} width={Math.max(1, bw - 3)} height={bh}>
              <title>{`Week ${i + 1}: ${plural(v)}`}</title>
            </rect>
          )
        })}
        <line className="stroke-line" x1={0} x2={w} y1={h} y2={h} />
      </svg>
      <div className="flex justify-between text-muted"><span>Jan</span><span>Dec</span></div>
    </>
  )
}

export function WeekdayChart({ counts }: { counts: number[] }) {
  const max = Math.max(1, ...counts)
  return (
    <div className="mt-3 flex h-20 items-end justify-center gap-1">
      {counts.map((v, i) => (
        <div key={i} className="w-5 text-center text-xs text-muted">
          <div
            className={`mb-0.5 rounded-xs ${v === max ? 'bg-blue' : 'bg-card'}`} title={plural(v)}
            style={{ height: Math.max(2, (v / max) * 50) }}
          />
          {'MTWTFSS'[i]}
        </div>
      ))}
    </div>
  )
}

export function RatingsHistogram({ buckets }: { buckets: number[] }) {
  const max = Math.max(1, ...buckets)
  return (
    <>
      <div className="mt-2 flex h-14 items-end justify-center gap-0.5">
        {buckets.map((v, i) => (
          <div key={i} className={`w-3.5 rounded-xs ${v ? 'bg-green' : 'bg-card'}`} title={`${(i + 1) / 2}★: ${v}`} style={{ height: Math.max(2, (v / max) * 56) }} />
        ))}
      </div>
      <div className="text-muted">½★ → ★★★★★</div>
    </>
  )
}

export function CalendarGrid({ calendar }: { calendar: NonNullable<Stats['calendar']> }) {
  return (
    <div className="grid auto-cols-max grid-rows-7 gap-0.5 overflow-x-auto pb-2">
      {calendar.days.map(d => (
        <div
          key={d.date} className="size-3 rounded-xs bg-card" title={`${fmtDateYear(d.date)} - ${plural(d.count)}`}
          style={{
            gridColumn: d.week + 1,
            gridRow: d.dow + 1,
            background: d.count ? `rgba(0,224,84,${0.25 + (0.75 * d.count) / calendar.maxCount})` : undefined,
          }}
        />
      ))}
    </div>
  )
}

export function WorldMap({ counts }: { counts: Map<string, number> }) {
  const { data: countries, isError } = useQuery(worldMapQuery)
  if (isError) return null
  const max = Math.max(1, ...counts.values())
  return (
    <Section id="s-map" title="World map">
      <svg className="inline h-auto w-full fill-card stroke-canvas align-baseline" strokeWidth={0.5} viewBox="0 0 1010 666" role="img" aria-label="Map of the countries your films came from">
        {countries?.map(c => {
          const count = counts.get(c.id.toUpperCase()) || 0
          return (
            <path key={c.id} d={c.d} style={count ? { fill: `rgba(0,224,84,${0.35 + (0.65 * count) / max})` } : undefined}>
              {count > 0 && <title>{`${c.name}: ${plural(count)}`}</title>}
            </path>
          )
        })}
      </svg>
    </Section>
  )
}
