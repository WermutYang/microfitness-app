import type { BodyAreaId, Exercise, AreaGroupUiState } from '../types'

export function getAreaGroupState(
  exercises: Exercise[],
  areaId: BodyAreaId,
): AreaGroupUiState {
  const inArea = exercises.filter((e) => e.area === areaId)
  if (inArea.length === 0) return 'disabled'
  const enabledCount = inArea.filter((e) => e.enabled).length
  if (enabledCount === 0) return 'disabled'
  if (enabledCount === inArea.length) return 'enabled'
  return 'partial'
}
