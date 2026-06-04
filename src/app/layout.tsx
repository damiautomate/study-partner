import type { Metadata } from 'next'
import { Fraunces, Hanken_Grotesk, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import Link from 'next/link'

const display = Fraunces({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-display' })
const body = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-body' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

export const metadata: Metadata = {
  title: 'StudyOS',
  description: 'Map every course. Drill what the exam asks. Beat the deadline.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <nav style={{ borderBottom: '1px solid var(--line)' }}>
          <div className="container" style={{ display: 'flex', alignItems: 'center', gap: 24, height: 64 }}>
            <Link href="/" className="display" style={{ fontWeight: 700, fontSize: 20 }}>
              Study<span style={{ color: 'var(--accent)' }}>OS</span>
            </Link>
            <div style={{ display: 'flex', gap: 18, fontSize: 14, color: 'var(--muted)' }}>
              <Link href="/">Dashboard</Link>
              <Link href="/courses">Courses</Link>
              <Link href="/practice">Practice</Link>
            </div>
          </div>
        </nav>
        <main className="container" style={{ padding: '32px 20px 80px' }}>{children}</main>
      </body>
    </html>
  )
}
