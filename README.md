# WellNest — Your Life. Your Space. Your Way.

WellNest is an all-in-one customizable personal digital workspace for organizing files and folders, writing multimedia journals, designing editable visual diary pages, managing daily goals with postponement history, and scheduling linked calendar reminders.

---

## Features Implemented

1. **Public Landing Page & Authentication**
   - Editorial landing page with interactive previews of My Space, Visual Diary Studio, Daily Journal, and Calendar & Reminders.
   - Real Supabase Auth flows: Sign Up, Email Verification, Sign In, Forgot Password, Reset Password, Protected Routes, and Logout.
2. **Home Dashboard**
   - Personalized greeting, current date, daily progress summary, today’s goals, upcoming reminders, upcoming events, pinned files, recently opened files, recently updated journals, recently saved memories, and quick-create actions.
3. **My Space (Personal File Management)**
   - Unlimited nested folders, custom icons/covers, duplicate/archive/restore/delete.
   - Independent files with 11 default file types plus custom user-defined file types.
   - Grid & list views, search, type filtering, sorting, pinning, and PDF export.
4. **Creative Journaling & Multimedia**
   - 12 built-in starter journal templates + save & reuse custom templates.
   - Tiptap rich-text editor with headings, formatting, lists, alignment, and links.
   - Private storage uploads for photos (with zoom/crop metadata & captions), videos (with progress & playback), browser microphone voice recording & audio playback, and documents. Journal-entry media is scoped to its entry; Visual Diary media is scoped to its individual canvas page.
5. **Visual Diary Studio & Pinterest-Inspired Layout Generator**
   - Interactive Konva canvas where every heading, text box, photo, sticker, character, frame, shape, washi tape, and freehand drawing remains independently editable.
   - Undo/redo, multi-page spreads, zoom, guides, layer ordering, PNG & PDF export, and reusable canvas templates that can be applied to a new or existing diary. Template photos are copied into the target diary and signed image URLs are refreshed when pages load.
   - Secure server-side `pinterest-analyze` Edge Function (uses `GEMINI_API_KEY` on the server) to analyze a reference image or accessible Pinterest URL and synthesize an original editable layout.
6. **Daily Journal (Dedicated Planner)**
   - Separate section with date navigation, morning goal, tasks with subtasks & priorities, and four mandatory statuses: `TO DO`, `DONE`, `POSTPONED`, `SKIPPED`.
   - Postponement preserves the original task and date, creates a linked task on the destination date, and records full `task_status_history`.
   - Six end-of-day reflection prompts and daily/weekly/monthly completion summaries.
7. **Calendar & Reminders**
   - Month, Week, and Day views for meetings, college schedules, interviews, birthdays, deadlines, and personal events.
   - Reminders with repeating schedules, snooze, dismiss, complete, clickable links back to files/tasks, in-app alerts, browser notifications, and optional Web Push service worker (`public/sw.js`).
8. **Genuine Individual File Encryption**
   - Client-side AES-256-GCM encryption via Web Crypto API with PBKDF2-SHA256 (310,000 iterations), unique random salts, and a one-time recovery key.
   - Recovery keys can unlock a diary and reset its diary password without decrypting or losing its contents. Unlocked keys stay strictly in memory (`unlockedKeyStore`) and clear on manual lock, inactivity timeout, or logout.
9. **Insights & Settings**
   - Recharts completion & postponement trends, file composition charts, memory timeline, theme & dark mode switcher, JSON workspace export, and Edge Function account deletion.

---

## Project Structure

```
├── public/
│   └── sw.js                          # Service worker for notifications & Web Push
├── supabase/
│   ├── migrations/
│   │   ├── 0001_initial_schema.sql    # Relational tables, foreign keys, indexes, triggers
│   │   ├── 0002_rls_and_storage.sql   # Row Level Security & private storage bucket policies
│   │   ├── 0003_seed_templates.sql    # 12 starter journal templates
│   │   └── 0004_visual_diary_page_media.sql # Page-specific Visual Diary attachments
│   └── functions/
│       ├── pinterest-analyze/         # Server-side Gemini image analysis -> editable JSON
│       ├── account-delete/            # Authenticated account + storage cleanup
│       └── send-push/                 # Server-side VAPID Web Push dispatcher
└── src/
    ├── components/                    # Reusable UI primitives, layouts, editors, lock modal
    ├── contexts/                      # AuthContext (session, profile, theme, auto-lock)
    ├── lib/                           # Supabase client, Web Crypto AES-GCM engine, Zod schemas
    ├── pages/                         # Landing, Auth, and all Dashboard sections
    ├── services/                      # Typed Supabase API & storage service modules
    └── types/                         # TypeScript domain models
```

---

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Supabase Backend
1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Run the SQL migrations in order via the Supabase SQL Editor or Supabase CLI:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_and_storage.sql`
   - `supabase/migrations/0003_seed_templates.sql`
   - `supabase/migrations/0004_visual_diary_page_media.sql`
3. Copy `.env.example` to `.env.local` and supply your public project credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

### 3. Deploy Edge Functions & Server Secrets (Optional / Advanced Features)
Set secrets securely in Supabase (never in `.env.local` with `VITE_`):
- `GEMINI_API_KEY`: Enables AI-generated editable spreads in `pinterest-analyze`.
- `SUPABASE_SERVICE_ROLE_KEY`: Required by `account-delete` and `send-push`.
- `VITE_VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY`: Required only for background Web Push notifications while the browser is closed.

```bash
supabase secrets set GEMINI_API_KEY=your-gemini-api-key
supabase functions deploy pinterest-analyze
supabase functions deploy account-delete
supabase functions deploy send-push
```

### 4. Run & Build
```bash
npm run dev       # Start local development server
npm run typecheck # Run TypeScript strict type checking
npm run lint      # Run ESLint
npm test          # Run Vitest unit & component test suite
npm run build     # Build production bundle
```
