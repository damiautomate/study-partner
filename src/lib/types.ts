export type CourseKind = 'school' | 'elective'
export type MaterialType = 'slides' | 'textbook' | 'notes' | 'past_test' | 'past_exam' | 'assignment' | 'other'
export type MaterialSrc = 'drive' | 'upload' | 'paste'
export type MasteryState = 'untouched' | 'learning' | 'solid'
export type SelfRating = 'got_it' | 'with_help' | 'couldnt'

export interface Course {
  id: string
  user_id: string
  code: string
  title: string
  kind: CourseKind
  semester_label: string | null
  start_date: string | null
  test_start_week: number | null
  exam_start_week: number | null
  color: string
  created_at: string
}

export interface Material {
  id: string
  user_id: string
  course_id: string
  name: string
  type: MaterialType
  source: MaterialSrc
  drive_file_id: string | null
  storage_path: string | null
  mime_type: string | null
  raw_text: string | null
  processed: boolean
  created_at: string
}

export interface Topic {
  id: string
  user_id: string
  course_id: string
  title: string
  sequence_order: number
  summary: string | null
  mastery: MasteryState
  mastery_updated_at: string
  exam_frequency: number
  source_material_ids: string[]
  created_at: string
}

export interface Question {
  id: string
  user_id: string
  course_id: string
  topic_id: string | null
  prompt: string
  worked_solution: string | null
  difficulty: number
  is_past_question: boolean
  source_year: string | null
  created_at: string
}

export interface Attempt {
  id: string
  user_id: string
  question_id: string | null
  topic_id: string | null
  course_id: string
  self_rating: SelfRating
  seconds_spent: number | null
  attempted_at: string
}

export interface ApplicationCard {
  id: string
  user_id: string
  course_id: string
  topic_id: string | null
  content: string
  created_at: string
}

/** Shape the /api/extract route returns and persists. */
export interface ExtractionResult {
  topics: {
    title: string
    summary: string
    exam_frequency: number
    questions: {
      prompt: string
      worked_solution: string
      difficulty: number
      is_past_question: boolean
      source_year?: string
    }[]
  }[]
}
