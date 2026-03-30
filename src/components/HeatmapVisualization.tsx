import { useId, useMemo } from 'react'
import type { BodyAreaId } from '../types'
import { AREA_GROUPS } from '../data/areas'
import { AreaIcon } from './AreaIcon'

const AREA_VIEW: Record<BodyAreaId, 'front' | 'back' | 'both'> = {
  'legs-hip': 'both',
  core: 'both',
  chest: 'front',
  arms: 'both',
  shoulders: 'both',
  back: 'back',
  heart: 'both',
}

function intensity(score: number, max: number): number {
  if (max <= 0) return 0
  return Math.min(1, score / max)
}

type Props = {
  areaScores: Record<BodyAreaId, number>
  /** Smaller layout for nested accordion content */
  compact?: boolean
}

export function HeatmapVisualization({ areaScores, compact }: Props) {
  const uid = useId().replace(/:/g, '')
  const filterGlow = `${uid}-glow`

  const maxScore = useMemo(() => {
    const v = Math.max(...Object.values(areaScores), 0)
    return v > 0 ? v : 1
  }, [areaScores])

  const fill = (area: BodyAreaId) => {
    const t = intensity(areaScores[area] ?? 0, maxScore)
    const alpha = 0.15 + t * 0.75
    return `rgba(56, 189, 248, ${alpha})`
  }

  const heartFill = () => {
    const t = intensity(areaScores.heart ?? 0, maxScore)
    const alpha = 0.2 + t * 0.75
    return `rgba(244, 63, 94, ${alpha})`
  }

  const wrapClass = compact
    ? 'heatmap-visual heatmap-visual--compact'
    : 'heatmap-visual'

  return (
    <div className={wrapClass}>
      <div className="heatmap-grid">
        <figure className="heatmap-figure">
          <figcaption>Front</figcaption>
          <svg
            viewBox="0 0 120 220"
            className="silhouette-svg"
            role="img"
            aria-label="Front body heatmap"
          >
            <defs>
              <filter
                id={filterGlow}
                x="-50%"
                y="-50%"
                width="200%"
                height="200%"
              >
                <feGaussianBlur stdDeviation="2" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <ellipse cx="60" cy="28" rx="18" ry="20" fill="#1e293b" />
            <path
              d="M35 48 Q60 42 85 48 L88 95 L75 100 L75 155 L88 200 L32 200 L45 155 L45 100 L32 95 Z"
              fill="#0f172a"
            />
            <path
              d="M32 200 L45 155 L45 115 L75 115 L75 155 L88 200 Z"
              fill="#0f172a"
            />
            {(AREA_VIEW['legs-hip'] === 'front' ||
              AREA_VIEW['legs-hip'] === 'both') && (
              <path
                d="M38 130 L82 130 L88 200 L32 200 Z"
                fill={fill('legs-hip')}
                filter={`url(#${filterGlow})`}
              />
            )}
            {(AREA_VIEW.core === 'front' || AREA_VIEW.core === 'both') && (
              <rect
                x="44"
                y="70"
                width="32"
                height="38"
                rx="6"
                fill={fill('core')}
                filter={`url(#${filterGlow})`}
              />
            )}
            {(AREA_VIEW.chest === 'front' || AREA_VIEW.chest === 'both') && (
              <ellipse cx="60" cy="58" rx="22" ry="14" fill={fill('chest')} />
            )}
            {(AREA_VIEW.arms === 'front' || AREA_VIEW.arms === 'both') && (
              <>
                <path
                  d="M32 52 L22 95 L28 98 L38 58 Z"
                  fill={fill('arms')}
                />
                <path
                  d="M88 52 L98 95 L92 98 L82 58 Z"
                  fill={fill('arms')}
                />
              </>
            )}
            {(AREA_VIEW.shoulders === 'front' ||
              AREA_VIEW.shoulders === 'both') && (
              <>
                <ellipse cx="42" cy="50" rx="10" ry="8" fill={fill('shoulders')} />
                <ellipse cx="78" cy="50" rx="10" ry="8" fill={fill('shoulders')} />
              </>
            )}
            {(AREA_VIEW.heart === 'front' || AREA_VIEW.heart === 'both') && (
              <path
                d="M60 62 C52 56 46 62 48 70 C50 78 60 88 60 88 C60 88 70 78 72 70 C74 62 68 56 60 62 Z"
                fill={heartFill()}
                opacity={0.95}
              />
            )}
          </svg>
        </figure>

        <figure className="heatmap-figure">
          <figcaption>Back</figcaption>
          <svg
            viewBox="0 0 120 220"
            className="silhouette-svg"
            role="img"
            aria-label="Back body heatmap"
          >
            <ellipse cx="60" cy="28" rx="18" ry="20" fill="#1e293b" />
            <path
              d="M35 48 Q60 42 85 48 L88 95 L75 100 L75 155 L88 200 L32 200 L45 155 L45 100 L32 95 Z"
              fill="#0f172a"
            />
            <path
              d="M32 200 L45 155 L45 115 L75 115 L75 155 L88 200 Z"
              fill="#0f172a"
            />
            {(AREA_VIEW['legs-hip'] === 'back' ||
              AREA_VIEW['legs-hip'] === 'both') && (
              <path
                d="M38 130 L82 130 L88 200 L32 200 Z"
                fill={fill('legs-hip')}
              />
            )}
            {(AREA_VIEW.core === 'back' || AREA_VIEW.core === 'both') && (
              <rect
                x="44"
                y="70"
                width="32"
                height="38"
                rx="6"
                fill={fill('core')}
              />
            )}
            {(AREA_VIEW.back === 'back' || AREA_VIEW.back === 'both') && (
              <ellipse cx="60" cy="58" rx="20" ry="28" fill={fill('back')} />
            )}
            {(AREA_VIEW.arms === 'back' || AREA_VIEW.arms === 'both') && (
              <>
                <path
                  d="M32 52 L22 95 L28 98 L38 58 Z"
                  fill={fill('arms')}
                />
                <path
                  d="M88 52 L98 95 L92 98 L82 58 Z"
                  fill={fill('arms')}
                />
              </>
            )}
            {(AREA_VIEW.shoulders === 'back' ||
              AREA_VIEW.shoulders === 'both') && (
              <>
                <ellipse cx="42" cy="50" rx="10" ry="8" fill={fill('shoulders')} />
                <ellipse cx="78" cy="50" rx="10" ry="8" fill={fill('shoulders')} />
              </>
            )}
            {(AREA_VIEW.heart === 'back' || AREA_VIEW.heart === 'both') && (
              <path
                d="M60 62 C52 56 46 62 48 70 C50 78 60 88 60 88 C60 88 70 78 72 70 C74 62 68 56 60 62 Z"
                fill={heartFill()}
                opacity={0.85}
              />
            )}
          </svg>
        </figure>
      </div>

      <ul className="heatmap-legend heatmap-legend--icons">
        {AREA_GROUPS.map((g) => (
          <li key={g.id}>
            <span className="heatmap-legend-icon">
              <AreaIcon area={g.id} title={g.name} />
            </span>
            <span className="legend-name">{g.name}</span>
            <span className="legend-val">{areaScores[g.id] ?? 0} pts</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
