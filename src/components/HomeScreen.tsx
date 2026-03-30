import { useEffect, useRef, useState } from 'react'
import { useFitness } from '../context/FitnessContext'
import {
  EXERCISE_FEELING_PRESETS,
  QUICK_FEELING_EMOJIS,
} from '../data/exerciseFeelings'
import { ProgressPath } from './ProgressPath'

type Props = {
  onGoToHeatmap: () => void
}

/** Delay before pop + count-up (after +Δ float appears). */
const REWARD_POP_DELAY_MS = 450
/** Duration of numeric count from previousTotal → newTotal. */
const REWARD_COUNT_MS = 450
/** Extra time after count before clearing context event. */
const REWARD_TAIL_MS = 180
/** Let node/path unlock feedback finish before score reward starts. */
const NODE_FEEDBACK_LEAD_MS = 560
const POST_COMPLETE_FEELING_DELAY_MS =
  NODE_FEEDBACK_LEAD_MS + REWARD_POP_DELAY_MS + REWARD_COUNT_MS + REWARD_TAIL_MS + 120

export function HomeScreen({ onGoToHeatmap }: Props) {
  const {
    currentRoundTarget,
    pathProgress,
    totalScore,
    scoreRewardEvent,
    clearScoreRewardEvent,
    completedCount,
    completedHistory,
    customFeelingLabelsByExercise,
    hasActiveChallengePair,
    openChallengeModal,
    startNewChallenge,
    saveCompletedChallengeFeeling,
    addCustomFeelingLabel,
    roundCompletionPhase,
    notifyHeatmapUnlockedClicked,
    startNewRoundAfterReview,
    isInteractionLocked,
    setInteractionLocked,
  } = useFitness()

  /** Shown in the Score stat; animates separately from context total during reward. */
  const [displayedScore, setDisplayedScore] = useState(totalScore)
  /** Pop + glow on the number; starts after REWARD_POP_DELAY_MS. */
  const [showScorePop, setShowScorePop] = useState(false)
  /** +Δ float should appear only after node progression feedback. */
  const [showRewardFloat, setShowRewardFloat] = useState(false)
  const [feelingRecordId, setFeelingRecordId] = useState<string | null>(null)
  const [selectedEmoji, setSelectedEmoji] = useState<string | null>(null)
  const [selectedFeelingLabels, setSelectedFeelingLabels] = useState<string[]>([])
  const [customLabelInput, setCustomLabelInput] = useState('')
  const [nodeDetailsIndex, setNodeDetailsIndex] = useState<number | null>(null)
  const countRafRef = useRef<number | null>(null)
  const prevCompletedCountRef = useRef(completedHistory.length)
  const feelingTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (!scoreRewardEvent) {
      setDisplayedScore(totalScore)
      setShowRewardFloat(false)
    }
  }, [totalScore, scoreRewardEvent])

  useEffect(() => {
    if (!scoreRewardEvent) return

    const ev = scoreRewardEvent
    let cancelled = false
    countRafRef.current = null

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    setDisplayedScore(ev.previousTotal)
    setShowScorePop(false)
    setShowRewardFloat(false)

    if (reduced) {
      const tLead = window.setTimeout(() => {
        if (cancelled) return
        setShowRewardFloat(true)
        setDisplayedScore(ev.newTotal)
        setShowScorePop(true)
      }, 140)
      const t = window.setTimeout(() => {
        setShowRewardFloat(false)
        setShowScorePop(false)
        clearScoreRewardEvent()
      }, 490)
      return () => {
        cancelled = true
        window.clearTimeout(tLead)
        window.clearTimeout(t)
      }
    }

    const tFloat = window.setTimeout(() => {
      if (cancelled) return
      setShowRewardFloat(true)
    }, NODE_FEEDBACK_LEAD_MS)

    const tPop = window.setTimeout(() => {
      if (cancelled) return
      setShowScorePop(true)
      const start = performance.now()
      const from = ev.previousTotal
      const to = ev.newTotal
      const easeOutQuad = (t: number) => 1 - (1 - t) * (1 - t)

      const tick = (now: number) => {
        if (cancelled) return
        const u = Math.min(1, (now - start) / REWARD_COUNT_MS)
        const eased = easeOutQuad(u)
        const v = from + (to - from) * eased
        setDisplayedScore(Math.round(v))
        if (u < 1) {
          countRafRef.current = requestAnimationFrame(tick)
        } else {
          setDisplayedScore(to)
          countRafRef.current = null
        }
      }
      countRafRef.current = requestAnimationFrame(tick)
    }, NODE_FEEDBACK_LEAD_MS + REWARD_POP_DELAY_MS)

    const tClear = window.setTimeout(() => {
      if (cancelled) return
      setShowRewardFloat(false)
      setShowScorePop(false)
      clearScoreRewardEvent()
    }, NODE_FEEDBACK_LEAD_MS + REWARD_POP_DELAY_MS + REWARD_COUNT_MS + REWARD_TAIL_MS)

    return () => {
      cancelled = true
      window.clearTimeout(tFloat)
      window.clearTimeout(tPop)
      window.clearTimeout(tClear)
      if (countRafRef.current !== null) {
        cancelAnimationFrame(countRafRef.current)
        countRafRef.current = null
      }
    }
  }, [scoreRewardEvent, clearScoreRewardEvent])

  useEffect(() => {
    const prevCount = prevCompletedCountRef.current
    const nextCount = completedHistory.length

    if (nextCount < prevCount && feelingTimerRef.current !== null) {
      window.clearTimeout(feelingTimerRef.current)
      feelingTimerRef.current = null
      setInteractionLocked(false)
    }

    if (nextCount > prevCount) {
      const last = completedHistory[nextCount - 1]
      if (last && !last.feelingSubmitted) {
        // Start the interaction lock immediately when the post-challenge feeling step begins.
        // This prevents clicks in the gap between challenge completion animations and the feeling modal mount.
        setInteractionLocked(true)
        if (feelingTimerRef.current !== null) {
          window.clearTimeout(feelingTimerRef.current)
        }
        feelingTimerRef.current = window.setTimeout(() => {
          setFeelingRecordId(last.id)
          setSelectedEmoji(null)
          setSelectedFeelingLabels([])
          setCustomLabelInput('')
          feelingTimerRef.current = null
        }, POST_COMPLETE_FEELING_DELAY_MS)
      }
    }

    prevCompletedCountRef.current = nextCount
  }, [completedHistory])

  useEffect(
    () => () => {
      if (feelingTimerRef.current !== null) {
        window.clearTimeout(feelingTimerRef.current)
      }
    },
    [],
  )

  const onPrimaryChallenge = () => {
    if (hasActiveChallengePair) openChallengeModal()
    else startNewChallenge()
  }

  const onHeatmapUnlocked = () => {
    notifyHeatmapUnlockedClicked()
    onGoToHeatmap()
  }

  const awaitingHeatmapUnlock = roundCompletionPhase === 'awaiting_heatmap_unlock'
  const heatmapReadyForNewRound = roundCompletionPhase === 'heatmap_ready'

  const rewardFloatActive = Boolean(scoreRewardEvent) && showRewardFloat
  const feelingRecord =
    feelingRecordId != null
      ? completedHistory.find((r) => r.id === feelingRecordId) ?? null
      : null
  const feelingOptions =
    feelingRecord != null
      ? [
          ...(EXERCISE_FEELING_PRESETS[feelingRecord.exerciseId] ?? []),
          ...(customFeelingLabelsByExercise[feelingRecord.exerciseId] ?? []),
        ]
      : []
  const canSaveFeeling = selectedEmoji !== null
  const nodeRecord =
    nodeDetailsIndex != null ? completedHistory[nodeDetailsIndex] ?? null : null

  const toggleFeelingLabel = (label: string) => {
    setSelectedFeelingLabels((prev) =>
      prev.includes(label) ? prev.filter((v) => v !== label) : [...prev, label],
    )
  }

  const saveFeeling = () => {
    if (!feelingRecordId || !canSaveFeeling) return
    saveCompletedChallengeFeeling(feelingRecordId, {
      emoji: selectedEmoji,
      labels: selectedFeelingLabels,
    })
    setInteractionLocked(false)
    setFeelingRecordId(null)
    setSelectedEmoji(null)
    setSelectedFeelingLabels([])
    setCustomLabelInput('')
  }

  const homeContentClassName = `home-content${
    isInteractionLocked ? ' home-content--interaction-locked' : ''
  }`

  return (
    <div className="screen home-screen">
      <div className={homeContentClassName}>
      <header className="screen-header home-hero">
        <p className="eyebrow">Micro-fitness</p>
        <h1>Just one move.</h1>
        <p className="screen-sub">
        Get a quick challenge. Finish it, score points, and light up your micro-fitness path!
        </p>
      </header>

      <div className="stats-row">
        <div className="stat-card stat-card--score">
          <span className="stat-label">Score</span>
          <div className="stat-score-wrap">
            <span
              className={`stat-value${showScorePop ? ' stat-value--reward' : ''}`}
              aria-live="polite"
            >
              {displayedScore}
            </span>
            {rewardFloatActive && scoreRewardEvent && (
              <span
                className="score-reward-float"
                aria-hidden
                key={scoreRewardEvent.token}
              >
                +{scoreRewardEvent.delta}
              </span>
            )}
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-label">Completed</span>
          <span className="stat-value">
            {completedCount}/{currentRoundTarget}
          </span>
        </div>
      </div>

      <ProgressPath
        total={currentRoundTarget}
        completed={pathProgress}
        onDoneNodeClick={(index) => {
          if (isInteractionLocked) return
          setNodeDetailsIndex(index)
        }}
      />

      {awaitingHeatmapUnlock ? (
        <div className="round-complete-block">
          <div className="round-complete-banner" role="status">
            <span className="round-complete-title">Round complete!</span>
            <span className="round-complete-sub">
              Your personal analysis is ready to review.
            </span>
          </div>
          <button
            type="button"
            className="btn btn-challenge-primary btn-challenge-primary--complete"
            onClick={onHeatmapUnlocked}
            disabled={isInteractionLocked}
          >
            Your Personal Analysis Unlocked
          </button>
        </div>
      ) : heatmapReadyForNewRound ? (
        <div className="round-complete-block">
          <button
            type="button"
            className="btn btn-primary btn-large btn-glow primary-cta"
            onClick={startNewRoundAfterReview}
            disabled={isInteractionLocked}
          >
            Start a new Round
          </button>
        </div>
      ) : (

        <button
          type="button"
          className="btn btn-primary btn-large btn-glow primary-cta"
          onClick={onPrimaryChallenge}
          disabled={isInteractionLocked}
        >
          {hasActiveChallengePair ? 'Continue Challenge' : 'Get Challenge'}
        </button>
      )}

      {nodeRecord && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card node-details-modal">
            <div className="modal-header">
              <h2 className="node-details-exercise">{nodeRecord.label}</h2>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setNodeDetailsIndex(null)}
                aria-label="Close node details"
              >
                ×
              </button>
            </div>
            <div className="node-details-cluster">
              <div className="node-details-col node-details-col--emoji">
                <div className="node-details-emoji">{nodeRecord.feelingEmoji ?? '—'}</div>
              </div>
              <div className="node-details-col node-details-col--labels">
                {nodeRecord.feelingLabels.length > 0 ? (
                  <div className="node-details-label-list">
                    {nodeRecord.feelingLabels.map((label, idx) => (
                      <span key={`${label}-${idx}`} className="node-details-bubble">
                        {label}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="node-details-empty">No extra details were added here.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      </div>

      {feelingRecord && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card feeling-modal">
            <div className="modal-header">
              <h2>How did that feel?</h2>
            </div>
            <p className="feeling-modal-sub">{feelingRecord.label}</p>
            <div className="feeling-emoji-row">
              {QUICK_FEELING_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`feeling-emoji-btn${selectedEmoji === emoji ? ' active' : ''}`}
                  onClick={() => setSelectedEmoji((prev) => (prev === emoji ? null : emoji))}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div className="feeling-labels-grid">
              {feelingOptions.map((label) => (
                <button
                  key={label}
                  type="button"
                  className={`feeling-chip${
                    selectedFeelingLabels.includes(label) ? ' active' : ''
                  }`}
                  onClick={() => toggleFeelingLabel(label)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="feeling-custom-row">
              <input
                value={customLabelInput}
                onChange={(e) => setCustomLabelInput(e.target.value)}
                className="feeling-custom-input"
                placeholder="+ your own label"
              />
              <button
                type="button"
                className="btn btn-outline btn-bubble"
                onClick={() => {
                  if (!feelingRecord) return
                  const label = customLabelInput.trim()
                  if (!label) return
                  addCustomFeelingLabel(feelingRecord.exerciseId, label)
                  setSelectedFeelingLabels((prev) =>
                    prev.includes(label) ? prev : [...prev, label],
                  )
                  setCustomLabelInput('')
                }}
              >
                Add
              </button>
            </div>
            <div className="feeling-actions">
              <button
                type="button"
                className="btn btn-challenge-primary"
                disabled={!canSaveFeeling}
                onClick={saveFeeling}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
