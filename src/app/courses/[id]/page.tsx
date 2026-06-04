'use client'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { computeCoverage } from '@/lib/coverage'
import type { ApplicationCard, Course, Material, MaterialType, MasteryState, Topic } from '@/lib/types'

const TYPES: MaterialType[] = ['slides', 'textbook', 'notes', 'past_test', 'past_exam', 'assignment', 'other']
const next: Record<MasteryState, MasteryState> = { untouched: 'learning', learning: 'solid', solid: 'untouched' }
const dot = { solid: 'var(--good)', learning: 'var(--accent)', untouched: 'var(--line)' }

export default function CourseDetail() {
  const supabase = createClient()
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const [course, setCourse] = useState<Course | null>(null)
  const [materials, setMaterials] = useState<Material[]>([])
  const [topics, setTopics] = useState<Topic[]>([])
  const [cards, setCards] = useState<ApplicationCard[]>([])
  const [m, setM] = useState({ name: '', type: 'slides' as MaterialType, raw_text: '' })
  const [extracting, setExtracting] = useState(false)
  const [msg, setMsg] = useState('')

  async function load() {
    const [{ data: c }, { data: mats }, { data: tps }, { data: cds }] = await Promise.all([
      supabase.from('courses').select('*').eq('id', id).single(),
      supabase.from('materials').select('*').eq('course_id', id).order('created_at'),
      supabase.from('topics').select('*').eq('course_id', id).order('sequence_order'),
      supabase.from('application_cards').select('*').eq('course_id', id).order('created_at', { ascending: false }),
    ])
    setCourse(c as Course); setMaterials((mats || []) as Material[])
    setTopics((tps || []) as Topic[]); setCards((cds || []) as ApplicationCard[])
  }
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      load()
    })()
  }, [id])

  async function addMaterial() {
    if (!m.name || !m.raw_text.trim()) return
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('materials').insert({
      user_id: user!.id, course_id: id, name: m.name, type: m.type, source: 'paste', raw_text: m.raw_text,
    })
    setM({ name: '', type: 'slides', raw_text: '' }); load()
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return
    const text = await f.text()
    setM((s) => ({ ...s, name: s.name || f.name, raw_text: text }))
  }

  async function buildMap() {
    setExtracting(true); setMsg('')
    const res = await fetch('/api/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: id }) })
    const j = await res.json()
    setMsg(res.ok ? `Added ${j.topicsAdded} topics, ${j.questionsAdded} questions.` : (j.error || 'failed'))
    setExtracting(false); load()
  }

  async function cycleMastery(t: Topic) {
    const nm = next[t.mastery]
    await supabase.from('topics').update({ mastery: nm, mastery_updated_at: new Date().toISOString() }).eq('id', t.id)
    load()
  }

  async function makeCard(t: Topic) {
    const res = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: id, topicId: t.id }) })
    if (res.ok) load()
  }

  if (!course) return <p style={{ color: 'var(--muted)' }}>Loading\u2026</p>
  const cov = computeCoverage(course, topics)
  const unprocessed = materials.filter((x) => !x.processed && (x.raw_text || '').trim()).length

  return (
    <div>
      <Link href="/courses" style={{ color: 'var(--muted)', fontSize: 13 }}>\u2190 Courses</Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: '8px 0 4px' }}>
        <div>
          <span className="mono" style={{ color: course.color, fontSize: 13 }}>{course.code}</span>
          <h1 className="display" style={{ fontSize: 30, margin: '2px 0 0' }}>{course.title}</h1>
        </div>
        <div className="mono" style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 22 }}>{cov.daysToExam ?? '\u2014'}<span style={{ fontSize: 11, color: 'var(--muted)' }}> d to exam</span></div>
        </div>
      </div>
      <p style={{ color: 'var(--muted)', fontSize: 14, margin: '8px 0 24px' }}>{cov.headline}</p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignItems: 'start' }}>
        {/* materials */}
        <div className="panel" style={{ padding: 20 }}>
          <h2 className="display" style={{ fontSize: 18, marginTop: 0 }}>Materials</h2>
          <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
            {materials.length === 0 && <p style={{ color: 'var(--muted)', fontSize: 13 }}>None yet. Paste or upload below.</p>}
            {materials.map((x) => (
              <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                <span>{x.name}</span>
                <span style={{ display: 'flex', gap: 8 }}>
                  <span className="tag">{x.type}</span>
                  {x.processed ? <span className="tag" style={{ color: 'var(--good)' }}>mapped</span> : <span className="tag" style={{ color: 'var(--warn)' }}>pending</span>}
                </span>
              </div>
            ))}
          </div>
          <div className="label">Add material</div>
          <div style={{ display: 'grid', gap: 8, marginTop: 6 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input placeholder="Name e.g. Lecture 1-4 slides" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />
              <select value={m.type} onChange={(e) => setM({ ...m, type: e.target.value as MaterialType })} style={{ width: 150 }}>
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <textarea rows={5} placeholder="Paste the text of this material here\u2026" value={m.raw_text} onChange={(e) => setM({ ...m, raw_text: e.target.value })} />
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="file" accept=".txt,.md,.csv" onChange={onFile} style={{ fontSize: 12 }} />
              <button className="btn" onClick={addMaterial} disabled={!m.name || !m.raw_text.trim()} style={{ marginLeft: 'auto' }}>Add</button>
            </div>
            <p style={{ color: 'var(--muted)', fontSize: 11, margin: 0 }}>Text/.md now \u00b7 PDF, PPTX & Google Drive sync are the next ingestion step.</p>
          </div>
          <button className="btn btn-accent" style={{ marginTop: 14, width: '100%' }} disabled={extracting || unprocessed === 0} onClick={buildMap}>
            {extracting ? 'Building map\u2026' : unprocessed === 0 ? 'Nothing new to map' : `Build map from ${unprocessed} new material(s)`}
          </button>
          {msg && <p style={{ fontSize: 12, color: 'var(--accent)', marginBottom: 0 }}>{msg}</p>}
        </div>

        {/* topics */}
        <div className="panel" style={{ padding: 20 }}>
          <h2 className="display" style={{ fontSize: 18, marginTop: 0 }}>Topic map <span style={{ color: 'var(--muted)', fontSize: 13 }}>({topics.length})</span></h2>
          {topics.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: 13 }}>Build the map to see the examinable topics, ordered, with how often each shows up in past papers.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {topics.map((t) => (
                <div key={t.id} style={{ padding: 10, border: '1px solid var(--line)', borderRadius: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button title="cycle mastery" onClick={() => cycleMastery(t)}
                      style={{ width: 12, height: 12, borderRadius: 99, background: dot[t.mastery], border: 'none', cursor: 'pointer', flexShrink: 0 }} />
                    <span style={{ fontSize: 14, flex: 1 }}>{t.title}</span>
                    <span className="tag" style={{ borderColor: t.exam_frequency >= 3 ? 'var(--danger)' : 'var(--line)' }}>{t.exam_frequency}\u00d7</span>
                  </div>
                  {t.summary && <p style={{ fontSize: 12, color: 'var(--muted)', margin: '6px 0 0 20px' }}>{t.summary}</p>}
                  {t.mastery === 'solid' && (
                    <button className="btn" style={{ marginLeft: 20, marginTop: 8, fontSize: 12, padding: '4px 10px' }} onClick={() => makeCard(t)}>
                      Where is this used? \u2192
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {cards.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <h2 className="display" style={{ fontSize: 18 }}>Real-world applications</h2>
          <div style={{ display: 'grid', gap: 10 }}>
            {cards.map((c) => (
              <div key={c.id} className="panel" style={{ padding: 16, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', borderLeft: `3px solid ${course.color}` }}>{c.content}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
