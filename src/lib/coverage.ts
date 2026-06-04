import type { Course, Topic } from './types'

const DAY = 86_400_000

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY)
}
function daysFromToday(target: Date | null): number | null {
  if (!target) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.ceil((target.getTime() - today.getTime()) / DAY)
}
function weekToDate(start: string | null, week: number | null): Date | null {
  if (!start || !week) return null
  return addDays(new Date(start), (week - 1) * 7)
}

export interface CourseCoverage {
  daysToTest: number | null
  daysToExam: number | null
  examinable: number
  solid: number
  learning: number
  untouched: number
  /** topics solidified per day over the last 14 days */
  pace: number
  /** where the app projects you'll land by exam day at current pace */
  projectedSolidByExam: number
  /** high-frequency topics you have NOT yet locked, worst first */
  atRisk: { title: string; exam_frequency: number; mastery: Topic['mastery'] }[]
  /** one honest sentence for the dashboard */
  headline: string
}

export function computeCoverage(course: Course, topics: Topic[]): CourseCoverage {
  const examinable = topics.length
  const solid = topics.filter((t) => t.mastery === 'solid').length
  const learning = topics.filter((t) => t.mastery === 'learning').length
  const untouched = topics.filter((t) => t.mastery === 'untouched').length

  const daysToTest = daysFromToday(weekToDate(course.start_date, course.test_start_week))
  const daysToExam = daysFromToday(weekToDate(course.start_date, course.exam_start_week))

  // pace = topics that reached "solid" in the last 14 days / 14
  const cutoff = Date.now() - 14 * DAY
  const recentlySolid = topics.filter(
    (t) => t.mastery === 'solid' && new Date(t.mastery_updated_at).getTime() >= cutoff
  ).length
  const pace = recentlySolid / 14

  const remaining = examinable - solid
  const projectedExtra =
    daysToExam && daysToExam > 0 ? Math.min(remaining, Math.floor(pace * daysToExam)) : 0
  const projectedSolidByExam = solid + projectedExtra

  const atRisk = topics
    .filter((t) => t.mastery !== 'solid')
    .sort((a, b) => b.exam_frequency - a.exam_frequency)
    .slice(0, 5)
    .map((t) => ({ title: t.title, exam_frequency: t.exam_frequency, mastery: t.mastery }))

  let headline: string
  if (examinable === 0) {
    headline = 'No topics yet — add this course\u2019s materials to build the map.'
  } else if (daysToExam !== null && daysToExam <= 0) {
    headline = `Exam window is here. You locked ${solid}/${examinable} topics.`
  } else {
    const missCount = projectedSolidByExam < examinable ? examinable - projectedSolidByExam : 0
    const dExam = daysToExam ?? '?'
    if (missCount > 0 && atRisk.length > 0) {
      headline = `${dExam} days to exam. Solid on ${solid}/${examinable}. At this pace you\u2019ll reach ${projectedSolidByExam} \u2014 leaving ${missCount} unlocked, and the top gap appears in ${atRisk[0].exam_frequency} past papers.`
    } else {
      headline = `${dExam} days to exam. Solid on ${solid}/${examinable}. On pace.`
    }
  }

  return { daysToTest, daysToExam, examinable, solid, learning, untouched, pace, projectedSolidByExam, atRisk, headline }
}

/** Pick the next topic to drill: high frequency, not solid, earlier in sequence. */
export function nextTopic(topics: Topic[]): Topic | null {
  const pool = topics.filter((t) => t.mastery !== 'solid')
  if (pool.length === 0) return null
  return pool.sort((a, b) => {
    const order = { learning: 0, untouched: 1, solid: 2 }
    if (order[a.mastery] !== order[b.mastery]) return order[a.mastery] - order[b.mastery]
    if (b.exam_frequency !== a.exam_frequency) return b.exam_frequency - a.exam_frequency
    return a.sequence_order - b.sequence_order
  })[0]
}
