import { filmLabel, fmtDate, fmtDateYear, fmtLong, round1, safeHref, stars } from '../lib/format'
import { filmKey } from '../lib/parse'
import type { DatedEntry, Extreme, PersonStat, PopularityExtreme, Stats } from '../lib/stats'
import type { Film, MetaMap, RankMode, YearSelection } from '../lib/types'
import { CalendarGrid, RatingsHistogram, WeekChart, WeekdayChart, WorldMap } from './charts'
import { FilmGrid } from './FilmGrid'
import { BarList, Block, Blocks, ExternalLink, ModeToggle, Pie, Poster, PosterRow, Section, SubTitle, Text, Tile, Totals } from './ui'

interface Props {
  stats: Stats
  metaMap: MetaMap
  years: number[]
  onYearChange: (year: YearSelection) => void
  /** Whose average ratings the metadata carries. */
  ratingSource: 'TMDB' | 'IMDb'
  metaMode: RankMode
  onMetaMode: (mode: RankMode) => void
  peopleMode: RankMode
  onPeopleMode: (mode: RankMode) => void
}

export function StatsPage({ stats, metaMap, years, onYearChange, ratingSource, metaMode, onMetaMode, peopleMode, onPeopleMode }: Props) {
  return (
    <section id="stats">
      <Header stats={stats} />
      <div className="mt-2 mb-7 text-center">
        <label className="text-xs tracking-widest text-muted uppercase">
          Year{' '}
          <span className="relative ml-2 inline-block">
            <select
              id="year-select"
              className="cursor-pointer appearance-none rounded-sm border border-edge bg-card py-2 pr-8 pl-3.5 font-num text-base font-bold tracking-normal text-white hover:border-blue focus:border-blue focus:outline-none"
              value={stats.year} onChange={ev => onYearChange(ev.target.value === 'all' ? 'all' : Number(ev.target.value))}
            >
              {years.map(y => <option key={y} value={y}>{y}</option>)}
              <option value="all">All time</option>
            </select>
            <svg aria-hidden="true" viewBox="0 0 10 6" className="pointer-events-none absolute inset-y-0 right-3 my-auto w-2.5 fill-body">
              <path d="M0 0l5 6 5-6z" />
            </svg>
          </span>
        </label>
      </div>
      <HighestRated stats={stats} metaMap={metaMap} />
      <Section id="s-week" title="By week"><WeekChart weeks={stats.week} /></Section>
      <Averages stats={stats} />
      <WatchCalendar stats={stats} />
      <Milestones stats={stats} metaMap={metaMap} />
      <GenresCountriesLanguages stats={stats} mode={metaMode} onMode={onMetaMode} />
      <Breakdown stats={stats} />
      <Taste stats={stats} ratingSource={ratingSource} />
      <Reviews stats={stats} />
      <CastCrew stats={stats} mode={peopleMode} onMode={onPeopleMode} />
      <HighsLows stats={stats} />
      <Trends stats={stats} metaMap={metaMap} />
      <Section id="s-grid" title="Films watched"><FilmGrid films={stats.filmsGrid} metaMap={metaMap} /></Section>
      <WorldMap counts={stats.map} />
      <Watchlist stats={stats} metaMap={metaMap} />
      <Unmatched films={stats.unmatched} />
    </section>
  )
}

type StatsProps = Pick<Props, 'stats'>
type MetaProps = Pick<Props, 'stats' | 'metaMap'>

function Header({ stats }: StatsProps) {
  const all = stats.year === 'all'
  return (
    <div id="s-header">
      <div className="text-center font-num text-8xl font-bold text-white max-sm:text-6xl">{all ? 'All time' : stats.year}</div>
      <div className="mb-6 text-center text-muted">{stats.profile.displayName || stats.profile.username}'s {all ? 'life' : 'year'} in film</div>
      {stats.diarySynthesized && (
        <Text muted>Dates come from when you marked films watched - this export has no diary entries.</Text>
      )}
      <Totals>
        <Tile num={stats.totals.diaryEntries} label="Diary entries" />
        <Tile num={stats.totals.reviews} label="Reviews" />
        <Tile num={stats.totals.likes} label="Likes" />
        <Tile num={stats.hours} label="Hours" />
      </Totals>
    </div>
  )
}

function HighestRated({ stats, metaMap }: MetaProps) {
  if (!stats.highestRated.length) return null
  return (
    <Section id="s-highest" title="Highest rated films">
      <PosterRow>
        {stats.highestRated.map(f => <Poster key={f.key} film={f} meta={metaMap.get(f.key)} sub={stars(f.rating)} />)}
      </PosterRow>
    </Section>
  )
}

function Averages({ stats }: StatsProps) {
  return (
    <Section id="s-averages">
      <Totals>
        <Tile num={stats.averages.count} label="Films logged" />
        <Tile num={stats.averages.perMonth} label="Average per month" />
        <Tile num={stats.averages.perWeek} label="Average per week" />
      </Totals>
      <WeekdayChart counts={stats.weekdays} />
    </Section>
  )
}

function WatchCalendar({ stats: { calendar, streaks } }: StatsProps) {
  if (!calendar) return null
  const { longest, biggestDay, longestGap } = streaks
  return (
    <Section id="s-calendar" title="Watch calendar">
      <CalendarGrid calendar={calendar} />
      <Totals>
        <Tile num={calendar.activeDays} label="Days watched" />
        {longest && <Tile num={longest.days} label="Longest streak" note={`${fmtDate(longest.start)} - ${fmtDate(longest.end)}`} />}
        {biggestDay && <Tile num={biggestDay.count} label="Biggest day" note={fmtDateYear(biggestDay.date)} />}
        {longestGap && <Tile num={longestGap.days} label="Longest gap" note={`${fmtDate(longestGap.start)} - ${fmtDate(longestGap.end)}`} />}
      </Totals>
    </Section>
  )
}

function Milestones({ stats, metaMap }: MetaProps) {
  const blocks: [string, DatedEntry | null][] = [['First film', stats.milestones.first], ['Last film', stats.milestones.last]]
  return (
    <Section id="s-milestones" title="Milestones">
      <Blocks>
        {blocks.map(([label, e]) => e && (
          <div key={label} className="text-center">
            <h4 className="my-5 font-bold">{label}</h4>
            <Poster film={e} meta={metaMap.get(filmKey(e.name, e.year))} sub={fmtDate(e.watchedDate)} size="fixed" />
          </div>
        ))}
      </Blocks>
    </Section>
  )
}

interface ModeProps extends StatsProps { mode: RankMode; onMode: (mode: RankMode) => void }

function GenresCountriesLanguages({ stats, mode, onMode }: ModeProps) {
  const columns = ([
    ['Genres', stats.genres, 'bg-green'],
    ['Countries', stats.countries, 'bg-blue'],
    ['Languages', stats.languages, 'bg-orange'],
  ] as const).filter(([, ranked]) => ranked.mostWatched.length) // Cinemeta often has no languages
  if (!columns.length) return null
  return (
    <Section id="s-meta" title="Genres, countries & languages">
      <ModeToggle mode={mode} onChange={onMode} />
      <div className="flex flex-wrap gap-6">
        {columns.map(([title, ranked, color]) => ranked[mode].length > 0 && (
          <div key={title} className="min-w-60 flex-1">
            <SubTitle>{title}</SubTitle>
            <BarList
              color={color}
              rows={ranked[mode].slice(0, 10).map(r => ({
                label: r.label,
                value: (mode === 'highestRated' ? r.avgRating : r.count) ?? 0,
                title: `${r.count} films`,
              }))}
            />
          </div>
        ))}
      </div>
    </Section>
  )
}

function PieBlock({ title, a, b, aLabel, bLabel }: { title: string; a: number; b: number; aLabel: string; bLabel: string }) {
  return (
    <Block title={title}>
      <Pie a={a} b={b} />
      <div className="text-muted">{aLabel} {a} · {bLabel} {b}</div>
    </Block>
  )
}

function Breakdown({ stats: { breakdown, decades, histogram, year } }: StatsProps) {
  const { premieres, rewatches, reviewed } = breakdown
  return (
    <Section id="s-breakdown" title="Breakdown">
      <Blocks>
        {premieres
          ? <PieBlock title={`${year} premieres`} a={premieres.yes} b={premieres.no} aLabel="Premieres" bLabel="Older" />
          : decades.length > 0 && (
            <Block title="By decade">
              <div className="w-72">
                <BarList rows={decades.map(d => ({ label: d.decade, value: d.count }))} />
              </div>
            </Block>
          )}
        <PieBlock title="Watches" a={rewatches.first} b={rewatches.re} aLabel="First-time" bLabel="Rewatch" />
        <PieBlock title="Reviewed" a={reviewed.yes} b={reviewed.no} aLabel="Reviewed" bLabel="Not" />
      </Blocks>
      <Blocks>
        <Block title={`${year === 'all' ? 'All' : year} ratings`}>
          <RatingsHistogram buckets={histogram.buckets} />
        </Block>
      </Blocks>
    </Section>
  )
}

function Taste({ stats: { taste }, ratingSource }: StatsProps & Pick<Props, 'ratingSource'>) {
  const delta = taste.meanDelta
  if (delta == null) return null
  const headline = delta === 0
    ? `You rate right in line with ${ratingSource} users`
    : `You rate ${Math.abs(delta)} points ${delta > 0 ? 'higher' : 'lower'} than ${ratingSource} users`
  const rows = [['You liked these more than the crowd', taste.youHigher], ['The crowd liked these more', taste.youLower]] as const
  return (
    <Section id="s-taste" title="Taste vs the crowd">
      <Text>{headline}</Text>
      <Text muted>typical gap {taste.meanAbsDelta} points across {taste.ratedCount} rated films ({ratingSource}'s 10-point scale)</Text>
      {rows.map(([title, films]) => (
        <div key={title}>
          <SubTitle>{title}</SubTitle>
          <PosterRow>
            {films.map(r => (
              <Poster key={r.film.key} film={r.film} meta={r.meta} sub={`${stars(r.film.rating)} vs ${r.meta.voteAverage.toFixed(1)}`} />
            ))}
          </PosterRow>
        </div>
      ))}
    </Section>
  )
}

function Reviews({ stats: { reviews } }: StatsProps) {
  if (!reviews.count && !reviews.byYear.length) return null
  const { longest } = reviews
  const title = longest && `Longest review - ${filmLabel(longest)}`
  return (
    <Section id="s-reviews" title="Your reviews">
      <Totals>
        <Tile num={reviews.count} label="Reviews written" />
        <Tile num={reviews.totalWords} label="Words" />
        <Tile num={reviews.avgWords} label="Words per review" />
      </Totals>
      {longest && (
        <div className="my-6 rounded-lg bg-panel p-6">
          <h4 className="font-bold">
            {longest.uri ? <ExternalLink href={safeHref(longest.uri)} className="text-white hover:text-green">{title}</ExternalLink> : title}
          </h4>
          <Text muted>{longest.words} words</Text>
          <blockquote className="mt-3 border-l-2 border-line pl-3"><em>{longest.excerpt}</em></blockquote>
        </div>
      )}
      {reviews.byYear.length > 1 && (
        <>
          <SubTitle>Reviews per year</SubTitle>
          <BarList rows={reviews.byYear.map(y => ({ label: String(y.year), value: y.count }))} />
        </>
      )}
    </Section>
  )
}

function Person({ person, sub }: { person: PersonStat; sub: string }) {
  return (
    <div className="w-28 text-center">
      {person.profileUrl
        ? <img src={person.profileUrl} alt={person.name} loading="lazy" className="inline size-24 rounded-full bg-card object-cover align-baseline" />
        : <div className="size-24 rounded-full bg-card">{person.name.split(' ').map(x => x[0]).join('')}</div>}
      <div className="text-muted">{person.name}</div>
      <div className="text-muted">{sub}</div>
    </div>
  )
}

function CastCrew({ stats: { castCrew }, mode, onMode }: ModeProps) {
  type Ranked = { count: number; avgRating: number | null }
  const byMode = (a: Ranked, b: Ranked) =>
    (mode === 'highestRated' ? (b.avgRating || 0) - (a.avgRating || 0) : 0) || b.count - a.count
  const rated = (p: Ranked) => (p.avgRating == null ? 'unrated' : `★ ${p.avgRating}`)
  const crew = Object.entries(castCrew.crew)
  if (!castCrew.cast.length && !crew.length) return null
  return (
    <Section id="s-castcrew" title="Cast & crew">
      <ModeToggle mode={mode} onChange={onMode} />
      <div className="flex flex-wrap gap-6 max-sm:justify-between max-sm:gap-3">
        {castCrew.cast.toSorted(byMode).slice(0, 6).map(p => (
          <Person key={p.name} person={p} sub={mode === 'highestRated' ? rated(p) : `${p.count} films`} />
        ))}
      </div>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3 md:grid-cols-4">
        {crew.map(([job, list]) => (
          <div key={job}>
            <h4 className="mb-1 text-xs font-bold tracking-widest text-muted uppercase">{job}</h4>
            {list.toSorted(byMode).slice(0, 5).map(p => (
              <div key={p.name}>{p.name} <span className="text-muted">{mode === 'highestRated' ? rated(p) : p.count}</span></div>
            ))}
          </div>
        ))}
      </div>
    </Section>
  )
}

function HighsLows({ stats: { highsLows: h } }: StatsProps) {
  const item = <V,>(label: string, x: Extreme<V> | null, format: (value: V) => string) => x && { label, x, sub: format(x.value) }
  const popularity = (x: PopularityExtreme | null) => (v: number) =>
    x?.basis === 'popularity' ? `popularity ${round1(v)}` : `${v.toLocaleString()} votes`
  const rating = (v: number) => `★ ${round1(v)}`
  const minutes = (v: number) => `${v} minutes`
  const items = [
    item('Highest average', h.highestAvg, rating),
    item('Lowest average', h.lowestAvg, rating),
    item('Most popular', h.mostPopular, popularity(h.mostPopular)),
    item('Most obscure', h.mostObscure, popularity(h.mostObscure)),
    item('Newest', h.newest, fmtLong),
    item('Oldest', h.oldest, fmtLong),
    item('Longest', h.longest, minutes),
    item('Shortest', h.shortest, minutes),
  ].filter(i => i != null)
  if (!items.length) return null
  return (
    <Section id="s-highslows" title="Highs and lows">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {items.map(({ label, x, sub }) => (
          <Block key={label} title={label}>
            <Poster film={x.film} meta={x.meta} sub={sub} size="fixed" />
          </Block>
        ))}
      </div>
    </Section>
  )
}

function Trends({ stats, metaMap }: MetaProps) {
  const { yearOverYear, mostRewatched, tags } = stats
  if (!yearOverYear.length) return null
  const max = Math.max(1, ...yearOverYear.map(y => y.films))
  return (
    <Section id="s-trends" title="Year by year">
      {yearOverYear.map(y => (
        <div key={y.year} className="my-1 flex items-center gap-2.5 max-sm:mb-3 max-sm:flex-wrap max-sm:gap-y-0.5">
          <span className={`w-12 shrink-0 font-num text-sm font-bold ${y.year === stats.year ? 'text-white' : 'text-muted'}`}>{y.year}</span>
          <div className="min-w-0 flex-1">
            <div className="h-3.5 min-w-0.5 rounded-xs bg-green" style={{ width: `${(y.films / max) * 100}%` }} />
          </div>
          <span className="text-muted max-sm:w-full max-sm:text-xs">
            {[`${y.films} films`, `${y.hours}h`, y.avgRating && `★${y.avgRating}`, y.topGenre].filter(Boolean).join(' · ')}
          </span>
        </div>
      ))}
      {mostRewatched.length > 0 && (
        <>
          <SubTitle>Most rewatched</SubTitle>
          <PosterRow>
            {mostRewatched.map(({ film, count }) => <Poster key={film.key} film={film} meta={metaMap.get(film.key)} sub={`×${count}`} />)}
          </PosterRow>
        </>
      )}
      {tags.length > 0 && (
        <>
          <SubTitle>Your tags</SubTitle>
          <BarList rows={tags.slice(0, 10).map(t => ({ label: t.tag, value: t.count }))} />
        </>
      )}
    </Section>
  )
}

function Watchlist({ stats: { watchlist, watchlistAging: aging }, metaMap }: MetaProps) {
  return (
    <Section id="s-watchlist" title="Watchlist">
      <Text muted>{watchlist.added} films added to watchlist</Text>
      {watchlist.unseen.length > 0 && (
        <>
          <SubTitle>Highly rated films you are yet to see</SubTitle>
          <PosterRow>
            {watchlist.unseen.map(f => {
              const meta = metaMap.get(f.key)
              return <Poster key={f.key} film={f} meta={meta} sub={`★ ${round1(meta?.voteAverage ?? 0)}`} />
            })}
          </PosterRow>
        </>
      )}
      {aging.total > 0 && (
        <>
          <Text muted>{aging.total} films waiting, typically {aging.medianDaysWaiting} days</Text>
          <SubTitle>Longest waiting</SubTitle>
          <div className="mt-1">
            {aging.oldest.map(f => (
              <div key={filmKey(f.name, f.year)} className="flex justify-between gap-3 border-b border-line py-1.5" title={`waiting ${f.daysWaiting} days`}>
                {f.uri ? <ExternalLink href={safeHref(f.uri)} className="text-body hover:text-white">{filmLabel(f)}</ExternalLink> : <span>{filmLabel(f)}</span>}
                <span className="text-muted">added {fmtDateYear(f.added)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Section>
  )
}

function Unmatched({ films }: { films: Film[] }) {
  if (!films.length) return null
  return (
    <Section id="s-unmatched" title="Films we couldn't match">
      <div className="text-muted">{films.map(filmLabel).join(' · ')}</div>
    </Section>
  )
}
