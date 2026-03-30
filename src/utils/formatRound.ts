/** Accordion title: "Jan 12 – Jan 15 · 3 days" */
export function formatRoundAccordionTitle(
  startedAt: number,
  endedAt: number,
  daysInRound: number,
): string {
  const dOpts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  const start = new Date(startedAt).toLocaleDateString(undefined, dOpts)
  const end = new Date(endedAt).toLocaleDateString(undefined, dOpts)
  const d = Math.max(1, daysInRound)
  return `${start} – ${end} · ${d} ${d === 1 ? 'day' : 'days'}`
}

export function formatRoundDateTime(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
