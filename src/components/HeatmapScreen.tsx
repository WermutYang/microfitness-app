import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { CompletedRoundSnapshot, RoundInsightSuggestionType } from '../types'
import { useFitness } from '../context/FitnessContext'
import { HeatmapVisualization } from './HeatmapVisualization'
import {
  formatRoundAccordionTitle,
  formatRoundDateTime,
} from '../utils/formatRound'

function RoundSnapshotSummary({ round }: { round: CompletedRoundSnapshot }) {
  const duration = Math.max(1, round.daysInRound)

  return (
    <div className="heatmap-round-summary">
      <div className="heatmap-summary-grid">
        <div className="heatmap-summary-row">
          <span className="heatmap-summary-label">Start</span>
          <span className="heatmap-summary-val">
            {formatRoundDateTime(round.startedAt)}
          </span>
        </div>
        <div className="heatmap-summary-row">
          <span className="heatmap-summary-label">End</span>
          <span className="heatmap-summary-val">
            {formatRoundDateTime(round.endedAt)}
          </span>
        </div>
        <div className="heatmap-summary-row">
          <span className="heatmap-summary-label">Duration</span>
          <span className="heatmap-summary-val">
            {duration} {duration === 1 ? 'day' : 'days'}
          </span>
        </div>
        <div className="heatmap-summary-row">
          <span className="heatmap-summary-label">Total score</span>
          <span className="heatmap-summary-val">{round.totalScore}</span>
        </div>
        <div className="heatmap-summary-row">
          <span className="heatmap-summary-label">Completed</span>
          <span className="heatmap-summary-val">
            {round.completedCount}/{round.targetNodes}
          </span>
        </div>
      </div>
    </div>
  )
}

export function HeatmapScreen() {
  const {
    areaScores,
    totalScore,
    completedRounds,
    roundInsight,
    roundInsightStatus,
    roundInsightConfirmation,
    roundInsightToastExiting,
    applyRoundInsightSuggestion,
  } = useFitness()
  const [openHistoryId, setOpenHistoryId] = useState<string | null>(null)
  const [stickyHeight, setStickyHeight] = useState(0)
  const stickyTopRef = useRef<HTMLDivElement | null>(null)
  const historyRef = useRef<HTMLElement | null>(null)

  const getOppositeSuggestionType = (
    type: RoundInsightSuggestionType,
  ): RoundInsightSuggestionType => {
    switch (type) {
      case 'increase core difficulty':
        return 'reduce core difficulty'
      case 'reduce core difficulty':
        return 'increase core difficulty'
      case 'add more leg exercises':
        return 'reduce leg emphasis'
      case 'reduce leg emphasis':
        return 'add more leg exercises'
      case 'increase upper-body difficulty':
        return 'reduce upper-body difficulty'
      case 'reduce upper-body difficulty':
        return 'increase upper-body difficulty'
      default:
        return type
    }
  }

  const getSuggestionButtons = (type: RoundInsightSuggestionType) => {
    switch (type) {
      case 'increase core difficulty':
        return { yes: 'Yes, let’s try', no: 'No, leave it as it is' }
      case 'reduce core difficulty':
        return { yes: 'Yes, make it lighter', no: 'No, leave it as it is' }
      case 'add more leg exercises':
        return { yes: 'Yes, add more legs', no: 'No, leave it as it is' }
      case 'reduce leg emphasis':
        return { yes: 'Yes, make it lighter', no: 'No, leave it as it is' }
      case 'increase upper-body difficulty':
        return { yes: 'Yes, push upper-body', no: 'No, leave it as it is' }
      case 'reduce upper-body difficulty':
        return { yes: 'Yes, make it lighter', no: 'No, leave it as it is' }
      default:
        return { yes: 'Yes', no: 'No' }
    }
  }

  /** Only the in-progress / just-finished round (live context). Never snapshots. */
  const liveHasScores = useMemo(
    () =>
      totalScore > 0 ||
      Object.values(areaScores).some((n) => n > 0),
    [areaScores, totalScore],
  )

  /** Saved only when the user clicks “Start a new Round”. Newest first. */
  const historyRounds = useMemo(
    () => [...completedRounds].reverse(),
    [completedRounds],
  )

  const hasAnyHistory = historyRounds.length > 0

  useEffect(() => {
    const node = stickyTopRef.current
    if (!node) return

    const syncHeight = () => {
      setStickyHeight(Math.ceil(node.getBoundingClientRect().height))
    }

    syncHeight()
    window.addEventListener('resize', syncHeight)

    const ro = new ResizeObserver(syncHeight)
    ro.observe(node)

    return () => {
      window.removeEventListener('resize', syncHeight)
      ro.disconnect()
    }
  }, [])

  const jumpToHistory = () => {
    historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div
      className="screen heatmap-screen"
      style={
        {
          ['--heatmap-sticky-height' as string]: `${stickyHeight}px`,
          ['--heatmap-sticky-offset' as string]: `${stickyHeight + 10}px`,
        } as CSSProperties
      }
    >
      <div className="heatmap-sticky-top" ref={stickyTopRef}>
        <header className="screen-header">
          <h1>Your Body Heatmap</h1>
          <p className="screen-sub">
          See where your effort went so far — and what’s still quiet.
          </p>
        </header>
      </div>

      <div className="heatmap-scroll-layer">
        <section className="heatmap-section heatmap-current-section" aria-labelledby="heatmap-main-title">
          <h2 id="heatmap-main-title" className="heatmap-section-title heatmap-section-title--strong">
            {liveHasScores ? 'Current round' : 'This round hasn’t started yet'}
          </h2>
          {liveHasScores ? (
            <HeatmapVisualization areaScores={areaScores} />
          ) : (
            <p className="heatmap-empty">
              {hasAnyHistory
                ? 'Start your next round — completed rounds are listed below in History.'
                : 'Your map will begin to form after your first move.'}
            </p>
          )}
          <div className="heatmap-ai-placeholder-space" aria-live="polite">
            {roundInsightStatus === 'completed' && roundInsight ? (
              <div className="round-insight round-insight--completed">
                <div className="round-insight-inner">
                  <div className="round-insight-hook">{roundInsight.hook}</div>
                  <ul className="round-insight-highlights">
                    {roundInsight.highlights.map((h, i) => (
                      <li
                        key={`${i}-${h}`}
                        className="round-insight-highlight"
                      >
                        {h}
                      </li>
                    ))}
                  </ul>
                  <div className="round-insight-suggestion">
                    <div className="round-insight-suggestion-text">
                      {roundInsight.suggestion.text}
                    </div>
                    <div className="round-insight-actions">
                      <button
                        type="button"
                        className="btn btn-challenge-primary"
                        onClick={() =>
                          applyRoundInsightSuggestion(roundInsight.suggestion.type)
                        }
                      >
                        {getSuggestionButtons(roundInsight.suggestion.type).yes}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() =>
                          applyRoundInsightSuggestion(
                            getOppositeSuggestionType(roundInsight.suggestion.type),
                          )
                        }
                      >
                        {getSuggestionButtons(roundInsight.suggestion.type).no}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
            {roundInsightConfirmation && (
              <div className="round-insight-toast-anchor">
                <div
                  className={`round-insight-toast${
                    roundInsightToastExiting ? ' round-insight-toast--exiting' : ''
                  }`}
                  role="status"
                >
                  {roundInsightConfirmation}
                </div>
              </div>
            )}
          </div>
        </section>

        {hasAnyHistory && (
          <section
            ref={historyRef}
            id="heatmap-history-section"
            className="heatmap-history-section"
            aria-labelledby="heatmap-history-title"
          >
            <h2
              id="heatmap-history-title"
              className="heatmap-section-title heatmap-section-title--strong heatmap-history-title"
              onClick={jumpToHistory}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  jumpToHistory()
                }
              }}
              role="button"
              tabIndex={0}
            >
              History
            </h2>
            <p className="heatmap-history-intro">
            Look back at the rounds you've completed — your path so far.
            </p>
            <div className="heatmap-history-list">
              {historyRounds.map((round) => {
                const isOpen = openHistoryId === round.id
                return (
                  <div key={round.id} className="heatmap-history-item">
                    <button
                      type="button"
                      className="heatmap-history-trigger"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenHistoryId((id) =>
                          id === round.id ? null : round.id,
                        )
                      }
                    >
                      <span className="heatmap-history-trigger-label">
                        {formatRoundAccordionTitle(
                          round.startedAt,
                          round.endedAt,
                          round.daysInRound,
                        )}
                      </span>
                      <span className="heatmap-history-chevron" aria-hidden>
                        {isOpen ? '▾' : '▸'}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="heatmap-history-panel">
                        <RoundSnapshotSummary round={round} />
                        <HeatmapVisualization
                          areaScores={round.areaScores}
                          compact
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}
        <div className="heatmap-history-spacer" aria-hidden />
      </div>
    </div>
  )
}
