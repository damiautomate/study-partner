'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { Course, CourseKind } from '@/lib/types'

const empty = { code: '', title: '', kind: 'school' as CourseKind, semester_label: '', start_date: '', test_start_week: 6, exam_start_week: 12, color: '#c6f24e' }

export default function Courses() {
  const supabase = createClient()
  const router = useRouter()
  const [courses, setCourses] = useState<Course[]>([])
  const [form, setForm] = useState({ ...empty })
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  async function load() {
    const { data } = await supabase.from('courses').select('*').order('created_at')
    setCourses((data || []) as Course[])
  }
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      load()
    })()
  }, [])

  async function save() {
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('courses').insert({
      user_id: user!.id, code: form.code, title: form.title, kind: form.kind,
      semester_label: form.semester_label || null, start_date: form.start_date || null,
      test_start_week: Number(form.test_start_week), exam_start_week: Number(form.exam_start_week), color: form.color,
    })
    setForm({ ...empty }); setOpen(false); setSaving(false); load()
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 className="display" style={{ fontSize: 30, margin: 0 }}>Courses</h1>
        <button className="btn btn-accent" onClick={() => setOpen(!open)}>{open ? 'Close' : '+ Add course'}</button>
      </div>

      {open && (
        <div className="panel" style={{ padding: 22, marginBottom: 22, display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
            <div><div className="label">Code</div><input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="EEG 335" /></div>
            <div><div className="label">Title</div><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Electronic Circuits" /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div><div className="label">Kind</div>
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as CourseKind })}>
                <option value="school">School course</option>
                <option value="elective">Elective (just for me)</option>
              </select>
            </div>
            <div><div className="label">Semester</div><input value={form.semester_label} onChange={(e) => setForm({ ...form, semester_label: e.target.value })} placeholder="2025/26 Harmattan" /></div>
            <div><div className="label">Accent</div><input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} style={{ height: 40, padding: 4 }} /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div><div className="label">Week 1 starts</div><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
            <div><div className="label">Test starts (week)</div><input type="number" value={form.test_start_week} onChange={(e) => setForm({ ...form, test_start_week: +e.target.value })} /></div>
            <div><div className="label">Exam starts (week)</div><input type="number" value={form.exam_start_week} onChange={(e) => setForm({ ...form, exam_start_week: +e.target.value })} /></div>
          </div>
          <button className="btn btn-accent" disabled={saving || !form.code || !form.title} onClick={save} style={{ justifySelf: 'start' }}>
            {saving ? 'Saving\u2026' : 'Save course'}
          </button>
        </div>
      )}

      {courses.length === 0 ? (
        <p style={{ color: 'var(--muted)' }}>No courses yet. Add one above to start building its map.</p>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {courses.map((c) => (
            <Link key={c.id} href={`/courses/${c.id}`} className="panel" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span className="mono" style={{ color: c.color, fontSize: 12 }}>{c.code}</span>
                <h3 className="display" style={{ fontSize: 18, margin: '2px 0 0' }}>{c.title}</h3>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {c.kind === 'elective' && <span className="tag">elective</span>}
                <span className="tag">{c.semester_label || '\u2014'}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
