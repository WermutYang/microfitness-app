/**
 * Serpentine path in a fixed column grid (same topology as the original 14-node layout).
 * Row 0 left→right, row 1 right→left, etc.; last row may be partial.
 */
export function buildPathNodePositions(
  total: number,
  cols: number,
): { x: number; y: number }[] {
  if (total <= 0) return []
  const out: { x: number; y: number }[] = []
  let remaining = total
  let row = 0
  while (remaining > 0) {
    const count = Math.min(cols, remaining)
    const forward = row % 2 === 0
    for (let i = 0; i < count; i++) {
      const x = forward ? i : cols - 1 - i
      out.push({ x, y: row })
    }
    remaining -= count
    row += 1
  }
  return out
}

export function pathGridDimensions(
  positions: { x: number; y: number }[],
  cols: number,
): { cols: number; rows: number } {
  if (positions.length === 0) return { cols, rows: 1 }
  const maxY = Math.max(...positions.map((p) => p.y))
  return { cols, rows: maxY + 1 }
}
