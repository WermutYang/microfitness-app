/** Full calendar days spanned from start to end (ceil), at least 1. */
export function daysInRoundSpan(startMs: number, endMs: number): number {
  if (endMs <= startMs) return 1
  return Math.max(1, Math.ceil((endMs - startMs) / (24 * 60 * 60 * 1000)))
}
