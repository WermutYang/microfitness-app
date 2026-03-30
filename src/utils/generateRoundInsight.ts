import type {
  BodyAreaId,
  RoundInsight,
  RoundInsightSuggestionType,
} from '../types'

type RoundData = {
  exercises: { exerciseId: string; name: string; area: BodyAreaId }[]
  feedback: {
    emoji: string | null
    labels: string[]
    provided: boolean
  }[]
  history: { totalScore: number }[]
}

function pickOne<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

const QUICK_EASY = new Set(['😄', '🙂'])
const QUICK_HARD = new Set(['😮‍💨', '😵'])

const groupName: Record<BodyAreaId, string> = {
  'legs-hip': 'legs',
  core: 'core',
  chest: 'chest',
  arms: 'arms',
  shoulders: 'shoulders',
  back: 'back',
  heart: 'heart',
}

function scoreFeedback(feedback: RoundData['feedback']) {
  let easy = 0
  let hard = 0

  const easyWords = [
    'stable',
    'solid',
    'control',
    'smooth',
    'manageable',
    'pretty easy',
    'pretty solid',
    'rhythm felt smooth',
    'more stable',
    'got smoother',
    'felt pretty solid',
    'form felt clean',
  ]
  const hardWords = [
    'burn',
    'tough',
    'shaky',
    'brutal',
    'uncomfortable',
    'couldn\'t',
    'could not',
    'last reps',
    'last seconds',
    'not going',
    'out of breath',
    'intense',
    'fall apart',
    'hard',
    'spicy',
    'tight',
    'awkward',
    'unstable',
  ]

  for (const f of feedback) {
    if (!f.provided) continue
    if (f.emoji) {
      if (QUICK_EASY.has(f.emoji)) easy += 1
      if (QUICK_HARD.has(f.emoji)) hard += 1
    }

    for (const label of f.labels) {
      const s = label.toLowerCase()
      if (easyWords.some((w) => s.includes(w))) easy += 1
      if (hardWords.some((w) => s.includes(w))) hard += 1
    }
  }

  return { easy, hard }
}

function deriveMostUsedArea(exercises: RoundData['exercises']) {
  const counts = new Map<BodyAreaId, number>()
  for (const ex of exercises) counts.set(ex.area, (counts.get(ex.area) ?? 0) + 1)
  const total = exercises.length || 1

  let dominant: BodyAreaId = exercises[0]?.area ?? 'core'
  let dominantCount = 0
  let minArea: BodyAreaId = dominant
  let minCount = total

  for (const [area, c] of counts.entries()) {
    if (c > dominantCount) {
      dominant = area
      dominantCount = c
    }
  }

  for (const [area, c] of counts.entries()) {
    if (c < minCount) {
      minArea = area
      minCount = c
    }
  }

  const dominantShare = dominantCount / total
  const minShare = minCount / total
  return { dominant, dominantShare, minArea, minShare }
}

type FocusGroup = 'core' | 'legs' | 'upper'

function areaToFocusGroup(area: BodyAreaId): FocusGroup | null {
  if (area === 'core') return 'core'
  if (area === 'legs-hip') return 'legs'
  if (area === 'heart') return null
  if (area === 'chest' || area === 'arms' || area === 'shoulders' || area === 'back') {
    return 'upper'
  }
  return null
}

function suggestionForType(type: RoundInsightSuggestionType): string {
  switch (type) {
    case 'increase core difficulty':
      return 'Want to slightly increase core difficulty next round?'
    case 'reduce core difficulty':
      return 'Want to keep core a little lighter next round?'
    case 'add more leg exercises':
      return 'Want more leg-focused exercises next round?'
    case 'reduce leg emphasis':
      return 'Want to reduce leg emphasis next round?'
    case 'increase upper-body difficulty':
      return 'Want to slightly increase upper-body difficulty next round?'
    case 'reduce upper-body difficulty':
      return 'Want to keep upper-body a little lighter next round?'
    default:
      return 'Want to adjust next round?'
  }
}

function decideSuggestion(
  exercises: RoundData['exercises'],
  feedback: RoundData['feedback'],
): { type: RoundInsightSuggestionType; text: string } {
  const allProvided = feedback.every((f) => f.provided)

  const groupFeedback: Record<FocusGroup, RoundData['feedback']> = {
    core: [],
    legs: [],
    upper: [],
  }
  const groupCounts: Record<FocusGroup, number> = { core: 0, legs: 0, upper: 0 }

  for (let i = 0; i < exercises.length; i++) {
    const g = areaToFocusGroup(exercises[i].area)
    if (!g) continue
    groupCounts[g] += 1
    groupFeedback[g].push(feedback[i])
  }

  const focusGroups: FocusGroup[] = ['core', 'legs', 'upper']

  const dominantGroup =
    focusGroups
      .map((g) => [g, groupCounts[g]] as const)
      .sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'core'

  const leastGroup =
    focusGroups
      .map((g) => [g, groupCounts[g]] as const)
      .sort((a, b) => a[1] - b[1])[0]?.[0] ?? 'core'

  const coreScore = scoreFeedback(groupFeedback.core)
  const legsScore = scoreFeedback(groupFeedback.legs)
  const upperScore = scoreFeedback(groupFeedback.upper)

  const harderThan = (s: { easy: number; hard: number }) => s.hard > s.easy

  let type: RoundInsightSuggestionType

  if (!allProvided) {
    // Observational fallback: balance dominant vs under-used groups.
    if (dominantGroup === 'legs') type = 'reduce leg emphasis'
    else if (leastGroup === 'legs') type = 'add more leg exercises'
    else if (dominantGroup === 'core') type = 'reduce core difficulty'
    else if (leastGroup === 'core') type = 'increase core difficulty'
    else if (dominantGroup === 'upper') type = 'reduce upper-body difficulty'
    else type = 'increase upper-body difficulty'
    return { type, text: suggestionForType(type) }
  }

  // Subjective mode: choose a concrete focus/intensity adjustment for a single muscle group.
  if (dominantGroup === 'core') {
    type = harderThan(coreScore) ? 'reduce core difficulty' : 'increase core difficulty'
    return { type, text: suggestionForType(type) }
  }

  if (dominantGroup === 'legs') {
    type = harderThan(legsScore) ? 'reduce leg emphasis' : 'add more leg exercises'
    return { type, text: suggestionForType(type) }
  }

  if (dominantGroup === 'upper') {
    type = harderThan(upperScore)
      ? 'reduce upper-body difficulty'
      : 'increase upper-body difficulty'
    return { type, text: suggestionForType(type) }
  }

  // Fallback against the least group.
  if (leastGroup === 'core') {
    type = harderThan(coreScore) ? 'reduce core difficulty' : 'increase core difficulty'
    return { type, text: suggestionForType(type) }
  }
  if (leastGroup === 'legs') {
    type = harderThan(legsScore) ? 'reduce leg emphasis' : 'add more leg exercises'
    return { type, text: suggestionForType(type) }
  }
  type = harderThan(upperScore) ? 'reduce upper-body difficulty' : 'increase upper-body difficulty'
  return { type, text: suggestionForType(type) }
}

export function generateRoundInsight(roundData: RoundData): RoundInsight {
  const { dominant, dominantShare } = deriveMostUsedArea(roundData.exercises)
  const allProvided = roundData.feedback.every((f) => f.provided)
  const { easy, hard } = scoreFeedback(roundData.feedback)
  const suggestion = decideSuggestion(roundData.exercises, roundData.feedback)

  const hookPoolSubjective = [
    'This round felt steady — and slightly on the rise.',
    'Your rhythm is starting to settle into something more consistent.',
    'There’s a sense of control in this round that wasn’t there before.',
    "You moved through this round pretty smoothly, without major drop-offs.",
    'You stayed in it even when it got demanding — that consistency matters.',
    'This round had a little more strain, but you kept your form working.',
  ]

  const hookPoolObservational = [
    'Your round completion showed clear consistency across the path.',
    'This round reads as steady and well-controlled from start to finish.',
    'The effort-to-completion ratio here looks more stable than earlier rounds.',
    'Your pacing across this round looks smoother and more reliable.',
    'This round’s structure suggests a steadier baseline developing.',
  ]

  const hook = pickOne(allProvided ? hookPoolSubjective : hookPoolObservational)

  const difficultyEmoji = hard > easy ? '😮‍💨' : '👍'
  const dominantMuscleName = groupName[dominant] ?? 'core'

  const history = roundData.history
  const lastScore = history.length ? history[history.length - 1]?.totalScore ?? 0 : 0
  const prevScore = history.length > 1 ? history[history.length - 2]?.totalScore ?? 0 : 0
  const trend = lastScore >= prevScore ? '📈 trending up' : '↔️ staying consistent'

  const highlights: string[] = [
    `👍 ${dominantMuscleName[0].toUpperCase() + dominantMuscleName.slice(1)} became your dominant focus this round (${Math.round(dominantShare * 100)}%).`,
    allProvided
      ? `${difficultyEmoji} Feedback matched a ${hard > easy ? 'more demanding' : 'more manageable'} pace.`
      : '🧭 Based on how the round unfolded, your pacing looks more consistent than earlier.',
    allProvided
      ? `😮‍💨 A few moments felt intense, but you didn’t fully drop out.`
      : '✅ You stayed through the full round — that steadiness is a win.',
    allProvided
      ? `🧭 Overall completion feels ${lastScore >= prevScore ? 'more stable than earlier' : 'steady over time'} (${trend}).`
      : `🧭 Overall completion appears ${lastScore >= prevScore ? 'more stable than earlier' : 'steady over time'} (${trend}).`,
  ]

  // Preference-ish bullet: infer based on dominant + least used.
  const { minArea } = deriveMostUsedArea(roundData.exercises)
  const minName = groupName[minArea]
  if (minName === 'core') {
    highlights.push('😉 Core showed up less than usual in your mix.')
  } else if (minName === 'legs-hip') {
    highlights.push(
      '😉 Legs appear less frequently than other areas in your selection pattern.',
    )
  } else {
    highlights.push(`😉 ${minName[0].toUpperCase() + minName.slice(1)} appeared less often than the rest.`)
  }

  const extended = allProvided
    ? 'Your round had a clear “shape” to it — now you can reuse that signal. If you keep listening to your feelings, next rounds will naturally land in the sweet spot between effort and control.'
    : 'Your round had a clear “shape” to it — now you can reuse that signal. Based on performance consistency, your next round can safely aim for the same baseline mix and pacing.'

  return {
    hook,
    highlights: highlights.slice(0, 5),
    suggestion: {
      text: suggestion.text,
      type: suggestion.type,
    },
    extended,
  }
}

