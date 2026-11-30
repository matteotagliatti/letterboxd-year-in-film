import type { ComponentProps, ReactNode } from 'react';
import { filmLabel, safeHref } from '../lib/format';
import type { Film, FilmMeta, RankMode } from '../lib/types';

// ---- text ----

export function ExternalLink({ className, ...props }: ComponentProps<'a'>) {
  return (
    <a
      target="_blank" rel="noopener" {...props}
      className={className ?? 'text-blue underline decoration-blue/50 underline-offset-2 hover:text-green hover:decoration-current'}
    />
  )
}

/** `flush` drops the top margin. */
export function PanelTitle({ flush, children }: { flush?: boolean; children: ReactNode }) {
  return <h2 className={`mb-4 text-xl font-bold ${flush ? 'mt-0' : 'mt-4'}`}>{children}</h2>
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="my-3 border-b border-line pb-1.5 text-sm font-bold tracking-widest text-white uppercase max-sm:mt-0 max-sm:mb-3.5 max-sm:border-b-0 max-sm:pb-0 max-sm:text-lg max-sm:tracking-normal max-sm:normal-case">
      {children}
    </h3>
  )
}

export function SubTitle({ children }: { children: ReactNode }) {
  return <h4 className="my-5 font-bold text-muted">{children}</h4>
}

export function Text({ muted, children }: { muted?: boolean; children?: ReactNode }) {
  return <p className={muted ? 'my-3.5 text-muted' : 'my-3.5'}>{children}</p>
}

// ---- layout ----

export function Panel({ id, children }: { id?: string; children: ReactNode }) {
  return <section id={id} className="my-6 rounded-lg bg-panel p-6">{children}</section>
}

export function Section({ id, title, children }: { id: string; title?: string; children: ReactNode }) {
  return (
    <section id={id} className="my-10 max-sm:my-7 max-sm:border-t max-sm:border-line max-sm:pt-6">
      {title && <SectionTitle>{title}</SectionTitle>}
      {children}
    </section>
  )
}

export function Totals({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-center gap-10 border-b border-line pb-4 max-sm:flex-wrap max-sm:gap-x-2 max-sm:gap-y-3.5">
      {children}
    </div>
  )
}

export function Tile({ num, label, note }: { num: ReactNode; label: string; note?: string }) {
  return (
    <div className="max-sm:min-w-20 max-sm:flex-1">
      <span className="block text-center font-num text-3xl text-white">{num}</span>
      <span className="text-xs tracking-widest text-muted uppercase">{label}</span>
      {note && <div className="mt-0.5 text-center text-xs text-muted">{note}</div>}
    </div>
  )
}

export function Blocks({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-center gap-10 max-sm:gap-6">{children}</div>
}

export function Block({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="text-center">
      <div className="text-muted">{title}</div>
      {children}
    </div>
  )
}

// ---- controls ----

export function Button({ ghost, ...props }: ComponentProps<'button'> & { ghost?: boolean }) {
  const look = ghost ? 'border border-edge text-muted' : 'bg-green text-canvas'
  return (
    <button
      type="button" {...props}
      className={`cursor-pointer rounded-sm px-5 py-2.5 text-sm font-bold disabled:cursor-default disabled:opacity-40 ${look}`}
    />
  )
}

const MODES: [RankMode, string][] = [['mostWatched', 'Most watched'], ['highestRated', 'Highest rated']]

export function ModeToggle({ mode, onChange }: { mode: RankMode; onChange: (mode: RankMode) => void }) {
  return (
    <div>
      {MODES.map(([value, label]) => (
        <button
          key={value} type="button" aria-pressed={mode === value} onClick={() => onChange(value)}
          className="cursor-pointer rounded-sm px-2 py-0.5 text-sm text-muted aria-pressed:text-blue"
        >
          {label}
        </button>
      ))}
    </div>
  )
}

// ---- posters ----

type PosterFilm = Pick<Film, 'name' | 'year' | 'uri'>
type PosterSize = 'fixed' | 'row' | 'fill'

// 'row' is fixed on desktop and fills its grid cell on phones.
const CARD_SIZE: Record<PosterSize, string> = { fixed: 'mx-auto w-24', row: 'w-24 max-sm:w-auto', fill: '' }
const IMAGE_SIZE: Record<PosterSize, string> = {
  fixed: 'h-36 w-24',
  row: 'h-36 w-24 max-sm:aspect-2/3 max-sm:h-auto max-sm:w-full',
  fill: 'aspect-2/3 h-auto w-full',
}

interface PosterProps { film: PosterFilm; meta?: FilmMeta | null; sub?: string; size?: PosterSize }

export function Poster({ film, meta, sub, size = 'row' }: PosterProps) {
  return (
    <div className={CARD_SIZE[size]}>
      <ExternalLink href={safeHref(film.uri)} className="text-blue hover:text-green">
        {/* Keyed so a new film gets a new element: a reused lazy image keeps showing the old poster. */}
        {meta?.posterUrl
          ? <img key={meta.posterUrl} src={meta.posterUrl} alt={film.name} loading="lazy" className={`block rounded-sm bg-card object-cover ${IMAGE_SIZE[size]}`} />
          : <div className={`flex items-center justify-center rounded-sm bg-card p-1 text-center text-xs text-white ${IMAGE_SIZE[size]}`}>{filmLabel(film)}</div>}
      </ExternalLink>
      {sub && <div className="mt-1 text-center text-xs text-muted">{sub}</div>}
    </div>
  )
}

export function PosterRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-3 max-sm:grid max-sm:grid-cols-4 max-sm:gap-2">
      {children}
    </div>
  )
}

// ---- bars and pies ----

export interface BarRow { label: string; value: number; title?: string }

export function BarList({ rows, color = 'bg-green' }: { rows: BarRow[]; color?: 'bg-green' | 'bg-blue' | 'bg-orange' }) {
  const max = Math.max(1, ...rows.map(r => r.value))
  return rows.map(r => (
    <div key={r.label} className="my-1 flex items-center gap-2">
      <span className="w-28 shrink-0 max-sm:w-24">{r.label}</span>
      <div className="min-w-0 flex-1">
        <div className={`h-3.5 min-w-0.5 rounded-xs ${color}`} title={r.title} style={{ width: `${(r.value / max) * 100}%` }} />
      </div>
      <span className="w-10 shrink-0 text-muted max-sm:w-8">{r.value}</span>
    </div>
  ))
}

/** Two-slice pie: `a` in green over `b`. */
export function Pie({ a, b, size = 110 }: { a: number; b: number; size?: number }) {
  const r = size / 2
  const frac = a + b > 0 ? a / (a + b) : 0
  const angle = frac * 2 * Math.PI
  return (
    <svg className="inline align-baseline" viewBox={`0 0 ${size} ${size}`} style={{ width: size }}>
      <circle cx={r} cy={r} r={r} className={frac >= 1 ? 'fill-green' : 'fill-card'} />
      {frac > 0 && frac < 1 && (
        <path
          className="fill-green"
          d={`M${r},${r} L${r},0 A${r},${r} 0 ${angle > Math.PI ? 1 : 0} 1 ${r + r * Math.sin(angle)},${r - r * Math.cos(angle)} Z`}
        />
      )}
    </svg>
  )
}
