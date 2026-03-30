import type { ChallengeInstance, Exercise } from '../types'

const MAX_REPS = 9
const MAX_DURATION_SEC = 59

function clampRepsRange(min: number, max: number): [number, number] {
  const hi = Math.min(max, MAX_REPS)
  const lo = Math.min(min, hi)
  return [lo, hi]
}

function clampDurationRange(min: number, max: number): [number, number] {
  const hi = Math.min(max, MAX_DURATION_SEC)
  const lo = Math.min(min, hi)
  return [lo, hi]
}

function randomIntInclusive(a: number, b: number): number {
  if (b < a) return a
  return a + Math.floor(Math.random() * (b - a + 1))
}

/** Higher reps or longer hold slightly increases score (up to ~15% over base). */
export function computeFinalScore(exercise: Exercise, value: number): number {
  if (exercise.mode === 'Reps') {
    const [lo, hi] = clampRepsRange(exercise.minReps, exercise.maxReps)
    const range = hi - lo
    const t = range > 0 ? (value - lo) / range : 0
    return Math.max(1, Math.round(exercise.baseScore * (1 + 0.15 * t)))
  }
  const [lo, hi] = clampDurationRange(
    exercise.minDuration,
    exercise.maxDuration,
  )
  const range = hi - lo
  const t = range > 0 ? (value - lo) / range : 0
  return Math.max(1, Math.round(exercise.baseScore * (1 + 0.15 * t)))
}

export type DifficultyShift = {
  repsByGroup: {
    core: number
    legs: number
    upper: number
    cardio: number
    fullBody: number
  }
  durationByGroup: {
    core: number
    legs: number
    upper: number
    cardio: number
    fullBody: number
  }
}

type TuningGroup = keyof DifficultyShift['repsByGroup']

function areaToTuningGroup(area: Exercise['area']): TuningGroup {
  if (area === 'core') return 'core'
  if (area === 'legs-hip') return 'legs'
  if (area === 'heart') return 'cardio'
  if (
    area === 'chest' ||
    area === 'arms' ||
    area === 'shoulders' ||
    area === 'back'
  )
    return 'upper'
  return 'fullBody'
}

export function createChallengeInstance(
  exercise: Exercise,
  difficultyShift?: DifficultyShift,
): ChallengeInstance {
  const instanceId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${exercise.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`

  if (exercise.mode === 'Reps') {
    const group = areaToTuningGroup(exercise.area)
    const [lo, hi] = clampRepsRange(exercise.minReps, exercise.maxReps)
    const base = randomIntInclusive(lo, hi)
    const shift = difficultyShift?.repsByGroup[group] ?? 0
    const value = Math.max(lo, Math.min(hi, base + shift))
    const label =
      value === 1
        ? `1 ${exercise.name}`
        : `${value} ${exercise.name}${exercise.name.endsWith('s') ? '' : 's'}`
    return {
      instanceId,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      mode: 'Reps',
      area: exercise.area,
      label,
      value,
      finalScore: computeFinalScore(exercise, value),
    }
  }

  const [lo, hi] = clampDurationRange(
    exercise.minDuration,
    exercise.maxDuration,
  )
  const group = areaToTuningGroup(exercise.area)
  const base = randomIntInclusive(lo, hi)
  const shift = difficultyShift?.durationByGroup[group] ?? 0
  const value = Math.max(lo, Math.min(hi, base + shift))
  const label = `${value}s ${exercise.name}`
  return {
    instanceId,
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    mode: 'Duration',
    area: exercise.area,
    label,
    value,
    finalScore: computeFinalScore(exercise, value),
  }
}
