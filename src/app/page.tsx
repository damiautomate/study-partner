'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { computeCoverage, CourseCoverage } from '@/lib/coverage'
import type { Course, Topic } from '@/lib/types'

const masteryColor = { solid: 'var(--good)', learning: 'var(--accent)', untouched: 'var(--line)' }

function MasteryBar({ c }: { c: CourseCoverage }) {
  const total = c.examinable || 1
  const seg = (n: number, col: string) => (
    <div style={{ width: `${(n / total) * 100}%`, background: col }} />
  )
  return (
    <div style={{ display: 'flex', height: 8, borderRadius: 999, overflow: 'hidden', background: 'var(--line)' }}>
      {seg(c.solid, 'var(--good)')}
      {seg(c.learning, 'var(--accent)')}
    </div>
  )
}

export default function Dashboard() {
  const supabase = createClient()
  const router = useRouter()
  const [rows, setRows] = useState<{ course: Course; cov: CourseCoverage }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      const { data: courses } = await supabase.from('courses').select('*').order('created_at')
      const { data: topics } = await supabase.from('topics').select('*')
      const built = (courses || []).map((course: Course) => ({
        course,
        cov: computeCoverage(course, (topics || []).filter((t: Topic) => t.course_id === course.id)),
      }))
      // most urgent first: soonest exam, then biggest projected gap
      built.sort((a, b) => (a.cov.daysToExam ?? 9999) - (b.cov.daysToExam ?? 9999))
      setRows(built)
      setLoading(false)
    })()
  }, [])

  if (loading) return <p style={{ color: 'var(--muted)' }}>Loading\u2026</p>

  if (rows.length === 0)
    return (
      <div className="panel" style={{ padding: 32, textAlign: 'center' }}>
        <h1 className="display" style={{ fontSize: 28, margin: '0 0 8px' }}>No courses yet</h1>
        <p style={{ color: 'var(--muted)', margin: '0 0 20px' }}>
          Add a course, drop in its materials, and StudyOS builds the map.
        </p>
        <Link href="/courses" className="btn btn-accent">Add your first course</Link>
      </div>
    )

  return (
    <div>
      <h1 className="display" style={{ fontSize: 32, margin: '0 0 4px' }}>Where you actually stand</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 28px' }}>
        Sorted by what will hurt soonest. Green = locked, lime = in progress.
      </p>

      <div style={{ display: 'grid', gap: 16 }}>
        {rows.map(({ course, cov }) => {
          const urgent = cov.daysToExam !== null && cov.daysToExam <= 21 && cov.projectedSolidByExam < cov.examinable
          return (
            <Link key={course.id} href={`/courses/${course.id}`}
              className="panel" style={{ padding: 22, display: 'block', borderColor: urgent ? 'var(--danger)' : 'var(--line)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                <div>
                  <span className="mono" style={{ color: course.color, fontSize: 13 }}>{course.code}</span>
                  <h2 className="display" style={{ fontSize: 22, margin: '2px 0 0' }}>{course.title}</h2>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="mono" style={{ fontSize: 26, color: urgent ? 'var(--danger)' : 'var(--ink)' }}>
                    {cov.daysToExam ?? '\u2014'}<span style={{ fontSize: 12, color: 'var(--muted)' }}> d to exam</span>
                  </div>
                  <div className="label">{cov.daysToTest ?? '\u2014'} d to test</div>
                </div>
              </div>

              <p style={{ color: urgent ? 'var(--warn)' : 'var(--muted)', fontSize: 14, margin: '14px 0 12px' }}>{cov.headline}</p>
              <MasteryBar c={cov} />
              <div style={{ display: 'flex', gap: 14, marginTop: 10, fontSize: 12, color: 'var(--muted)' }}>
                <span><b style={{ color: 'var(--good)' }}>{cov.solid}</b> solid</span>
                <span><b style={{ color: 'var(--accent)' }}>{cov.learning}</b> learning</span>
                <span><b>{cov.untouched}</b> untouched</span>
                <span style={{ marginLeft: 'auto' }}>of {cov.examinable} examinable</span>
              </div>

              {cov.atRisk.length > 0 && (
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
                  <div className="label" style={{ marginBottom: 6 }}>Highest-frequency gaps</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {cov.atRisk.map((t) => (
                      <span key={t.title} className="tag" style={{ borderColor: t.exam_frequency >= 3 ? 'var(--danger)' : 'var(--line)' }}>
                        {t.title} \u00b7 {t.exam_frequency}\u00d7
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </Link>
          )
        })}
      </div>

      <div style={{ marginTop: 24, display: 'flex', gap: 12 }}>
        <Link href="/practice" className="btn btn-accent">Start today\u2019s drill</Link>
        <Link href="/courses" className="btn">Manage courses</Link>
      </div>
    </div>
  )
}
