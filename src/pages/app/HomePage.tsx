import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Lock,
  NotebookPen,
  Palette,
  Pin,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toIsoDate } from '@/lib/utils';
import { listFiles, listRecentMediaAttachments } from '@/services/spaceService';
import { computeDailyStats, getDailyPlan, listTasksForDate } from '@/services/dailyService';
import { listCalendarEvents, listReminders } from '@/services/calendarService';
import type {
  CalendarEvent,
  DailyPlan,
  DailyTask,
  MediaAttachment,
  Reminder,
  WellNestFile,
} from '@/types/wellnest';

export function HomePage() {
  const { user, profile } = useAuth();
  const todayIso = toIsoDate(new Date());

  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState<WellNestFile[]>([]);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [memories, setMemories] = useState<MediaAttachment[]>([]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    Promise.all([
      listFiles(user.id),
      listTasksForDate(user.id, todayIso),
      getDailyPlan(user.id, todayIso),
      listReminders(user.id),
      listCalendarEvents(user.id),
      listRecentMediaAttachments(user.id, 6),
    ])
      .then(([filesRes, tasksRes, planRes, remRes, evRes, memRes]) => {
        if (!active) return;
        setFiles(filesRes.filter((f) => !f.is_archived));
        setTasks(tasksRes);
        setPlan(planRes);
        setReminders(remRes.filter((r) => r.status === 'pending').slice(0, 4));
        setEvents(evRes.filter((e) => e.event_date >= todayIso).slice(0, 4));
        setMemories(memRes);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, todayIso]);

  const stats = computeDailyStats(tasks);
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'there';

  const pinnedFiles = files.filter((f) => f.is_pinned).slice(0, 4);
  const recentFiles = [...files]
    .sort((a, b) => new Date(b.last_opened_at).getTime() - new Date(a.last_opened_at).getTime())
    .slice(0, 4);
  const recentJournals = files
    .filter((f) => f.file_type.toLowerCase().includes('journal') || f.file_type.toLowerCase().includes('diary'))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Header Welcome & Quick-Create */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between rounded-3xl border border-border bg-gradient-to-br from-lavender-50 via-card to-cream-50 dark:from-lavender-700/15 dark:via-card dark:to-card p-6 shadow-card">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold">
            Welcome back, {displayName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {plan?.daily_goal
              ? `Today’s focus: ${plan.daily_goal}`
              : 'Set today’s goals, organize your space, or preserve a new memory.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" asChild>
            <Link to="/app/space?create=file">
              <FilePlus2 className="h-4 w-4" /> New File
            </Link>
          </Button>
          <Button size="sm" variant="soft" asChild>
            <Link to="/app/space?create=visual">
              <Palette className="h-4 w-4" /> Visual Diary
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to="/app/daily">
              <NotebookPen className="h-4 w-4" /> Plan Today
            </Link>
          </Button>
        </div>
      </div>

      {/* Daily Progress & Today's Goals + Reminders + Events */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Today’s Goals & Progress</CardTitle>
              <Badge variant="sage">{stats.completionRate}% done</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-sage-500 transition-all"
                style={{ width: `${stats.completionRate}%` }}
              />
            </div>
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="rounded-xl bg-muted/60 p-2">
                <p className="font-semibold">{stats.pending}</p>
                <p className="text-muted-foreground">To Do</p>
              </div>
              <div className="rounded-xl bg-sage-50 dark:bg-sage-600/20 p-2">
                <p className="font-semibold text-sage-600 dark:text-sage-200">{stats.completed}</p>
                <p className="text-muted-foreground">Done</p>
              </div>
              <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 p-2">
                <p className="font-semibold text-amber-700 dark:text-amber-300">{stats.postponed}</p>
                <p className="text-muted-foreground">Moved</p>
              </div>
              <div className="rounded-xl bg-blush-50 dark:bg-blush-500/20 p-2">
                <p className="font-semibold text-blush-500">{stats.skipped}</p>
                <p className="text-muted-foreground">Skipped</p>
              </div>
            </div>

            {tasks.length === 0 ? (
              <p className="text-xs text-muted-foreground pt-1">
                No tasks for today yet.{' '}
                <Link to="/app/daily" className="text-primary font-medium hover:underline">
                  Add your first goal →
                </Link>
              </p>
            ) : (
              <ul className="space-y-1.5 pt-1">
                {tasks.slice(0, 3).map((t) => (
                  <li key={t.id} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 truncate">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          t.status === 'done' ? 'text-sage-500' : 'text-muted-foreground'
                        }`}
                      />
                      <span className={t.status === 'done' ? 'line-through text-muted-foreground' : ''}>
                        {t.title}
                      </span>
                    </span>
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {t.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Upcoming Reminders</CardTitle>
              <Link to="/app/calendar" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {reminders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                <Bell className="mx-auto h-5 w-5 mb-1.5 opacity-60" />
                No pending reminders. Schedule one for a file, deadline, or routine.
              </div>
            ) : (
              <div className="space-y-2.5">
                {reminders.map((r) => (
                  <div key={r.id} className="flex items-start justify-between rounded-xl bg-muted/50 p-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{r.title}</p>
                      <p className="text-muted-foreground">{format(new Date(r.remind_at), 'MMM d, h:mm a')}</p>
                    </div>
                    <Badge variant="lavender">{r.repeat_frequency}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Upcoming Events & Meetings</CardTitle>
              <Link to="/app/calendar" className="text-xs font-medium text-primary hover:underline">
                Calendar
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                <CalendarIcon className="mx-auto h-5 w-5 mb-1.5 opacity-60" />
                No upcoming meetings or events scheduled.
              </div>
            ) : (
              <div className="space-y-2.5">
                {events.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between rounded-xl bg-muted/50 p-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{ev.title}</p>
                      <p className="text-muted-foreground">
                        {ev.event_date} {ev.start_time ? `· ${ev.start_time.slice(0, 5)}` : ''}
                      </p>
                    </div>
                    <Badge variant="cream">{ev.category}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pinned, Recently Opened, Recently Updated Journals, Recently Saved Memories */}
      {!loading && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Pin className="h-4 w-4 text-primary" /> Important Pinned Files
                </CardTitle>
                <Link to="/app/space" className="text-xs font-medium text-primary hover:underline">
                  My Space
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {pinnedFiles.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4">
                  Pin important diaries, checklists, or study guides in My Space to keep them handy here.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {pinnedFiles.map((file) => (
                    <Link
                      key={file.id}
                      to={`/app/space/file/${file.id}`}
                      className="flex items-center justify-between rounded-xl border border-border p-3 hover:bg-muted/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{file.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{file.file_type}</p>
                      </div>
                      {file.is_locked ? (
                        <Lock className="h-4 w-4 text-primary shrink-0" />
                      ) : (
                        <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-sage-500" /> Recently Opened Files
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentFiles.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4">
                  Your workspace is ready! Create your first file or journal in My Space.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {recentFiles.map((file) => (
                    <Link
                      key={file.id}
                      to={`/app/space/file/${file.id}`}
                      className="flex items-center justify-between rounded-xl border border-border p-3 hover:bg-muted/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{file.title}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {file.is_locked ? 'Protected file' : file.file_type}
                        </p>
                      </div>
                      {file.is_locked ? (
                        <Lock className="h-4 w-4 text-primary shrink-0" />
                      ) : (
                        <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blush-500" /> Recently Updated Journals
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentJournals.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4">
                  No journals created yet. Pick from 12 starter templates in My Space.
                </p>
              ) : (
                <div className="space-y-2">
                  {recentJournals.map((j) => (
                    <Link
                      key={j.id}
                      to={`/app/space/file/${j.id}`}
                      className="flex items-center justify-between rounded-xl bg-muted/40 px-3.5 py-2.5 hover:bg-muted transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{j.title}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {j.is_locked ? 'Encrypted preview hidden' : j.plain_preview || 'Open journal'}
                        </p>
                      </div>
                      <Badge variant="blush">{j.file_type}</Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" /> Recently Saved Memories
              </CardTitle>
            </CardHeader>
            <CardContent>
              {memories.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4">
                  Photos, voice notes, and video clips attached to your journals appear here.
                </p>
              ) : (
                <div className="space-y-2">
                  {memories.map((m) => (
                    <Link
                      key={m.id}
                      to={`/app/space/file/${m.file_id}`}
                      className="flex items-center justify-between rounded-xl bg-muted/40 px-3.5 py-2 text-xs hover:bg-muted"
                    >
                      <span className="font-medium truncate">{m.caption || m.file_name}</span>
                      <Badge variant="outline" className="uppercase text-[10px]">
                        {m.media_type}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
