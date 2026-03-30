import { useEffect, useRef, useState } from 'react'
import { AREA_GROUPS } from '../data/areas'
import { useFitness } from '../context/FitnessContext'
import { getAreaGroupState } from '../utils/areaGroups'
import type { BodyAreaId, Exercise } from '../types'

export function SettingsScreen() {
  const { exercises, setExerciseEnabled, setAreaAllEnabled } = useFitness()
  const [openArea, setOpenArea] = useState<BodyAreaId | null>(null)

  return (
    <div className="screen settings-screen">
      <header className="screen-header">
        <h1>Exercises</h1>
        <p className="screen-sub">
        Turn off any exercise you don’t want in your challenges.
        </p>
      </header>

      <ul className="settings-list">
        {AREA_GROUPS.map((group) => (
          <CategoryBlock
            key={group.id}
            group={group}
            exercises={exercises}
            expanded={openArea === group.id}
            onToggleExpand={() =>
              setOpenArea((a) => (a === group.id ? null : group.id))
            }
            setExerciseEnabled={setExerciseEnabled}
            setAreaAllEnabled={setAreaAllEnabled}
          />
        ))}
      </ul>
    </div>
  )
}

function CategoryBlock({
  group,
  exercises,
  expanded,
  onToggleExpand,
  setExerciseEnabled,
  setAreaAllEnabled,
}: {
  group: { id: BodyAreaId; name: string }
  exercises: Exercise[]
  expanded: boolean
  onToggleExpand: () => void
  setExerciseEnabled: (id: string, enabled: boolean) => void
  setAreaAllEnabled: (area: BodyAreaId, enabled: boolean) => void
}) {
  const inArea = exercises.filter((e) => e.area === group.id)
  const state = getAreaGroupState(exercises, group.id)
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = state === 'partial'
    }
  }, [state])

  const bulkToggle = () => {
    if (state === 'enabled') setAreaAllEnabled(group.id, false)
    else setAreaAllEnabled(group.id, true)
  }

  return (
    <li className="category-block">
      <div className="category-row">
        <div
          className="category-checkbox-slot"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            ref={ref}
            type="checkbox"
            className="settings-checkbox"
            checked={state === 'enabled'}
            onChange={bulkToggle}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Enable or disable all exercises in ${group.name}`}
          />
        </div>
        <button
          type="button"
          className="category-title-hit"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          aria-label={
            expanded
              ? `Collapse ${group.name} exercises`
              : `Expand ${group.name} exercises`
          }
        >
          <span className="category-title">{group.name}</span>
          <span className="category-badge">{state}</span>
          <span className="category-chevron" aria-hidden>
            {expanded ? '▾' : '▸'}
          </span>
        </button>
      </div>
      {expanded && (
        <ul className="exercise-sublist">
          {inArea.map((ex) => {
            const inputId = `settings-ex-${ex.id}`
            return (
              <li key={ex.id} className="exercise-row">
                <div
                  className="exercise-checkbox-slot"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    className="settings-checkbox"
                    checked={ex.enabled}
                    onChange={(e) =>
                      setExerciseEnabled(ex.id, e.target.checked)
                    }
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`Enable ${ex.name}`}
                  />
                </div>
                <label htmlFor={inputId} className="exercise-label">
                  <span>{ex.name}</span>
                  <span className="ex-meta">
                    {ex.mode === 'Reps'
                      ? `${ex.minReps}–${ex.maxReps} reps`
                      : `${ex.minDuration}–${ex.maxDuration}s`}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </li>
  )
}
