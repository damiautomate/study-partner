import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6'

export async function POST(req: NextRequest) {
  const { courseId, topicId } = await req.json()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'not authenticated' }, { status: 401 })

  const { data: topic } = await supabase.from('topics').select('*, courses(title, code)').eq('id', topicId).single()
  if (!topic) return NextResponse.json({ error: 'topic not found' }, { status: 404 })

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  const msg = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 500,
    messages: [{
      role: 'user',
      content: `In 3-4 punchy sentences, show a real, current, concrete place the topic "${topic.title}" (from the course ${(topic as any).courses?.code}) is used in the real world or industry. Name a specific product, system, or field. Make the student feel this matters and want to go deeper. No preamble, no headings.`,
    }],
  })
  const content = msg.content.filter((b) => b.type === 'text').map((b: any) => b.text).join('').trim()

  await supabase.from('application_cards').insert({ user_id: user.id, course_id: courseId, topic_id: topicId, content })
  return NextResponse.json({ ok: true })
}
