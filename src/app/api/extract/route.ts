import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import type { ExtractionResult, Material } from '@/lib/types'

export const maxDuration = 300

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6'
const PER_MATERIAL_CHARS = 12_000

function buildPrompt(materials: Material[]) {
  const blocks = materials
    .map((m, i) => {
      const text = (m.raw_text || '').slice(0, PER_MATERIAL_CHARS)
      return `<material index="${i}" type="${m.type}" name="${m.name.replace(/"/g, "'")}">\n${text}\n</material>`
    })
    .join('\n\n')

  return `You are mapping a single university course into its examinable structure for a student.

You are given the course's raw materials. Treat them by type:
- slides / textbook / notes  -> the skeleton of WHAT topics exist and their order.
- past_exam / past_test      -> GOLD. These show what is actually examined and how it is asked.
- assignment                 -> secondary practice signal.

Do this:
1. Produce an ORDERED list of distinct examinable topics (follow lecture/slide order where visible).
2. For each topic give a 1-2 sentence plain summary of what it actually requires the student to be able to DO.
3. Set "exam_frequency" = the number of DISTINCT past papers (past_exam/past_test materials) in which this topic appears. If none, 0.
4. For each topic, extract every real past question that maps to it (verbatim where possible) and set is_past_question=true with source_year if known. THEN add 1-3 fresh practice questions of similar style to fill gaps (is_past_question=false). For every question, provide a full worked_solution that shows the steps, not just the final answer. difficulty: 1 easy, 2 medium, 3 hard.

Prefer problems/calculations over recall where the subject is quantitative.

Return ONLY valid minified JSON, no markdown, exactly this shape:
{"topics":[{"title":"","summary":"","exam_frequency":0,"questions":[{"prompt":"","worked_solution":"","difficulty":2,"is_past_question":false,"source_year":""}]}]}

MATERIALS:
${blocks}`
}

export async function POST(req: NextRequest) {
  const { courseId } = await req.json()
  if (!courseId) return NextResponse.json({ error: 'courseId required' }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'not authenticated' }, { status: 401 })

  const { data: materials } = await supabase
    .from('materials')
    .select('*')
    .eq('course_id', courseId)
    .eq('processed', false)

  if (!materials || materials.length === 0)
    return NextResponse.json({ error: 'no unprocessed materials with text' }, { status: 400 })

  const withText = (materials as Material[]).filter((m) => (m.raw_text || '').trim().length > 0)
  if (withText.length === 0)
    return NextResponse.json({ error: 'materials have no extracted text yet' }, { status: 400 })

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  let parsed: ExtractionResult
  try {
    const msg = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 8000,
      messages: [{ role: 'user', content: buildPrompt(withText) }],
    })
    const raw = msg.content.filter((b) => b.type === 'text').map((b: any) => b.text).join('')
    parsed = JSON.parse(raw.replace(/```json|```/g, '').trim())
  } catch (e: any) {
    return NextResponse.json({ error: 'extraction failed: ' + e.message }, { status: 500 })
  }

  // persist: merge topics by title, attach questions
  const sourceIds = withText.map((m) => m.id)
  let topicsAdded = 0
  let questionsAdded = 0

  for (let i = 0; i < parsed.topics.length; i++) {
    const t = parsed.topics[i]
    const { data: existing } = await supabase
      .from('topics')
      .select('id, exam_frequency')
      .eq('course_id', courseId)
      .ilike('title', t.title)
      .maybeSingle()

    let topicId: string
    if (existing) {
      topicId = existing.id
      await supabase.from('topics').update({
        exam_frequency: Math.max(existing.exam_frequency, t.exam_frequency || 0),
        summary: t.summary,
      }).eq('id', topicId)
    } else {
      const { data: ins } = await supabase.from('topics').insert({
        user_id: user.id,
        course_id: courseId,
        title: t.title,
        summary: t.summary,
        sequence_order: i,
        exam_frequency: t.exam_frequency || 0,
        source_material_ids: sourceIds,
      }).select('id').single()
      if (!ins) continue
      topicId = ins.id
      topicsAdded++
    }

    if (t.questions?.length) {
      const rows = t.questions.map((q) => ({
        user_id: user.id,
        course_id: courseId,
        topic_id: topicId,
        prompt: q.prompt,
        worked_solution: q.worked_solution,
        difficulty: q.difficulty ?? 2,
        is_past_question: !!q.is_past_question,
        source_year: q.source_year || null,
      }))
      const { error } = await supabase.from('questions').insert(rows)
      if (!error) questionsAdded += rows.length
    }
  }

  await supabase.from('materials').update({ processed: true }).in('id', sourceIds)

  return NextResponse.json({ ok: true, topicsAdded, questionsAdded, materialsProcessed: sourceIds.length })
}
