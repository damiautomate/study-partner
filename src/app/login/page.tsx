'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function Login() {
  const supabase = createClient()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState('')

  async function send() {
    setErr('')
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined },
    })
    if (error) setErr(error.message); else setSent(true)
  }

  return (
    <div style={{ maxWidth: 380, margin: '60px auto' }}>
      <h1 className="display" style={{ fontSize: 30, textAlign: 'center' }}>Study<span style={{ color: 'var(--accent)' }}>OS</span></h1>
      <p style={{ color: 'var(--muted)', textAlign: 'center', marginBottom: 24 }}>Map every course. Drill what the exam asks.</p>
      <div className="panel" style={{ padding: 24 }}>
        {sent ? (
          <p style={{ textAlign: 'center' }}>Check your email for the sign-in link.</p>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            <div><div className="label">Email</div><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
            <button className="btn btn-accent" onClick={send} disabled={!email}>Send magic link</button>
            {err && <p style={{ color: 'var(--danger)', fontSize: 13, margin: 0 }}>{err}</p>}
          </div>
        )}
      </div>
    </div>
  )
}
