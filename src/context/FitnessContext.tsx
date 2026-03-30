import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  BodyAreaId,
  ChallengeInstance,
  CompletedRecord,
  CompletedRoundSnapshot,
  GenerationTuning,
  DurationSuspendedSnapshot,
  Exercise,
  RoundInsight,
  RoundInsightSuggestionType,
  RoundCompletionPhase,
} from '../types'
import { MOCK_EXERCISES } from '../data/exercises'
import { ALL_AREA_IDS } from '../data/areas'
import {
  generateChallengePair,
  pairKey,
} from '../utils/challengeGenerator'
import { daysInRoundSpan } from '../utils/roundSnapshot'
import { currentRoundTarget } from '../config/round'
import { generateRoundInsight } from '../utils/generateRoundInsight'

const MAX_REROLLS_PER_MODAL = 2

function emptyAreaScores(): Record<BodyAreaId, number> {
  return Object.fromEntries(ALL_AREA_IDS.map((id) => [id, 0])) as Record<
    BodyAreaId,
    number
  >
}

type FitnessContextValue = {
  exercises: Exercise[]
  /** Path nodes required to complete the current round (config-driven). */
  currentRoundTarget: number
  pathProgress: number
  heatmapUnlocked: boolean
  /** Heatmap is always accessible and live from round start. */
  canViewHeatmap: boolean
  /** True while post-challenge feeling step is active (invisible interaction lock). */
  isInteractionLocked: boolean
  setInteractionLocked: (locked: boolean) => void
  totalScore: number
  /** Set when a challenge completes; HomeScreen consumes for score reward animation. */
  scoreRewardEvent: {
    delta: number
    token: number
    previousTotal: number
    newTotal: number
  } | null
  clearScoreRewardEvent: () => void
  completedCount: number
  areaScores: Record<BodyAreaId, number>
  completedHistory: CompletedRecord[]
  customFeelingLabelsByExercise: Record<string, string[]>
  challengeOpen: boolean
  /** Persisted until complete, reroll, or give-up; not cleared when modal closes. */
  currentPair: ChallengeInstance[] | null
  /** When set, reopening the modal restores a paused duration timer with this remaining time. */
  durationSuspended: DurationSuspendedSnapshot | null
  suspendDurationSnapshot: (snapshot: DurationSuspendedSnapshot | null) => void
  hasActiveChallengePair: boolean
  activeExerciseId: string | null
  rerollCount: number
  canReroll: boolean
  /** Opens modal only; does not generate a pair. */
  openChallengeModal: () => void
  /** Generates a new pair (Get Challenge) and opens the modal. */
  startNewChallenge: () => void
  closeChallengeModal: () => void
  giveUpChallenge: () => void
  startChallenge: (exerciseId: string) => void
  completeActiveChallenge: () => void
  saveCompletedChallengeFeeling: (
    recordId: string,
    feeling: { emoji: string | null; labels: string[] },
  ) => void
  addCustomFeelingLabel: (exerciseId: string, label: string) => void
  rerollPair: () => void
  disableExercisePermanently: (exerciseId: string) => void
  setExerciseEnabled: (exerciseId: string, enabled: boolean) => void
  setAreaAllEnabled: (area: BodyAreaId, enabled: boolean) => void
  roundCompletionPhase: RoundCompletionPhase
  /** After Round Complete: user tapped Personal Analysis CTA; next home shows Start new Round. */
  notifyHeatmapUnlockedClicked: () => void
  /** Append snapshot to history and reset for the next round (only after heatmap_ready). */
  startNewRoundAfterReview: () => void
  completedRounds: CompletedRoundSnapshot[]
  generationTuning: GenerationTuning
  roundInsight: RoundInsight | null
  roundInsightStatus: 'in_progress' | 'completed'
  roundInsightConfirmation: string | null
  /** True while the confirmation toast is playing its exit (float + fade) animation. */
  roundInsightToastExiting: boolean
  applyRoundInsightSuggestion: (type: RoundInsightSuggestionType) => void
}

const FitnessContext = createContext<FitnessContextValue | null>(null)

export function FitnessProvider({ children }: { children: ReactNode }) {
  const [exercises, setExercises] = useState<Exercise[]>(() =>
    MOCK_EXERCISES.map((e) => ({ ...e })),
  )
  const [pathProgress, setPathProgress] = useState(0)
  const [totalScore, setTotalScore] = useState(0)
  const [areaScores, setAreaScores] = useState<Record<BodyAreaId, number>>(
    emptyAreaScores,
  )
  const [completedHistory, setCompletedHistory] = useState<CompletedRecord[]>(
    [],
  )
  const [customFeelingLabelsByExercise, setCustomFeelingLabelsByExercise] =
    useState<Record<string, string[]>>({})
  const [isInteractionLocked, setInteractionLocked] = useState(false)
  const [challengeOpen, setChallengeOpen] = useState(false)
  const [currentPair, setCurrentPair] = useState<ChallengeInstance[] | null>(
    null,
  )
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null)
  const [lastPairKey, setLastPairKey] = useState<string | null>(null)
  const [rerollCount, setRerollCount] = useState(0)
  const [roundCompletionPhase, setRoundCompletionPhase] =
    useState<RoundCompletionPhase>('none')

  const [roundInsightPending, setRoundInsightPending] = useState(false)
  const [roundInsight, setRoundInsight] = useState<RoundInsight | null>(null)
  const [roundInsightStatus, setRoundInsightStatus] = useState<
    'in_progress' | 'completed'
  >('in_progress')
  const [roundInsightConfirmation, setRoundInsightConfirmation] = useState<
    string | null
  >(null)
  const [roundInsightToastExiting, setRoundInsightToastExiting] = useState(false)

  const [generationTuning, setGenerationTuning] = useState<GenerationTuning>({
    muscleWeights: {
      core: 1,
      legs: 1,
      upper: 1,
      cardio: 1,
      fullBody: 1,
    },
    difficultyShift: {
      repsByGroup: {
        core: 0,
        legs: 0,
        upper: 0,
        cardio: 0,
        fullBody: 0,
      },
      durationByGroup: {
        core: 0,
        legs: 0,
        upper: 0,
        cardio: 0,
        fullBody: 0,
      },
    },
  })
  const [currentRoundStartedAt, setCurrentRoundStartedAt] = useState<
    number | null
  >(null)
  const [currentRoundEndedAt, setCurrentRoundEndedAt] = useState<number | null>(
    null,
  )
  const [completedRounds, setCompletedRounds] = useState<CompletedRoundSnapshot[]>(
    [],
  )
  const [durationSuspended, setDurationSuspended] =
    useState<DurationSuspendedSnapshot | null>(null)
  const scoreRewardTokenRef = useRef(0)
  const roundInsightToastVisibleTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null)
  const roundInsightToastExitTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null)

  const clearRoundInsightToastTimers = useCallback(() => {
    if (roundInsightToastVisibleTimerRef.current) {
      clearTimeout(roundInsightToastVisibleTimerRef.current)
      roundInsightToastVisibleTimerRef.current = null
    }
    if (roundInsightToastExitTimerRef.current) {
      clearTimeout(roundInsightToastExitTimerRef.current)
      roundInsightToastExitTimerRef.current = null
    }
  }, [])

  useEffect(
    () => () => {
      clearRoundInsightToastTimers()
    },
    [clearRoundInsightToastTimers],
  )
  const [scoreRewardEvent, setScoreRewardEvent] = useState<{
    delta: number
    token: number
    previousTotal: number
    newTotal: number
  } | null>(null)
  const startNewRoundInFlightRef = useRef(false)

  const heatmapUnlocked = true
  const completedCount = completedHistory.length

  const canViewHeatmap = true

  const applyPair = useCallback(
    (
      nextExercises: Exercise[],
      opts: { lastPairKey: string | null; excludeExerciseIds: string[] },
    ) => {
      const result = generateChallengePair(nextExercises, opts, generationTuning)
      if (result) {
        setCurrentPair([result.pair[0], result.pair[1]])
        setLastPairKey(result.pairKey)
      } else {
        setCurrentPair(null)
      }
    },
    [generationTuning],
  )

  const openChallengeModal = useCallback(() => {
    setChallengeOpen(true)
  }, [])

  const suspendDurationSnapshot = useCallback(
    (snapshot: DurationSuspendedSnapshot | null) => {
      setDurationSuspended(snapshot)
    },
    [],
  )

  const clearScoreRewardEvent = useCallback(() => {
    setScoreRewardEvent(null)
  }, [])

  const notifyHeatmapUnlockedClicked = useCallback(() => {
    setRoundCompletionPhase((phase) =>
      phase === 'awaiting_heatmap_unlock' ? 'heatmap_ready' : phase,
    )
  }, [])

  const startNewRoundAfterReview = useCallback(() => {
    if (roundCompletionPhase !== 'heatmap_ready') return
    if (startNewRoundInFlightRef.current) return
    startNewRoundInFlightRef.current = true

    try {
      const started = currentRoundStartedAt ?? Date.now()
      const ended = currentRoundEndedAt ?? Date.now()
      const snapshot: CompletedRoundSnapshot = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `round-${ended}`,
        startedAt: started,
        endedAt: ended,
        daysInRound: daysInRoundSpan(started, ended),
        totalScore,
        completedCount: completedHistory.length,
        targetNodes: currentRoundTarget,
        areaScores: { ...areaScores },
      }

      setCompletedRounds((prev) => [...prev, snapshot])
      setPathProgress(0)
      setTotalScore(0)
      setAreaScores(emptyAreaScores())
      setCompletedHistory([])
      setCurrentPair(null)
      setActiveExerciseId(null)
      setRerollCount(0)
      setDurationSuspended(null)
      setChallengeOpen(false)
      setLastPairKey(null)
      setCurrentRoundEndedAt(null)
      setCurrentRoundStartedAt(Date.now())
      setRoundInsightPending(false)
      setRoundInsightStatus('in_progress')
      setRoundInsight(null)
      clearRoundInsightToastTimers()
      setRoundInsightConfirmation(null)
      setRoundInsightToastExiting(false)
      setRoundCompletionPhase('none')
    } finally {
      queueMicrotask(() => {
        startNewRoundInFlightRef.current = false
      })
    }
  }, [
    roundCompletionPhase,
    currentRoundStartedAt,
    currentRoundEndedAt,
    totalScore,
    areaScores,
    completedHistory.length,
    clearRoundInsightToastTimers,
  ])

  const startNewChallenge = useCallback(() => {
    if (
      pathProgress >= currentRoundTarget ||
      roundCompletionPhase !== 'none'
    ) {
      return
    }
    setDurationSuspended(null)
    setActiveExerciseId(null)
    setRerollCount(0)
    applyPair(exercises, {
      lastPairKey,
      excludeExerciseIds: [],
    })
    setChallengeOpen(true)
  }, [
    exercises,
    lastPairKey,
    applyPair,
    pathProgress,
    roundCompletionPhase,
    currentRoundTarget,
  ])

  const closeChallengeModal = useCallback(() => {
    setChallengeOpen(false)
  }, [])

  const giveUpChallenge = useCallback(() => {
    if (!currentPair || currentPair.length < 2) return
    const key = pairKey(currentPair[0].exerciseId, currentPair[1].exerciseId)
    setLastPairKey(key)
    setCurrentPair(null)
    setActiveExerciseId(null)
    setRerollCount(0)
    setDurationSuspended(null)
    setChallengeOpen(false)
  }, [currentPair])

  const startChallenge = useCallback(
    (exerciseId: string) => {
      const ex = exercises.find((e) => e.id === exerciseId)
      if (!ex?.enabled) return
      setActiveExerciseId(exerciseId)
    },
    [exercises],
  )

  const completeActiveChallenge = useCallback(() => {
    if (!activeExerciseId || !currentPair) return
    const instance = currentPair.find((c) => c.exerciseId === activeExerciseId)
    if (!instance) return
    const ex = exercises.find((e) => e.id === instance.exerciseId)
    if (!ex?.enabled) return

    setDurationSuspended(null)

    setPathProgress((p) => {
      if (p === 0) {
        queueMicrotask(() =>
          setCurrentRoundStartedAt((prev) => prev ?? Date.now()),
        )
      }
      const next = Math.min(currentRoundTarget, p + 1)
      if (next === currentRoundTarget) {
        const ended = Date.now()
        queueMicrotask(() => {
          setCurrentRoundEndedAt(ended)
        })
        /** Round-complete / analysis-unlocked UI: set in saveCompletedChallengeFeeling once the
         * final feeling is submitted (after score + feeling flow). */
        queueMicrotask(() => {
          setRoundInsightPending(true)
          setRoundInsightStatus('in_progress')
          setRoundInsight(null)
          clearRoundInsightToastTimers()
          setRoundInsightConfirmation(null)
          setRoundInsightToastExiting(false)
        })
      }
      return next
    })
    setTotalScore((s) => {
      const next = s + instance.finalScore
      scoreRewardTokenRef.current += 1
      setScoreRewardEvent({
        delta: instance.finalScore,
        token: scoreRewardTokenRef.current,
        previousTotal: s,
        newTotal: next,
      })
      return next
    })
    setAreaScores((prev) => ({
      ...prev,
      [instance.area]: (prev[instance.area] ?? 0) + instance.finalScore,
    }))
    const record: CompletedRecord = {
      id: instance.instanceId,
      exerciseId: instance.exerciseId,
      label: instance.label,
      area: instance.area,
      finalScore: instance.finalScore,
      at: Date.now(),
      feelingEmoji: null,
      feelingLabels: [],
      feelingSubmitted: false,
      feelingProvided: false,
    }
    setCompletedHistory((h) => [...h, record])
    setChallengeOpen(false)
    setCurrentPair(null)
    setActiveExerciseId(null)
  }, [
    activeExerciseId,
    currentPair,
    exercises,
    currentRoundTarget,
    clearRoundInsightToastTimers,
  ])

  const saveCompletedChallengeFeeling = useCallback(
    (recordId: string, feeling: { emoji: string | null; labels: string[] }) => {
      const cleanLabels = feeling.labels
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
      const feelingProvided = Boolean(feeling.emoji) || cleanLabels.length > 0
      setCompletedHistory((prev) => {
        const next = prev.map((r) =>
          r.id === recordId
            ? {
                ...r,
                feelingEmoji: feeling.emoji,
                feelingLabels: cleanLabels,
                feelingSubmitted: true,
                feelingProvided,
              }
            : r,
        )
        const roundFeelingsComplete =
          next.length === currentRoundTarget &&
          next.every((r) => r.feelingSubmitted)
        if (roundFeelingsComplete) {
          queueMicrotask(() => {
            setRoundCompletionPhase('awaiting_heatmap_unlock')
          })
        }
        return next
      })
    },
    [currentRoundTarget],
  )

  // Generate the round insight only after the user submitted (or skipped)
  // feedback for every node in the completed round.
  useEffect(() => {
    if (!roundInsightPending) return
    if (completedHistory.length !== currentRoundTarget) return
    if (completedHistory.some((r) => !r.feelingSubmitted)) return
    if (roundInsight) return

    const roundData = {
      exercises: completedHistory.map((r) => ({
        exerciseId: r.exerciseId,
        name: r.label,
        area: r.area,
      })),
      feedback: completedHistory.map((r) => ({
        emoji: r.feelingEmoji,
        labels: r.feelingLabels,
          provided: r.feelingProvided,
      })),
      history: completedRounds,
    }

    const insight = generateRoundInsight(roundData)
    setRoundInsight(insight)
    setRoundInsightStatus('completed')
    setRoundInsightPending(false)
  }, [
    roundInsightPending,
    completedHistory,
    currentRoundTarget,
    roundInsight,
    completedRounds,
  ])

  const addCustomFeelingLabel = useCallback((exerciseId: string, label: string) => {
    const cleaned = label.trim()
    if (!cleaned) return
    setCustomFeelingLabelsByExercise((prev) => {
      const existing = prev[exerciseId] ?? []
      if (existing.some((l) => l.toLowerCase() === cleaned.toLowerCase())) {
        return prev
      }
      return { ...prev, [exerciseId]: [...existing, cleaned] }
    })
  }, [])

  const applyRoundInsightSuggestion = useCallback(
    (type: RoundInsightSuggestionType) => {
      clearRoundInsightToastTimers()
      setRoundInsightToastExiting(false)

      const clamp = (n: number, min: number, max: number) =>
        Math.min(max, Math.max(min, n))

      let toast: string = null as unknown as string

      setGenerationTuning((prev) => {
        const next: GenerationTuning = {
          ...prev,
          muscleWeights: { ...prev.muscleWeights },
          difficultyShift: {
            repsByGroup: { ...prev.difficultyShift.repsByGroup },
            durationByGroup: { ...prev.difficultyShift.durationByGroup },
          },
        }

        switch (type) {
          case 'increase core difficulty': {
            next.muscleWeights.core = clamp(next.muscleWeights.core + 0.15, 0.3, 2)
            next.difficultyShift.repsByGroup.core = clamp(
              next.difficultyShift.repsByGroup.core + 1,
              -2,
              3,
            )
            next.difficultyShift.durationByGroup.core = clamp(
              next.difficultyShift.durationByGroup.core + 5,
              -20,
              20,
            )
            toast = 'Nice — we’ll push core a bit more next round 💪'
            break
          }
          case 'reduce core difficulty': {
            next.muscleWeights.core = clamp(next.muscleWeights.core - 0.15, 0.3, 2)
            next.difficultyShift.repsByGroup.core = clamp(
              next.difficultyShift.repsByGroup.core - 1,
              -2,
              3,
            )
            next.difficultyShift.durationByGroup.core = clamp(
              next.difficultyShift.durationByGroup.core - 5,
              -20,
              20,
            )
            toast = 'Okay — we’ll keep it lighter and smoother next round 👍'
            break
          }
          case 'add more leg exercises': {
            next.muscleWeights.legs += 0.3
            toast = 'Got it — more leg power coming up next round ✨'
            break
          }
          case 'reduce leg emphasis': {
            next.muscleWeights.legs = clamp(next.muscleWeights.legs - 0.3, 0.3, 2)
            toast = 'Alright — we’ll keep the mix more balanced next round ✨'
            break
          }
          case 'increase upper-body difficulty': {
            next.muscleWeights.upper = clamp(next.muscleWeights.upper + 0.15, 0.3, 2)
            next.difficultyShift.repsByGroup.upper = clamp(
              next.difficultyShift.repsByGroup.upper + 1,
              -2,
              3,
            )
            next.difficultyShift.durationByGroup.upper = clamp(
              next.difficultyShift.durationByGroup.upper + 5,
              -20,
              20,
            )
            toast = 'Nice — we’ll push upper-body a bit more next round 💪'
            break
          }
          case 'reduce upper-body difficulty': {
            next.muscleWeights.upper = clamp(next.muscleWeights.upper - 0.15, 0.3, 2)
            next.difficultyShift.repsByGroup.upper = clamp(
              next.difficultyShift.repsByGroup.upper - 1,
              -2,
              3,
            )
            next.difficultyShift.durationByGroup.upper = clamp(
              next.difficultyShift.durationByGroup.upper - 5,
              -20,
              20,
            )
            toast = 'Okay — we’ll keep upper-body lighter and smoother next round 👍'
            break
          }
          default:
            toast = 'Got it.'
            break
        }

        return next
      })

      setRoundInsightStatus('in_progress')
      setRoundInsight(null)
      setRoundInsightPending(false)
      setRoundInsightConfirmation(toast)

      const TOAST_VISIBLE_MS = 2800
      const TOAST_EXIT_ANIM_MS = 900

      roundInsightToastVisibleTimerRef.current = window.setTimeout(() => {
        roundInsightToastVisibleTimerRef.current = null
        setRoundInsightToastExiting(true)
        roundInsightToastExitTimerRef.current = window.setTimeout(() => {
          roundInsightToastExitTimerRef.current = null
          setRoundInsightConfirmation(null)
          setRoundInsightToastExiting(false)
        }, TOAST_EXIT_ANIM_MS)
      }, TOAST_VISIBLE_MS)
    },
    [clearRoundInsightToastTimers],
  )

  const rerollPair = useCallback(() => {
    if (!currentPair || rerollCount >= MAX_REROLLS_PER_MODAL) return
    const excludeIds = currentPair.map((c) => c.exerciseId)
    setRerollCount((c) => c + 1)
    setActiveExerciseId(null)
    setDurationSuspended(null)
    applyPair(exercises, {
      lastPairKey,
      excludeExerciseIds: excludeIds,
    })
  }, [currentPair, rerollCount, exercises, lastPairKey, applyPair])

  const disableExercisePermanently = useCallback(
    (exerciseId: string) => {
      setExercises((prev) =>
        prev.map((e) => (e.id === exerciseId ? { ...e, enabled: false } : e)),
      )
      setActiveExerciseId((active) =>
        active === exerciseId ? null : active,
      )
    },
    [],
  )

  const setExerciseEnabled = useCallback(
    (exerciseId: string, enabled: boolean) => {
      setExercises((prev) =>
        prev.map((e) => (e.id === exerciseId ? { ...e, enabled } : e)),
      )
    },
    [],
  )

  const setAreaAllEnabled = useCallback(
    (area: BodyAreaId, enabled: boolean) => {
      setExercises((prev) =>
        prev.map((e) => (e.area === area ? { ...e, enabled } : e)),
      )
    },
    [],
  )

  const hasActiveChallengePair =
    !!currentPair && currentPair.length >= 2

  const canReroll = rerollCount < MAX_REROLLS_PER_MODAL && !!currentPair

  const value = useMemo(
    () => ({
      exercises,
      currentRoundTarget,
      pathProgress,
      heatmapUnlocked,
      canViewHeatmap,
      isInteractionLocked,
      setInteractionLocked,
      totalScore,
      scoreRewardEvent,
      clearScoreRewardEvent,
      completedCount,
      areaScores,
      completedHistory,
      customFeelingLabelsByExercise,
      challengeOpen,
      currentPair,
      durationSuspended,
      suspendDurationSnapshot,
      hasActiveChallengePair,
      activeExerciseId,
      rerollCount,
      canReroll,
      openChallengeModal,
      startNewChallenge,
      closeChallengeModal,
      giveUpChallenge,
      startChallenge,
      completeActiveChallenge,
      saveCompletedChallengeFeeling,
      addCustomFeelingLabel,
      rerollPair,
      disableExercisePermanently,
      setExerciseEnabled,
      setAreaAllEnabled,
      roundCompletionPhase,
      notifyHeatmapUnlockedClicked,
      startNewRoundAfterReview,
      completedRounds,
      generationTuning,
      roundInsight,
      roundInsightStatus,
      roundInsightConfirmation,
      roundInsightToastExiting,
      applyRoundInsightSuggestion,
    }),
    [
      exercises,
      currentRoundTarget,
      pathProgress,
      heatmapUnlocked,
      canViewHeatmap,
      isInteractionLocked,
      setInteractionLocked,
      totalScore,
      scoreRewardEvent,
      clearScoreRewardEvent,
      completedCount,
      areaScores,
      completedHistory,
      customFeelingLabelsByExercise,
      challengeOpen,
      currentPair,
      durationSuspended,
      suspendDurationSnapshot,
      hasActiveChallengePair,
      activeExerciseId,
      rerollCount,
      canReroll,
      openChallengeModal,
      startNewChallenge,
      closeChallengeModal,
      giveUpChallenge,
      startChallenge,
      completeActiveChallenge,
      saveCompletedChallengeFeeling,
      addCustomFeelingLabel,
      rerollPair,
      disableExercisePermanently,
      setExerciseEnabled,
      setAreaAllEnabled,
      roundCompletionPhase,
      notifyHeatmapUnlockedClicked,
      startNewRoundAfterReview,
      completedRounds,
      generationTuning,
      roundInsight,
      roundInsightStatus,
      roundInsightConfirmation,
      roundInsightToastExiting,
      applyRoundInsightSuggestion,
    ],
  )

  return (
    <FitnessContext.Provider value={value}>{children}</FitnessContext.Provider>
  )
}

export function useFitness() {
  const ctx = useContext(FitnessContext)
  if (!ctx) throw new Error('useFitness must be used within FitnessProvider')
  return ctx
}
