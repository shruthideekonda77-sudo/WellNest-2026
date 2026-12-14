import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  FileText,
  Folder,
  Image as ImageIcon,
  Layers,
  Lock,
  Mic,
  Palette,
  PauseCircle,
  ShieldCheck,
  Sparkles,
  Video,
  XCircle,
} from 'lucide-react';
import { WellNestLogo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';

export function LandingPage() {
  const { user } = useAuth();
  const [activePreview, setActivePreview] = useState<'space' | 'studio' | 'daily' | 'calendar'>('space');
  const [infoModal, setInfoModal] = useState<'about' | 'privacy' | 'contact' | null>(null);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* 1. Premium Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="WellNest Home" className="shrink-0">
            <WellNestLogo size="md" />
          </Link>

          <nav className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm font-medium text-muted-foreground whitespace-nowrap">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#myspace" className="hover:text-foreground transition-colors">
              My Space
            </a>
            <a href="#creative" className="hover:text-foreground transition-colors">
              Creative Studio
            </a>
            <a href="#daily-journal" className="hover:text-foreground transition-colors">
              Daily Journal
            </a>
            <a href="#privacy" className="hover:text-foreground transition-colors">
              Privacy
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <Button asChild>
                <Link to="/app">
                  Open Workspace <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" asChild>
                  <Link to="/login">Sign In</Link>
                </Button>
                <Button asChild>
                  <Link to="/signup">
                    Get Started <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 3 & 4. Hero Section */}
      <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-b from-lavender-50/70 via-background to-cream-50/60 dark:from-lavender-700/10 dark:to-background">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <Badge variant="lavender" className="px-3 py-1 text-xs">
                Personal Digital Workspace
              </Badge>
              <h1 className="font-serif text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl leading-[1.08]">
                Your Life. <br />
                <span className="text-primary">Your Space.</span> Your Way.
              </h1>
              <p className="max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed">
                WellNest brings together customizable file organization, expressive multimedia diaries, an
                interactive Visual Diary Studio, honest daily goal planning, and linked reminders — all in one
                calm, private space built for students, professionals, creators, and everyday life.
              </p>

              {/* 5. Call-to-action buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button size="lg" asChild>
                  <Link to={user ? '/app' : '/signup'}>
                    Get Started Free <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link to="/login">Sign In</Link>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-sage-500" /> Row-Level Private Workspace
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-primary" /> AES-256-GCM File Locking
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Palette className="h-4 w-4 text-blush-500" /> Editable Visual Canvas
                </span>
              </div>
            </div>

            {/* Interactive Application Screen Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-border bg-card p-3 shadow-elevated">
                <div className="flex items-center justify-between border-b border-border/70 px-3 pb-3 pt-1">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-blush-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-cream-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-sage-300" />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ['space', 'My Space'],
                        ['studio', 'Visual Studio'],
                        ['daily', 'Daily Journal'],
                        ['calendar', 'Reminders'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActivePreview(key)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                          activePreview === key
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 rounded-2xl bg-cream-50 dark:bg-muted/40 p-5 min-h-[320px]">
                  {activePreview === 'space' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">MY SPACE / PERSONAL & WORK</p>
                          <h3 className="font-serif text-lg font-semibold">Custom Folders & Independent Files</h3>
                        </div>
                        <Badge variant="sage">Unlimited Structure</Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
                          <div className="rounded-lg bg-lavender-100 p-2 text-lavender-700">
                            <Folder className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">Semester Notes</p>
                            <p className="text-xs text-muted-foreground">4 files · Study</p>
                          </div>
                        </div>
                        <div className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
                          <div className="rounded-lg bg-blush-100 p-2 text-blush-500">
                            <Folder className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">Kyoto Autumn</p>
                            <p className="text-xs text-muted-foreground">Travel & Photos</p>
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <Lock className="h-4 w-4 text-primary" />
                            <div>
                              <p className="text-sm font-medium">Private Reflections Diary</p>
                              <p className="text-xs text-muted-foreground">AES-GCM Encrypted · Preview hidden</p>
                            </div>
                          </div>
                          <Badge variant="lavender">Locked</Badge>
                        </div>
                        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <FileText className="h-4 w-4 text-sage-500" />
                            <div>
                              <p className="text-sm font-medium">Q4 Product Architecture Notes</p>
                              <p className="text-xs text-muted-foreground">Meeting Notes · 2 attachments</p>
                            </div>
                          </div>
                          <Badge variant="cream">Open</Badge>
                        </div>
                      </div>
                    </div>
                  )}

                  {activePreview === 'studio' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">VISUAL DIARY STUDIO</p>
                          <h3 className="font-serif text-lg font-semibold">Editable Layers & Scrapbook Canvas</h3>
                        </div>
                        <Badge variant="blush">Every Object Editable</Badge>
                      </div>
                      <div className="grid grid-cols-12 gap-3">
                        <div className="col-span-4 space-y-2 rounded-xl border border-border bg-card p-3 text-xs">
                          <p className="font-semibold text-muted-foreground">ELEMENTS</p>
                          <div className="rounded-lg bg-lavender-50 px-2.5 py-1.5">Stickers & Washi</div>
                          <div className="rounded-lg bg-sage-50 px-2.5 py-1.5">Polaroid Frames</div>
                          <div className="rounded-lg bg-blush-50 px-2.5 py-1.5">Pinterest Inspiration</div>
                        </div>
                        <div className="col-span-8 rounded-xl border border-dashed border-lavender-300 bg-card p-4 relative min-h-[210px]">
                          <div className="inline-block -rotate-2 rounded-sm bg-blush-200/80 px-3 py-0.5 text-[10px] font-semibold">
                            Washi Tape
                          </div>
                          <h4 className="mt-2 font-serif text-base font-semibold text-foreground">
                            Sunday Botanical Walk
                          </h4>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <div className="rounded-lg border border-border bg-cream-100 p-2 text-center">
                              <ImageIcon className="mx-auto h-7 w-7 text-sage-500" />
                              <span className="mt-1 block text-[11px] text-muted-foreground">Draggable Photo</span>
                            </div>
                            <div className="rounded-lg border border-primary/40 bg-lavender-50 p-2 text-[11px]">
                              Selected Layer: x: 240, y: 118, rot: -4°
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activePreview === 'daily' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">DAILY JOURNAL · 4 STATUSES</p>
                          <h3 className="font-serif text-lg font-semibold">Intentional Planning & Postponement</h3>
                        </div>
                        <Badge variant="sage">2 of 4 Done</Badge>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-sm">
                          <span className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-sage-500" /> Finalize thesis literature outline
                          </span>
                          <Badge variant="sage">DONE</Badge>
                        </div>
                        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-sm">
                          <span className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-primary" /> Prepare client sprint review deck
                          </span>
                          <Badge variant="lavender">TO DO</Badge>
                        </div>
                        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-sm">
                          <span className="flex items-center gap-2">
                            <PauseCircle className="h-4 w-4 text-amber-500" /> Renew library books → Moved to Tomorrow
                          </span>
                          <Badge variant="cream">POSTPONED</Badge>
                        </div>
                        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-sm">
                          <span className="flex items-center gap-2">
                            <XCircle className="h-4 w-4 text-blush-500" /> Optional evening webinar
                          </span>
                          <Badge variant="blush">SKIPPED</Badge>
                        </div>
                      </div>
                    </div>
                  )}

                  {activePreview === 'calendar' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">CALENDAR & LINKED REMINDERS</p>
                          <h3 className="font-serif text-lg font-semibold">Never Miss Files, Deadlines, or Events</h3>
                        </div>
                        <Badge variant="lavender">In-App & Browser Alerts</Badge>
                      </div>
                      <div className="space-y-2.5">
                        <div className="rounded-xl border border-border bg-card p-3 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Bell className="h-4 w-4 text-primary" />
                            <div>
                              <p className="text-sm font-medium">Design Portfolio Interview</p>
                              <p className="text-xs text-muted-foreground">Linked to: Interview Prep Notes · 15m before</p>
                            </div>
                          </div>
                          <Badge variant="lavender">10:30 AM</Badge>
                        </div>
                        <div className="rounded-xl border border-border bg-card p-3 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <CalendarIcon className="h-4 w-4 text-sage-500" />
                            <div>
                              <p className="text-sm font-medium">Weekly Review & Gratitude</p>
                              <p className="text-xs text-muted-foreground">Repeats Weekly · Linked to Personal Diary</p>
                            </div>
                          </div>
                          <Badge variant="sage">Sunday</Badge>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Feature Overview */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <Badge variant="sage">All-in-One Workspace</Badge>
          <h2 className="mt-3 font-serif text-3xl font-semibold sm:text-4xl">
            Everything you need to organize work, studies, memories, and days.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Not limited to a single template or category. Customize folders, file types, creative spreads, and
            daily plans to fit your life.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Folder,
              color: 'bg-lavender-100 text-lavender-700',
              title: 'My Space File System',
              desc: 'Create nested folders, custom file types, meeting checklists, study notes, and independent files with grid or list views.',
            },
            {
              icon: BookOpen,
              color: 'bg-blush-100 text-blush-500',
              title: 'Creative Journals & Memories',
              desc: 'Write rich-text stories and attach photographs, videos, voice recordings, and documents with optional date & location metadata.',
            },
            {
              icon: Layers,
              color: 'bg-cream-200 text-foreground',
              title: 'Visual Diary Studio',
              desc: 'Design aesthetic multi-page spreads on an interactive canvas where every text, photo, sticker, frame, and washi tape stays editable.',
            },
            {
              icon: Sparkles,
              color: 'bg-lavender-100 text-lavender-700',
              title: 'Pinterest-Inspired Generator',
              desc: 'Upload a reference screenshot or pin URL to synthesize an original editable diary spread inspired by its palette and composition.',
            },
            {
              icon: CheckCircle2,
              color: 'bg-sage-100 text-sage-600',
              title: 'Daily Journal & Postponement',
              desc: 'Manage daily goals with To Do, Done, Postponed, and Skipped statuses while preserving original dates and postponement history.',
            },
            {
              icon: Lock,
              color: 'bg-sage-100 text-sage-600',
              title: 'Per-File Encryption',
              desc: 'Protect sensitive diaries with independent AES-256-GCM encryption, PBKDF2 key derivation, auto-lock, and recovery keys.',
            },
          ].map((feat) => (
            <Card key={feat.title} className="hover:shadow-soft transition-shadow">
              <CardContent className="p-6 space-y-3">
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${feat.color}`}>
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="font-serif text-xl font-semibold">{feat.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{feat.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 7. My Space Demonstration */}
      <section id="myspace" className="border-y border-border/60 bg-cream-50/70 dark:bg-muted/20 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <Badge variant="lavender">My Space</Badge>
            <h2 className="font-serif text-3xl font-semibold">Unlimited folders, custom file types, zero clutter.</h2>
            <p className="text-muted-foreground">
              Start with defaults like Personal Diary, Meeting Notes, Study Notes, Travel Journal, or Project
              Documentation — or define your own custom file types. Every file is independent with its own
              tags, reminders, cover, and optional password lock.
            </p>
            <ul className="space-y-2 text-sm text-foreground">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sage-500" /> Nested subfolders, duplicate, archive & restore
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sage-500" /> Export rich documents and spreads to PDF
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sage-500" /> Search, filter by type, and pin priorities
              </li>
            </ul>
          </div>
          <div className="lg:col-span-7 grid sm:grid-cols-3 gap-4">
            {[
              { name: 'Personal Diary', tag: 'Locked · AES-GCM', bg: 'bg-lavender-50 border-lavender-200', locked: true },
              { name: 'CS 401 Study Notes', tag: 'Study Notes', bg: 'bg-sage-50 border-sage-200', locked: false },
              { name: 'Studio Launch Plan', tag: 'Project Docs', bg: 'bg-blush-50 border-blush-200', locked: false },
            ].map((sample) => (
              <Card key={sample.name} className={`${sample.bg} dark:bg-card`}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <FileText className="h-5 w-5 text-primary" />
                    {sample.locked && <Lock className="h-4 w-4 text-primary" />}
                  </div>
                  <p className="font-serif text-base font-semibold">{sample.name}</p>
                  <Badge variant="outline">{sample.tag}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Creative Journaling & Visual Diary Studio Demonstration */}
      <section id="creative" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 grid grid-cols-2 gap-4">
            <Card className="bg-blush-50/70 dark:bg-card">
              <CardContent className="p-5 space-y-2">
                <ImageIcon className="h-5 w-5 text-blush-500" />
                <h4 className="font-serif font-semibold">Photos & Captions</h4>
                <p className="text-xs text-muted-foreground">Upload memories, crop, arrange, and caption.</p>
              </CardContent>
            </Card>
            <Card className="bg-lavender-50/70 dark:bg-card">
              <CardContent className="p-5 space-y-2">
                <Video className="h-5 w-5 text-primary" />
                <h4 className="font-serif font-semibold">Video Clips</h4>
                <p className="text-xs text-muted-foreground">Store and replay moments privately inside entries.</p>
              </CardContent>
            </Card>
            <Card className="bg-sage-50/70 dark:bg-card">
              <CardContent className="p-5 space-y-2">
                <Mic className="h-5 w-5 text-sage-600" />
                <h4 className="font-serif font-semibold">Voice Notes</h4>
                <p className="text-xs text-muted-foreground">Record audio directly in browser or upload clips.</p>
              </CardContent>
            </Card>
            <Card className="bg-cream-100/90 dark:bg-card">
              <CardContent className="p-5 space-y-2">
                <Palette className="h-5 w-5 text-primary" />
                <h4 className="font-serif font-semibold">Visual Canvas</h4>
                <p className="text-xs text-muted-foreground">Drag, rotate, layer, and export spreads as PNG/PDF.</p>
              </CardContent>
            </Card>
          </div>
          <div className="lg:col-span-6 order-1 lg:order-2 space-y-4">
            <Badge variant="blush">Creative Journaling & Studio</Badge>
            <h2 className="font-serif text-3xl font-semibold">
              Express yourself with rich writing, multimedia, and an editable design studio.
            </h2>
            <p className="text-muted-foreground">
              Choose from 12 starter templates — Vintage Diary, Travel Memories, Gratitude, Study, Meeting,
              Scrapbook, or Blank Page — or save your own custom layouts. Open any visual page in the studio
              to arrange stickers, frames, paper textures, drawings, and Pinterest-inspired layouts.
            </p>
          </div>
        </div>
      </section>

      {/* 9 & 10. Daily Journal & Calendar Demonstrations */}
      <section id="daily-journal" className="border-y border-border/60 bg-lavender-50/40 dark:bg-muted/20 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-2">
          <Card>
            <CardContent className="p-7 space-y-4">
              <Badge variant="sage">Daily Journal (Dedicated Planner)</Badge>
              <h3 className="font-serif text-2xl font-semibold">Honest progress, never lost history.</h3>
              <p className="text-sm text-muted-foreground">
                Separate from your creative diaries. Plan each morning with priorities and subtasks, and close
                each evening with structured reflections. When life shifts, postpone a task to tomorrow or a
                future date without erasing what happened today.
              </p>
              <div className="rounded-xl bg-cream-50 dark:bg-muted p-4 text-xs space-y-1.5">
                <p className="font-semibold">End-of-Day Reflection Prompts:</p>
                <p className="text-muted-foreground">
                  What did I accomplish? · What was difficult? · What did I postpone or skip? · What did I learn?
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-7 space-y-4">
              <Badge variant="lavender">Calendar & Reminders</Badge>
              <h3 className="font-serif text-2xl font-semibold">Every reminder linked to its context.</h3>
              <p className="text-sm text-muted-foreground">
                Track meetings, college schedules, interviews, birthdays, and deadlines across Month, Week, and
                Day views. Link reminders directly to any file or daily task, with snooze, dismiss, and
                browser notifications.
              </p>
              <div className="rounded-xl bg-cream-50 dark:bg-muted p-4 text-xs space-y-1.5">
                <p className="font-semibold">Flexible Repeating & Channels:</p>
                <p className="text-muted-foreground">
                  Never · Daily · Weekly · Monthly · Custom · In-app notification center & Browser alerts
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 11. Privacy & Security Highlights */}
      <section id="privacy" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-sage-200 bg-sage-50/60 dark:bg-card p-8 sm:p-12">
          <div className="max-w-3xl space-y-4">
            <Badge variant="sage">Privacy & Security Architecture</Badge>
            <h2 className="font-serif text-3xl font-semibold">Built from the ground up for personal ownership.</h2>
            <p className="text-muted-foreground">
              Every database row and storage object belongs strictly to your authenticated account via PostgreSQL
              Row Level Security. For extra-sensitive files, client-side AES-256-GCM encryption keeps content
              locked before it ever leaves your device.
            </p>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            <div className="rounded-2xl bg-card p-5 border border-border">
              <h4 className="font-semibold text-sm">Row Level Security (RLS)</h4>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Database policies isolate every user’s files, journals, tasks, and private storage paths.
              </p>
            </div>
            <div className="rounded-2xl bg-card p-5 border border-border">
              <h4 className="font-semibold text-sm">Client-Side AES-GCM Locking</h4>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Wrapping keys derived via PBKDF2-SHA256 (310,000 iterations) with unique salts and recovery keys.
              </p>
            </div>
            <div className="rounded-2xl bg-card p-5 border border-border">
              <h4 className="font-semibold text-sm">In-Memory Unlock & Auto-Lock</h4>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Unlocked keys remain in memory only and clear automatically on inactivity or logout.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 12. How It Works */}
      <section id="how-it-works" className="border-t border-border/60 bg-cream-50/60 dark:bg-muted/20 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto">
            <Badge variant="lavender">How It Works</Badge>
            <h2 className="mt-3 font-serif text-3xl font-semibold">Start organizing in under two minutes</h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Create your private account',
                body: 'Sign up with email verification to provision your isolated personal WellNest workspace.',
              },
              {
                step: '02',
                title: 'Shape My Space & Studios',
                body: 'Create folders, custom file types, rich multimedia diaries, or editable visual pages.',
              },
              {
                step: '03',
                title: 'Plan daily & stay reminded',
                body: 'Track daily goals with honest postponement history, linked calendar events, and insights.',
              },
            ].map((item) => (
              <Card key={item.step}>
                <CardContent className="p-6 space-y-2">
                  <span className="font-mono text-xs font-semibold text-primary">STEP {item.step}</span>
                  <h3 className="font-serif text-xl font-semibold">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 13. Footer */}
      <footer className="border-t border-border bg-card py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <WellNestLogo showTagline size="sm" />
          <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
            <button type="button" onClick={() => setInfoModal('about')} className="hover:text-foreground">
              About
            </button>
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <button type="button" onClick={() => setInfoModal('privacy')} className="hover:text-foreground">
              Privacy
            </button>
            <button type="button" onClick={() => setInfoModal('contact')} className="hover:text-foreground">
              Contact
            </button>
          </div>
          <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} WellNest. All rights reserved.</p>
        </div>
      </footer>

      <Dialog open={infoModal !== null} onOpenChange={(open) => !open && setInfoModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {infoModal === 'about' && 'About WellNest'}
              {infoModal === 'privacy' && 'Privacy & Data Security'}
              {infoModal === 'contact' && 'Contact WellNest'}
            </DialogTitle>
            <DialogDescription>
              {infoModal === 'about' &&
                'WellNest is a customizable personal digital workspace unifying files, creative diaries, visual design spreads, daily planning, and reminders.'}
              {infoModal === 'privacy' &&
                'Your workspace uses PostgreSQL Row Level Security, private storage buckets, and optional client-side AES-256-GCM encryption for locked files.'}
              {infoModal === 'contact' &&
                'Questions or feedback? Reach the WellNest product team at support@wellnest.app or inspect setup documentation in README.md.'}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  );
}
