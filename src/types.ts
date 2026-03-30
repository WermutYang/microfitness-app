export type BodyAreaId =
  | 'legs-hip'
  | 'core'
  | 'chest'
  | 'arms'
  | 'shoulders'
  | 'back'
  | 'heart'

export type ExerciseMode = 'Reps' | 'Duration'

export type ExerciseBase = {
  id: string
  name: string
  area: BodyAreaId
  baseScore: number
  enabled: boolean
}

export type ExerciseReps = ExerciseBase & {
  mode: 'Reps'
  minReps: number
  maxReps: number
}

export type ExerciseDuration = ExerciseBase & {
  mode: 'Duration'
  minDuration: number
  maxDuration: number
}

export type Exercise = ExerciseReps | ExerciseDuration

export type ChallengeInstance = {
  instanceId: string
  exerciseId: string
  exerciseName: string
  mode: ExerciseMode
  area: BodyAreaId
  label: string
  value: number
  finalScore: number
}

/** Frozen duration progress when the user dismisses the modal after the real timer started. */
export type DurationSuspendedSnapshot = {
  instanceId: string
  exerciseId: string
  remainingSec: number
}

export type CompletedRecord = {
  id: string
  exerciseId: string
  label: string
  area: BodyAreaId
  finalScore: number
  at: number
  feelingEmoji: string | null
  feelingLabels: string[]
  /** True once the user either saved feedback or explicitly skipped it. */
  feelingSubmitted: boolean
  /** True only when the user provided an emoji (and optional labels). */
  feelingProvided: boolean
}

export type GenerationTuning = {
  muscleWeights: {
    core: number
    legs: number
    upper: number
    cardio: number
    fullBody: number
  }
  difficultyShift: {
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
}

export type RoundInsightSuggestionType =
  | 'increase core difficulty'
  | 'reduce core difficulty'
  | 'add more leg exercises'
  | 'reduce leg emphasis'
  | 'increase upper-body difficulty'
  | 'reduce upper-body difficulty'

export type RoundInsight = {
  hook: string
  highlights: string[]
  suggestion: {
    text: string
    type: RoundInsightSuggestionType
  }
  extended: string
}

export type AreaGroupUiState = 'enabled' | 'disabled' | 'partial'

/** Phase after filling the path; reset only after explicit "Start a new Round". */
export type RoundCompletionPhase =
  | 'none'
  /** Path full and final feeling submitted; show Round Complete + Personal Analysis CTA. */
  | 'awaiting_heatmap_unlock'
  /** User opened heatmap from CTA; show Start a new Round; data intact until reset. */
  | 'heatmap_ready'

export type CompletedRoundSnapshot = {
  id: string
  startedAt: number
  endedAt: number
  /** Calendar days spanned (ceil), minimum 1. */
  daysInRound: number
  totalScore: number
  /** Challenges completed in the round. */
  completedCount: number
  /** Path node target for this round (e.g. 7, 14, 21). */
  targetNodes: number
  areaScores: Record<BodyAreaId, number>
}
