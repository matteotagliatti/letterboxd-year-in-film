const dateFormat = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
  return (d: string | null | undefined) => (d ? f.format(new Date(`${d}T00:00:00Z`)) : '')
}

export const fmtDate = dateFormat({ day: 'numeric', month: 'short' })
export const fmtDateYear = dateFormat({ day: 'numeric', month: 'short', year: 'numeric' })
export const fmtLong = dateFormat({ day: 'numeric', month: 'long', year: 'numeric' })

export const round1 = (n: number) => Math.round(n * 10) / 10

export function stars(rating: number | null): string {
  return rating == null ? '' : '★'.repeat(Math.floor(rating)) + (rating % 1 ? '½' : '')
}

export const filmLabel = (f: { name: string; year: number | null }) => (f.year ? `${f.name} (${f.year})` : f.name)

/** Links come out of a user-supplied export, so only http(s) is allowed through. */
export function safeHref(uri: string | null | undefined): string {
  return uri && /^https?:\/\//i.test(uri) ? uri : '#'
}
