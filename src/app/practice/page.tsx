'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { nextTopic } from '@/lib/coverage'
import type { Course, Question, SelfRating, Topic } from '@/lib/types'

export default function Practice() {
  const supabase = createClient()
  const router = useRouter()
  const [courses, setCourses] = useState<Course[]>([])
  const [filter, setFilter] = useState<string>('all')
  const [topic, setTopic] = useState<Topic | null>(null)
  const [q, setQ] = useState<Question | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [done, setDone] = useState(0)
  const [empty, setEmpty] = useState(false)
  const [loading, setLoading] = useState(true)
  const startedAt = useRef<number>(Date.now())

  async function loadNext(courseFilter = filter) {
    setLoading(true); setRevealed(false)
    let tq = supabase.from('topics').select('*')
    if (courseFilter !== 'all') tq = tq.eq('course_id', courseFilter)
    const { data: topics } = await tq
    const next = nextTopic((topics || []) as Topic[])
    if (!next) { setEmpty(true); setTopic(null); setQ(null); setLoading(false); return }
    const { data: qs } = await supabase.from('questions').select('*')
      .eq('topic_id', next.id).order('is_past_question', { ascending: false }).limit(10)
    const pick = (qs || [])[Math.floor(Math.random() * Math.max(1, (qs || []).length))] || null
    setTopic(next); setQ(pick as Question); setEmpty(false); setLoading(false)
    startedAt.current = Date.now()
  }

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      const { data: cs } = await supabase.from('courses').select('*').order('code')
      setCourses((cs || []) as Course[])
      await loadNext('all')
    })()
  }, [])

  async function rate(r: SelfRating) {
    if (!topic) return
    const { data: { user } } = await supabase.auth.getUser()
    const seconds = Math.round((Date.now() - startedAt.current) / 1000)
    await supabase.from('attempts').insert({
      user_id: user!.id, question_id: q?.id ?? null, topic_id: topic.id,
      course_id: topic.course_id, self_rating: r, seconds_spent: seconds,
    })
    const mastery = r === 'got_it' ? 'solid' : 'learning'
    await supabase.from('topics').update({ mastery, mastery_updated_at: new Date().toISOString() }).eq('id', topic.id)
    setDone((d) => d + 1)
    await loadNext()
  }

  if (loading) return <p style={{ color: 'var(--muted)' }}>Loading\u2026</p>

  if (empty)
    return (
      <div className="panel" style={{ padding: 32, textAlign: 'center' }}>
        <h1 className="display" style={{ fontSize: 26 }}>Nothing left to drill here</h1>
        <p style={{ color: 'var(--muted)' }}>Every topic in scope is marked solid \u2014 or you have no questions yet.</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 16 }}>
          <button className="btn" onClick={() => { setFilter('all'); loadNext('all') }}>Drill all courses</button>
          <Link href="/courses" className="btn btn-accent">Add materials</Link>
        </div>
      </div>
    )

  const courseOf = courses.find((c) => c.id === topic?.course_id)

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <select value={filter} onChange={(e) => { setFilter(e.target.value); loadNext(e.target.value) }} style={{ width: 'auto' }}>
          <option value="all">All courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
        </select>
        <span className="label">Solved this session: <b className="mono" style={{ color: 'var(--accent)' }}>{done}</b></span>
      </div>

      <div className="panel" style={{ padding: 28 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
          <span className="mono" style={{ color: courseOf?.color, fontSize: 12 }}>{courseOf?.code}</span>
          {q?.is_past_question && <span className="tag" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>PAST QUESTION{q.source_year ? ` \u00b7 ${q.source_year}` : ''}</span>}
          <span className="tag">freq {topic?.exam_frequency}\u00d7</span>
        </div>
        <h2 className="display" style={{ fontSize: 20, margin: '0 0 18px' }}>{topic?.title}</h2>

        {q ? (
          <p style={{ fontSize: 16, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{q.prompt}</p>
        ) : (
          <p style={{ color: 'var(--muted)' }}>No question stored for this topic yet \u2014 still, try to reconstruct it from memory, then rate yourself.</p>
        )}

        {!revealed ? (
          <button className="btn" style={{ marginTop: 22 }} onClick={() => setRevealed(true)}>Reveal worked solution</button>
        ) : (
          <div style={{ marginTop: 22, padding: 16, background: 'var(--panel-2)', borderRadius: 12, border: '1px solid var(--line)' }}>
            <div className="label" style={{ marginBottom: 8 }}>Worked solution</div>
            <p style={{ fontSize: 15, lineHeight: 1.6, whiteSpace: 'pre-wrap', margin: 0 }}>{q?.worked_solution || 'No stored solution.'}</p>
          </div>
        )}

        <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--line)' }}>
          <div className="label" style={{ marginBottom: 10 }}>Be honest \u2014 could you produce that, fully, on your own?</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn" style={{ borderColor: 'var(--danger)' }} onClick={() => rate('couldnt')}>Couldn\u2019t</button>
            <button className="btn" style={{ borderColor: 'var(--warn)' }} onClick={() => rate('with_help')}>Got it with help</button>
            <button className="btn btn-accent" onClick={() => rate('got_it')}>Got it cold</button>
          </div>
        </div>
      </div>
    </div>
  )
}
