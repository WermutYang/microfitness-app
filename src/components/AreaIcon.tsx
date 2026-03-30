import type { BodyAreaId } from '../types'

const AREA_SYMBOL: Record<BodyAreaId, string> = {
  'legs-hip': '◇',
  core: '◎',
  chest: '▣',
  arms: '⌇',
  shoulders: '△',
  back: '⬡',
  heart: '♥',
}

type Props = {
  area: BodyAreaId
  className?: string
  title?: string
}

export function AreaIcon({ area, className = '', title }: Props) {
  return (
    <span
      className={`area-icon ${className}`.trim()}
      title={title}
      aria-hidden
    >
      {AREA_SYMBOL[area]}
    </span>
  )
}
