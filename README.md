# StudyOS

Map every course → drill what the exam actually asks → beat the deadline.
Built for any course, multi-user-ready from the first table. (Rename freely.)

Stack: Next.js 15 (App Router) · Supabase (Postgres + Auth + RLS) · Anthropic · Vercel.

## What it does today
1. **Add a course** with its real semester dates (week 1 start, test week, exam week).
2. **Drop in materials** (paste text or upload .txt/.md) tagged by type — slides, textbook, past_exam, etc.
3. **Build the map**: Anthropic reads the pile and returns an *ordered list of examinable topics*, each tagged with how many past papers it appears in (`exam_frequency`), plus extracted past questions + fresh practice questions with full worked solutions.
4. **Drill** (`/practice`): one problem at a time, a timer, reveal the worked solution, rate yourself honestly (cold / with help / couldn't). That updates topic mastery.
5. **Dashboard**: per course — *days to exam, topics locked vs examinable, your pace, and the projection*: "at this pace you'll reach 6 of 11, leaving 5 unlocked — and the top gap appears in 4 past papers." Sorted by what hurts soonest.
6. **Where is this used?** On any topic you've locked, generate a real-world application card — a reward for finishing the hard part, not a replacement for it.

## Setup (all browser, no terminal)
1. Create a project at supabase.com.
2. SQL Editor → paste `supabase/schema.sql` → Run.
3. Authentication → Providers → enable **Email** (magic link). Add your deploy URL under URL Configuration → Redirect URLs.
4. Project Settings → API → copy the **Project URL** and **anon public** key.
5. Push this repo to GitHub, import into Vercel.
6. In Vercel → Settings → Environment Variables, set everything in `.env.example` (Supabase URL + anon key, `ANTHROPIC_API_KEY`). Deploy.
7. Open the site → sign in with your email → add a course.

## Data model (one line each)
`courses` (code, title, kind, dates) · `materials` (typed, raw_text, processed) · `topics` (ordered, mastery, exam_frequency) · `questions` (past vs generated, worked_solution) · `attempts` (self_rating, seconds) · `application_cards`. Every row carries `user_id`; RLS restricts each row to its owner.

## Roadmap (next, in order)
- **Rich ingestion**: parse PDF (textbooks, past papers) and PPTX (slides) server-side, plus **Google Drive folder sync** so you point at a course folder and it pulls + extracts automatically. (Today: paste / .txt — the loop runs end-to-end now; this just removes the copy-paste.)
- **Analytics**: pace over time, time-per-topic, weak-spot trends.
- **Open to classmates**: signups + an option to clone one person's processed course to others (RLS already in place).
- **Optional nudges**: wire the existing GoalForge WhatsApp coach to the coverage gaps.
