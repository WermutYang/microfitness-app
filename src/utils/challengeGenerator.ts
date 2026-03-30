import type { ChallengeInstance, Exercise, GenerationTuning } from '../types'
import { createChallengeInstance } from './score'

export function pairKey(idA: string, idB: string): string {
  return [idA, idB].sort().join('|')
}

type ScoredPair = {
  a: Exercise
  b: Exercise
  priority: number
  key: string
}

/**
 * Picks two enabled exercises with variety: prefer different areas, avoid the
 * previous pair key, reroll excludes previous exercise ids when possible.
 */
export function generateChallengePair(
  exercises: Exercise[],
  options: {
    lastPairKey: string | null
    excludeExerciseIds: string[]
  },
  tuning?: GenerationTuning,
): { pair: [ChallengeInstance, ChallengeInstance]; pairKey: string } | null {
  const pool = exercises.filter((e) => e.enabled)
  if (pool.length < 2) return null

  const exclude = new Set(options.excludeExerciseIds)
  const scored: ScoredPair[] = []

  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      const a = pool[i]
      const b = pool[j]
      const key = pairKey(a.id, b.id)
      if (key === options.lastPairKey) continue

      let priority = 0
      if (a.area !== b.area) priority += 4
      const aEx = exclude.has(a.id)
      const bEx = exclude.has(b.id)
      if (!aEx && !bEx) priority += 3
      else if (!aEx || !bEx) priority += 1

      if (tuning) {
        const areaToGroup = (area: Exercise['area']) => {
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

        const wA = tuning.muscleWeights[areaToGroup(a.area)]
        const wB = tuning.muscleWeights[areaToGroup(b.area)]
        // Bias only by *delta* from baseline (all weights start at 1).
        priority += (wA + wB - 2) * 1.25
      }

      scored.push({ a, b, priority, key })
    }
  }

  const pickFrom = (list: ScoredPair[]) => {
    if (list.length === 0) return null
    const maxP = Math.max(...list.map((s) => s.priority))
    const top = list.filter((s) => s.priority === maxP)
    return top[Math.floor(Math.random() * top.length)]
  }

  let chosen = pickFrom(scored)

  if (!chosen) {
    const relaxed: ScoredPair[] = []
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const a = pool[i]
        const b = pool[j]
        const key = pairKey(a.id, b.id)
        if (key === options.lastPairKey) continue
        let priority = 0
        if (a.area !== b.area) priority += 2
        relaxed.push({ a, b, priority, key })
      }
    }
    chosen = pickFrom(relaxed)
  }

  if (!chosen) {
    const a = pool[0]
    const b = pool[1]
    const key = pairKey(a.id, b.id)
    return {
      pair: [
        createChallengeInstance(a, tuning?.difficultyShift),
        createChallengeInstance(b, tuning?.difficultyShift),
      ],
      pairKey: key,
    }
  }

  return {
    pair: [
      createChallengeInstance(chosen.a, tuning?.difficultyShift),
      createChallengeInstance(chosen.b, tuning?.difficultyShift),
    ],
    pairKey: chosen.key,
  }
}
