import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useFitness } from '../context/FitnessContext'
import type { DurationSuspendedSnapshot } from '../types'
import { AreaIcon } from './AreaIcon'

const MAX_REROLLS_PER_MODAL = 2
const PRE_START_COUNTDOWN_SEC = 3

export function ChallengeModal() {
  const {
    challengeOpen,
    closeChallengeModal,
    durationSuspended,
    suspendDurationSnapshot,
    currentPair,
    exercises,
    activeExerciseId,
    startChallenge,
    completeActiveChallenge,
    rerollPair,
    giveUpChallenge,
    canReroll,
    rerollCount,
    disableExercisePermanently,
  } = useFitness()

  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(
    null,
  )

  /** Duration exercise: 3 → 2 → 1 before startChallenge runs. */
  const [durationCountdown, setDurationCountdown] = useState<number | null>(
    null,
  )
  const [pendingDurationExerciseId, setPendingDurationExerciseId] = useState<
    string | null
  >(null)

  /** Remaining seconds for active duration challenge (synced to timer). */
  const [durationRemainingSec, setDurationRemainingSec] = useState<number | null>(
    null,
  )
  const [durationPaused, setDurationPaused] = useState(false)
  const durationElapsedAccumRef = useRef(0)
  const durationSegmentStartRef = useRef<number | null>(null)
  const durationAutoCompleteRef = useRef(false)
  const durationRafRef = useRef<number | null>(null)

  const isExerciseBlocked = (exerciseId: string) =>
    !exercises.some((e) => e.id === exerciseId && e.enabled)

  useEffect(() => {
    if (!currentPair) return
    setSelectedExerciseId(null)
    setDurationCountdown(null)
    setPendingDurationExerciseId(null)
    setDurationRemainingSec(null)
    setDurationPaused(false)
    durationElapsedAccumRef.current = 0
    durationSegmentStartRef.current = null
    durationAutoCompleteRef.current = false
  }, [currentPair])

  useEffect(() => {
    if (challengeOpen) return
    setSelectedExerciseId(null)
    setDurationCountdown(null)
    setPendingDurationExerciseId(null)
    if (!durationSuspended) {
      setDurationRemainingSec(null)
      setDurationPaused(false)
      durationElapsedAccumRef.current = 0
      durationSegmentStartRef.current = null
      durationAutoCompleteRef.current = false
    }
  }, [challengeOpen, durationSuspended])

  useEffect(() => {
    if (!selectedExerciseId) return
    const stillEnabled = exercises.some(
      (e) => e.id === selectedExerciseId && e.enabled,
    )
    if (!stillEnabled) setSelectedExerciseId(null)
  }, [exercises, selectedExerciseId])

  const handleDismissModal = useCallback(() => {
    let snapshot: DurationSuspendedSnapshot | null = null
    if (activeExerciseId && currentPair) {
      const inst = currentPair.find((c) => c.exerciseId === activeExerciseId)
      if (inst?.mode === 'Duration') {
        const total = inst.value
        const start = durationSegmentStartRef.current
        const elapsed =
          durationElapsedAccumRef.current +
          (start !== null ? (performance.now() - start) / 1000 : 0)
        snapshot = {
          instanceId: inst.instanceId,
          exerciseId: inst.exerciseId,
          remainingSec: Math.max(0, total - elapsed),
        }
      }
    }
    suspendDurationSnapshot(snapshot)
    closeChallengeModal()
  }, [activeExerciseId, currentPair, suspendDurationSnapshot, closeChallengeModal])

  useLayoutEffect(() => {
    if (!challengeOpen || !durationSuspended || !currentPair) return
    const inst = currentPair.find(
      (c) => c.instanceId === durationSuspended.instanceId,
    )
    if (!inst || inst.mode !== 'Duration') {
      suspendDurationSnapshot(null)
      return
    }
    const total = inst.value
    durationElapsedAccumRef.current = Math.max(
      0,
      total - durationSuspended.remainingSec,
    )
    durationSegmentStartRef.current = null
    setDurationPaused(true)
    setDurationRemainingSec(durationSuspended.remainingSec)
    durationAutoCompleteRef.current = false
    suspendDurationSnapshot(null)
  }, [challengeOpen, durationSuspended, currentPair, suspendDurationSnapshot])

  useEffect(() => {
    if (!challengeOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleDismissModal()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [challengeOpen, handleDismissModal])

  useEffect(() => {
    if (durationCountdown === null || durationCountdown < 1) return
    if (!pendingDurationExerciseId) return

    const timer = window.setTimeout(() => {
      if (durationCountdown === 1) {
        const id = pendingDurationExerciseId
        setDurationCountdown(null)
        setPendingDurationExerciseId(null)
        startChallenge(id)
      } else {
        setDurationCountdown((n) => (n != null && n > 1 ? n - 1 : n))
      }
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [durationCountdown, pendingDurationExerciseId, startChallenge])

  const activeDurationInstanceId = useMemo(() => {
    if (!activeExerciseId || !currentPair) return null
    const inst = currentPair.find((c) => c.exerciseId === activeExerciseId)
    return inst?.mode === 'Duration' ? inst.instanceId : null
  }, [activeExerciseId, currentPair])

  /** Reset duration timer bookkeeping when the active duration instance identity changes. */
  useEffect(() => {
    if (!activeDurationInstanceId) {
      durationElapsedAccumRef.current = 0
      durationSegmentStartRef.current = null
      setDurationPaused(false)
      return
    }
    durationElapsedAccumRef.current = 0
    durationSegmentStartRef.current = null
    setDurationPaused(false)
    durationAutoCompleteRef.current = false
  }, [activeDurationInstanceId])

  /** Duration exercise: rAF loop; supports pause/resume via durationPaused + accum + segment refs. */
  useEffect(() => {
    if (durationRafRef.current !== null) {
      cancelAnimationFrame(durationRafRef.current)
      durationRafRef.current = null
    }

    if (!activeExerciseId || !currentPair) {
      setDurationRemainingSec(null)
      durationAutoCompleteRef.current = false
      return
    }

    const inst = currentPair.find((c) => c.exerciseId === activeExerciseId)
    if (!inst || inst.mode !== 'Duration') {
      setDurationRemainingSec(null)
      durationAutoCompleteRef.current = false
      return
    }

    if (durationPaused) {
      return
    }

    const totalSec = inst.value

    if (durationSegmentStartRef.current === null) {
      durationSegmentStartRef.current = performance.now()
    }

    const tick = () => {
      const start = durationSegmentStartRef.current
      if (start === null) return

      const elapsed =
        durationElapsedAccumRef.current + (performance.now() - start) / 1000
      const remaining = Math.max(0, totalSec - elapsed)
      setDurationRemainingSec(remaining)

      if (remaining <= 0) {
        durationRafRef.current = null
        if (!durationAutoCompleteRef.current) {
          durationAutoCompleteRef.current = true
          completeActiveChallenge()
        }
        return
      }

      durationRafRef.current = requestAnimationFrame(tick)
    }

    setDurationRemainingSec(
      Math.max(
        0,
        totalSec -
          durationElapsedAccumRef.current -
          (durationSegmentStartRef.current !== null
            ? (performance.now() - durationSegmentStartRef.current) / 1000
            : 0),
      ),
    )
    durationRafRef.current = requestAnimationFrame(tick)

    return () => {
      if (durationRafRef.current !== null) {
        cancelAnimationFrame(durationRafRef.current)
        durationRafRef.current = null
      }
    }
  }, [activeExerciseId, currentPair, completeActiveChallenge, durationPaused])

  const handleDurationPause = () => {
    if (durationSegmentStartRef.current === null) return
    durationElapsedAccumRef.current +=
      (performance.now() - durationSegmentStartRef.current) / 1000
    durationSegmentStartRef.current = null
    setDurationPaused(true)
  }

  const handleDurationResume = () => {
    durationSegmentStartRef.current = performance.now()
    setDurationPaused(false)
  }

  const durationCountdownActive =
    durationCountdown !== null && pendingDurationExerciseId !== null
  const sessionActive = !!activeExerciseId || durationCountdownActive
  const focusedExerciseId = activeExerciseId ?? pendingDurationExerciseId ?? null
  const showSingleCardSession =
    focusedExerciseId !== null &&
    (!!activeExerciseId || durationCountdownActive)

  const headerTitle = durationCountdownActive
    ? 'Get ready'
    : activeExerciseId
      ? 'Challenge in progress'
      : 'Pick a challenge'

  if (!challengeOpen) return null

  return (
    <div
      className={`modal-backdrop${
        sessionActive ? ' modal-backdrop--challenge-session' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismissModal()
      }}
    >
      <div
        className={`modal-card challenge-modal${
          sessionActive ? ' challenge-modal--session-active' : ''
        }`}
      >
        <div className="modal-header">
          <h2 id="challenge-title">{headerTitle}</h2>
          <button
            type="button"
            className="btn-icon"
            onClick={handleDismissModal}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {!currentPair || currentPair.length < 2 ? (
          <p className="modal-empty">
            Not enough exercises enabled. Turn some on in Settings.
          </p>
        ) : (
          <>
            <div
              className={`challenge-options${
                showSingleCardSession ? ' challenge-options--focused' : ''
              }`}
            >
              {currentPair.map((c) => {
                const blocked = isExerciseBlocked(c.exerciseId)
                const inProgress = activeExerciseId === c.exerciseId
                const durationPrepActive =
                  pendingDurationExerciseId === c.exerciseId &&
                  durationCountdown !== null

                if (
                  showSingleCardSession &&
                  focusedExerciseId &&
                  c.exerciseId !== focusedExerciseId
                ) {
                  return null
                }

                const isSelected =
                  selectedExerciseId === c.exerciseId && !activeExerciseId
                const isHighlighted =
                  inProgress || isSelected || durationPrepActive
                const canSelect =
                  !blocked && !activeExerciseId && !pendingDurationExerciseId
                const showStart =
                  !blocked &&
                  !activeExerciseId &&
                  !pendingDurationExerciseId &&
                  isSelected
                const showComplete =
                  !blocked && inProgress && c.mode === 'Reps'
                const showDurationControls =
                  inProgress &&
                  c.mode === 'Duration' &&
                  durationRemainingSec !== null &&
                  durationRemainingSec > 0

                const selectCard = () => {
                  if (!canSelect) return
                  setSelectedExerciseId(c.exerciseId)
                }

                const showDurationHud =
                  inProgress &&
                  c.mode === 'Duration' &&
                  durationRemainingSec !== null

                return (
                  <div
                    key={c.instanceId}
                    className={`challenge-option ${
                      isHighlighted ? 'active' : ''
                    } ${
                      inProgress || durationPrepActive
                        ? 'challenge-option--doing'
                        : ''
                    } ${
                      durationPrepActive ? 'challenge-option--countdown-wrap' : ''
                    } ${blocked ? 'challenge-option--blocked' : ''} ${
                      canSelect ? 'challenge-option--selectable' : ''
                    }`}
                    aria-disabled={blocked}
                    aria-label={
                      canSelect
                        ? `${c.label}. Tap to select this challenge.`
                        : undefined
                    }
                    onClick={selectCard}
                  >
                    <p className="challenge-title">{c.label}</p>
                    <div className="challenge-meta-row">
                      <span className="challenge-area" title={c.area}>
                        <AreaIcon area={c.area} title={c.area} />
                      </span>
                      <span className="score-pill">+{c.finalScore} pts</span>
                    </div>
                    {durationPrepActive &&
                      durationCountdown !== null &&
                      pendingDurationExerciseId === c.exerciseId && (
                        <div
                          className="challenge-countdown-overlay"
                          aria-live="polite"
                          aria-atomic="true"
                        >
                          <span
                            key={durationCountdown}
                            className="challenge-countdown-num"
                          >
                            {durationCountdown}
                          </span>
                        </div>
                      )}
                    {showDurationHud && (
                      <div className="challenge-duration-hud">
                        <div
                          className="challenge-duration-bar-wrap"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={c.value}
                          aria-valuenow={Math.max(
                            0,
                            Math.round(durationRemainingSec),
                          )}
                        >
                          <div
                            className="challenge-duration-bar-fill"
                            style={{
                              width: `${Math.min(
                                100,
                                (durationRemainingSec / c.value) * 100,
                              )}%`,
                            }}
                          />
                        </div>
                        <p className="challenge-duration-time" aria-live="polite">
                          {Math.max(0, Math.ceil(durationRemainingSec - 1e-9))}s
                        </p>
                      </div>
                    )}
                    {(showStart || showComplete || showDurationControls) && (
                      <div
                        className="challenge-primary-slot"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {showStart && (
                          <button
                            type="button"
                            className="btn btn-challenge-primary"
                            onClick={() => {
                              if (c.mode === 'Duration') {
                                setPendingDurationExerciseId(c.exerciseId)
                                setDurationCountdown(PRE_START_COUNTDOWN_SEC)
                              } else {
                                startChallenge(c.exerciseId)
                              }
                            }}
                          >
                            Start
                          </button>
                        )}
                        {showComplete && (
                          <button
                            type="button"
                            className="btn btn-challenge-primary btn-challenge-primary--complete"
                            onClick={completeActiveChallenge}
                          >
                            Complete
                          </button>
                        )}
                        {showDurationControls && (
                          <div className="challenge-duration-controls">
                            {durationPaused ? (
                              <button
                                type="button"
                                className="btn-challenge-duration-icon"
                                aria-label="Resume exercise"
                                onClick={handleDurationResume}
                              >
                                <span className="btn-challenge-duration-icon-glyph" aria-hidden>
                                  ▶
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn-challenge-duration-icon"
                                aria-label="Pause exercise"
                                onClick={handleDurationPause}
                              >
                                <span className="btn-challenge-duration-icon-glyph" aria-hidden>
                                  ⏸
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    {!inProgress && !durationPrepActive && (
                      <div className="challenge-secondary-slot">
                        <button
                          type="button"
                          className="btn-challenge-dismiss"
                          disabled={blocked}
                          onClick={(e) => {
                            // Prevent selecting the whole option card when the user
                            // clicks specifically on "Don't show again".
                            e.stopPropagation()
                            disableExercisePermanently(c.exerciseId)
                          }}
                        >
                          Don&apos;t show again
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div
              className={`challenge-footer challenge-footer-row${
                sessionActive ? ' challenge-footer--session-active' : ''
              }`}
            >
              <button
                type="button"
                className="btn btn-outline challenge-footer-btn"
                onClick={giveUpChallenge}
              >
                Give up challenge
              </button>
              {!sessionActive && (
                <button
                  type="button"
                  className="btn btn-outline challenge-footer-btn"
                  onClick={rerollPair}
                  disabled={!canReroll}
                >
                  Try another set
                  {canReroll ? (
                    <span className="muted">
                      {' '}
                      (
                      {Math.max(0, MAX_REROLLS_PER_MODAL - rerollCount)}{' '}
                      {MAX_REROLLS_PER_MODAL - rerollCount === 1
                        ? 'reroll left'
                        : 'rerolls left'}
                      )
                    </span>
                  ) : null}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
