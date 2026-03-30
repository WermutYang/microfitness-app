import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buildPathNodePositions,
  pathGridDimensions,
} from '../utils/pathLayout'

type Props = {
  total: number
  completed: number
  onDoneNodeClick?: (index: number) => void
}

const PATH_COLS = 3

/** Indices along the path; segment endpoints use the same centers as nodes (toSvg). */
type EdgeIndices = { from: number; to: number }

export function ProgressPath({ total, completed, onDoneNodeClick }: Props) {
  const nodePositions = useMemo(
    () => buildPathNodePositions(total, PATH_COLS),
    [total],
  )
  const { cols, rows } = useMemo(
    () => pathGridDimensions(nodePositions, PATH_COLS),
    [nodePositions],
  )

  const cell = 44
  const pad = 20
  const width = 2 * pad + (cols - 1) * cell
  const height = 2 * pad + (rows - 1) * cell

  const toSvg = (x: number, y: number) => ({
    cx: pad + x * cell,
    cy: pad + y * cell,
  })

  const edgeToCoords = (from: number, to: number) => {
    const a = toSvg(nodePositions[from].x, nodePositions[from].y)
    const b = toSvg(nodePositions[to].x, nodePositions[to].y)
    return { x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy }
  }

  const [lightningEdge, setLightningEdge] = useState<EdgeIndices | null>(null)
  const [ignitingIndex, setIgnitingIndex] = useState<number | null>(null)
  const prevCompletedRef = useRef(completed)
  const igniteClearRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const prev = prevCompletedRef.current
    if (completed < prev) {
      setLightningEdge(null)
      setIgnitingIndex(null)
      if (igniteClearRef.current) {
        clearTimeout(igniteClearRef.current)
        igniteClearRef.current = null
      }
    } else if (completed > prev && prev >= 1) {
      setLightningEdge({ from: prev - 1, to: prev })
    }
    prevCompletedRef.current = completed
  }, [completed])

  /**
   * Settled traces between already-lit nodes. While lightning runs for the newest edge,
   * omit that segment so only the animated stroke shows; it joins persistent after completion.
   */
  const persistentEdges = useMemo(() => {
    const segs: { x1: number; y1: number; x2: number; y2: number }[] = []
    const n = Math.min(completed - 1, nodePositions.length - 1)
    for (let i = 0; i < n; i++) {
      if (lightningEdge && completed >= 2 && i === completed - 2) continue
      const a = toSvg(nodePositions[i].x, nodePositions[i].y)
      const b = toSvg(nodePositions[i + 1].x, nodePositions[i + 1].y)
      segs.push({ x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy })
    }
    return segs
  }, [nodePositions, completed, lightningEdge])

  const finishLightning = useCallback((targetIndex: number) => {
    setLightningEdge(null)
    setIgnitingIndex(targetIndex)
    if (igniteClearRef.current) clearTimeout(igniteClearRef.current)
    igniteClearRef.current = setTimeout(() => {
      setIgnitingIndex(null)
      igniteClearRef.current = null
    }, 420)
  }, [])

  const isNodeDone = (i: number) => {
    if (i >= completed) return false
    if (lightningEdge && i === lightningEdge.to) return false
    return true
  }

  const lightningCoords = lightningEdge ? edgeToCoords(lightningEdge.from, lightningEdge.to) : null
  const lightningLen =
    lightningCoords != null
      ? Math.hypot(
          lightningCoords.x2 - lightningCoords.x1,
          lightningCoords.y2 - lightningCoords.y1,
        )
      : 0

  return (
    <div className="progress-path-wrap">
      <svg
        className="progress-path-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Progress path: ${completed} of ${total} nodes completed`}
      >
        {/* Layer 1: thin persistent “circuit” traces between consecutive lit nodes (no segment before node 0) */}
        <g className="path-layer path-layer--persistent" aria-hidden>
          {persistentEdges.map((s, i) => (
            <line
              key={`p-${i}`}
              className="path-line path-line--persistent"
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              stroke="rgb(192 181 253 / 46%)"
              strokeWidth="1"
              strokeLinecap="round"
            />
          ))}
        </g>
        {/* Layer 2: short-lived bright energy stroke during unlock only */}
        {lightningCoords && lightningLen > 0 && lightningEdge && (
          <line
            key={`${lightningEdge.from}-${lightningEdge.to}`}
            className="path-line path-line--lightning"
            x1={lightningCoords.x1}
            y1={lightningCoords.y1}
            x2={lightningCoords.x2}
            y2={lightningCoords.y2}
            strokeWidth="3.25"
            strokeLinecap="round"
            style={{ ['--path-len' as string]: String(lightningLen) }}
            onAnimationEnd={() => finishLightning(lightningEdge.to)}
            aria-hidden
          />
        )}
        {nodePositions.map((pos, i) => {
          const { cx, cy } = toSvg(pos.x, pos.y)
          const done = isNodeDone(i)
          const igniting = ignitingIndex === i
          return (
            <g
              key={i}
              onClick={done ? () => onDoneNodeClick?.(i) : undefined}
              style={done ? { cursor: onDoneNodeClick ? 'pointer' : 'default' } : undefined}
            >
              {done && (
                <circle
                  cx={cx}
                  cy={cy}
                  r="14"
                  fill="none"
                  stroke="#a78bfa"
                  strokeOpacity="0.5"
                  className="node-glow node-glow-outer"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={done ? 9 : 7}
                className={
                  done
                    ? `node node--done${igniting ? ' node--igniting' : ''}`
                    : 'node node--todo'
                }
              />
              {done && (
                <circle
                  cx={cx}
                  cy={cy}
                  r="11"
                  fill="none"
                  stroke="#c4b5fd"
                  strokeOpacity="0.7"
                  className="node-glow node-glow-inner"
                />
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
