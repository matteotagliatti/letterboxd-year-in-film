import { expect, test } from 'vitest'
import { filmLabel, safeHref, stars } from '../src/lib/format'

test('safeHref allows http/https URIs and neutralizes everything else', () => {
  expect(safeHref('https://boxd.it/abc')).toBe('https://boxd.it/abc')
  expect(safeHref('http://boxd.it/abc')).toBe('http://boxd.it/abc')
  for (const bad of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', null, undefined, '']) {
    expect(safeHref(bad)).toBe('#')
  }
})

test('stars renders halves', () => expect(stars(3.5)).toBe('★★★½'))

test('filmLabel omits a missing year', () => expect(filmLabel({ name: 'X', year: null })).toBe('X'))
