import type { BodyAreaId } from '../types'

export const AREA_GROUPS: { id: BodyAreaId; name: string }[] = [
  { id: 'legs-hip', name: 'Legs & hip' },
  { id: 'core', name: 'Core' },
  { id: 'chest', name: 'Chest' },
  { id: 'arms', name: 'Arms' },
  { id: 'shoulders', name: 'Shoulders' },
  { id: 'back', name: 'Back' },
  { id: 'heart', name: 'Heart' },
]

export const ALL_AREA_IDS: BodyAreaId[] = AREA_GROUPS.map((a) => a.id)
