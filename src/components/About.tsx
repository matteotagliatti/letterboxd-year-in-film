import type { ReactNode } from 'react';
import { ExternalLink, Panel, PanelTitle, SectionTitle, Text } from './ui';

const FAQ: { q: string; a: ReactNode }[] = [
  {
    q: 'Do I need Letterboxd Pro to see my stats?',
    a: 'Not for this page. Pro unlocks the stats pages on letterboxd.com itself, but the underlying data is yours on any plan and can be exported from your account settings. This page turns that export into the same kind of year in review, in your browser.',
  },
  {
    q: 'How do I export my Letterboxd data?',
    a: <>Go to <ExternalLink href="https://letterboxd.com/settings/data/">letterboxd.com/settings/data</ExternalLink>, click "Export your data", and you will get a <code>letterboxd-*</code> folder or a .zip file (usually on mobile). Drop either one in the box above, or use the links in it to choose it - no need to unzip.</>,
  },
  {
    q: 'Is my data uploaded anywhere?',
    a: <>No. The export is read and processed entirely in your browser - it is never sent to a server, and there is no server to send it to; this is a static page. The only outbound requests are film <em>titles</em>, looked up to fetch posters, runtimes, genres and cast. Your ratings, reviews, diary dates and watchlist stay on your machine.</>,
  },
  {
    q: 'Which years can I look at?',
    a: "Every year in your diary, plus an all-time view. Pick from the dropdown once your stats load. Letterboxd's own Year in Film only covers the year just gone.",
  },
  {
    q: 'Do I need a TMDB API key?',
    a: 'No. Films are looked up for free with no signup by default. A key is optional and only adds spoken languages, extended crew such as composers and cinematographers, and more precise country data for the world map.',
  },
  {
    q: 'How long does it take?',
    a: 'The page for your most recent year appears within about ten seconds. Older years keep loading in the background while you read. Results are cached in your browser, so a second visit is instant.',
  },
  {
    q: "Why couldn't some of my films be matched?",
    a: 'A handful of entries have no film record to match against - most often TV episodes logged as films, live concert recordings, or very obscure shorts. They are listed at the bottom of your stats and are left out of runtime, genre and cast totals rather than being guessed at.',
  },
]

export function About() {
  return (
    <Panel id="about">
      <PanelTitle flush>What this is</PanelTitle>
      <Text>
        Letterboxd's <strong>Year in Film</strong> is the annual stats page that shows your most-watched genres,
        directors, countries and rating habits. It is part of their paid Pro subscription. Your viewing history,
        though, is downloadable from any account - free or Pro - as a data export.
      </Text>
      <Text>
        This page reads that export and rebuilds a year in review from it: films watched, hours on screen, longest
        streak, top genres, directors and actors, a ratings histogram, a watch calendar, a world map of where your
        films came from, how your ratings compare to the average, and a year-by-year trend. No account, no signup,
        and nothing leaves your computer but the film titles it looks up.
      </Text>
      <SectionTitle>Frequently asked</SectionTitle>
      {FAQ.map(({ q, a }) => (
        <details key={q} className="mb-3 border-b border-line pb-3">
          <summary className="cursor-pointer font-semibold text-white hover:text-green in-open:mb-2">{q}</summary>
          <p className="mt-2.5 mb-3.5">{a}</p>
        </details>
      ))}
    </Panel>
  )
}
