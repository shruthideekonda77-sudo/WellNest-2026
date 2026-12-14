import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import {
  Bell,
  BellRing,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toIsoDate } from '@/lib/utils';
import { listFiles } from '@/services/spaceService';
import {
  createCalendarEvent,
  createReminder,
  deleteCalendarEvent,
  deleteReminder,
  isWebPushConfigured,
  listCalendarEvents,
  listReminders,
  requestBrowserNotificationPermission,
  subscribeToWebPush,
  updateReminderStatus,
} from '@/services/calendarService';
import type {
  CalendarCategory,
  CalendarEvent,
  Reminder,
  RepeatFrequency,
  WellNestFile,
} from '@/types/wellnest';

const CATEGORIES: CalendarCategory[] = [
  'meeting',
  'college',
  'interview',
  'appointment',
  'birthday',
  'deadline',
  'project',
  'personal',
  'custom',
];

export function CalendarRemindersPage() {
  const { user, preferences } = useAuth();
  const { toast } = useToast();

  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [files, setFiles] = useState<WellNestFile[]>([]);
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'denied'
  );

  // Create Event modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState<CalendarCategory>('meeting');
  const [evDate, setEvDate] = useState(() => toIsoDate(new Date()));
  const [evStart, setEvStart] = useState('10:00');
  const [evLocation, setEvLocation] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evFileId, setEvFileId] = useState('');

  // Create Reminder modal
  const [remModalOpen, setRemModalOpen] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remDesc, setRemDesc] = useState('');
  const [remDate, setRemDate] = useState(() => toIsoDate(new Date()));
  const [remTime, setRemTime] = useState('09:00');
  const [remRepeat, setRemRepeat] = useState<RepeatFrequency>('never');
  const [remAdvance, setRemAdvance] = useState(preferences?.default_reminder_minutes ?? 15);
  const [remFileId, setRemFileId] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [ev, rem, fl] = await Promise.all([
        listCalendarEvents(user.id),
        listReminders(user.id),
        listFiles(user.id),
      ]);
      setEvents(ev);
      setReminders(rem);
      setFiles(fl);
    } catch (err) {
      toast({ title: 'Could not load calendar', description: err instanceof Error ? err.message : '', variant: 'error' });
    }
  }, [user, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const calendarDays = useMemo(() => {
    if (viewMode === 'day') return [cursorDate];
    if (viewMode === 'week') {
      const start = startOfWeek(cursorDate);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const start = startOfWeek(startOfMonth(cursorDate));
    const end = endOfWeek(endOfMonth(cursorDate));
    return eachDayOfInterval({ start, end });
  }, [cursorDate, viewMode]);

  const upcomingReminders = reminders.filter((r) => r.status === 'pending' || r.status === 'snoozed');
  const completedReminders = reminders.filter((r) => r.status === 'completed' || r.status === 'dismissed');

  const handleCreateEvent = async () => {
    if (!user || !evTitle.trim()) return;
    const created = await createCalendarEvent(user.id, {
      title: evTitle.trim(),
      category: evCategory,
      event_date: evDate,
      start_time: evStart || null,
      location: evLocation.trim(),
      description: evDesc.trim(),
      related_file_id: evFileId || null,
    });
    setEvents((prev) => [...prev, created]);
    setEventModalOpen(false);
    setEvTitle('');
    setEvDesc('');
    setEvLocation('');
    toast({ title: 'Event added to calendar', variant: 'success' });
  };

  const handleCreateReminder = async () => {
    if (!user || !remTitle.trim()) return;
    const created = await createReminder(user.id, {
      title: remTitle.trim(),
      description: remDesc.trim(),
      remind_at: new Date(`${remDate}T${remTime}:00`).toISOString(),
      repeat_frequency: remRepeat,
      advance_minutes: remAdvance,
      related_file_id: remFileId || null,
      notify_in_app: true,
      notify_browser: permission === 'granted',
    });
    setReminders((prev) => [...prev, created]);
    setRemModalOpen(false);
    setRemTitle('');
    setRemDesc('');
    toast({ title: 'Reminder scheduled', variant: 'success' });
  };

  const handleEnableNotifications = async () => {
    const res = await requestBrowserNotificationPermission();
    setPermission(res);
    if (res === 'granted' && user) {
      const pushRes = await subscribeToWebPush(user.id);
      if (pushRes.supported) {
        toast({ title: 'Browser & Web Push notifications enabled', variant: 'success' });
      } else {
        toast({
          title: 'Browser notifications enabled (in-session)',
          description: pushRes.reason,
          variant: 'info',
        });
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-semibold">Calendar & Reminders</h1>
          <p className="text-sm text-muted-foreground">
            Track meetings, college schedules, interviews, birthdays, deadlines, and file-linked reminders.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleEnableNotifications}>
            <BellRing className="h-4 w-4" />
            {permission === 'granted' ? 'Browser Alerts On' : 'Enable Browser Alerts'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEventModalOpen(true)}>
            <CalendarIcon className="h-4 w-4" /> Add Event
          </Button>
          <Button size="sm" onClick={() => setRemModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Reminder
          </Button>
        </div>
      </div>

      {!isWebPushConfigured() && (
        <div className="rounded-2xl border border-lavender-200 bg-lavender-50/70 dark:bg-card px-4 py-3 text-xs text-muted-foreground">
          <strong>Notification Delivery Status:</strong> In-app notifications and browser alerts work whenever
          WellNest is open. Background Web Push notifications while the browser is closed require configuring
          VAPID keys (<code>VITE_VAPID_PUBLIC_KEY</code> &amp; server <code>VAPID_PRIVATE_KEY</code>).
        </div>
      )}

      {/* Calendar Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3">
        <div className="flex items-center gap-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={() =>
              setCursorDate((d) => (viewMode === 'month' ? subMonths(d, 1) : addDays(d, -7)))
            }
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="font-serif text-lg font-semibold min-w-[160px] text-center">
            {format(cursorDate, viewMode === 'day' ? 'EEEE, MMM d, yyyy' : 'MMMM yyyy')}
          </h2>
          <Button
            size="icon"
            variant="ghost"
            onClick={() =>
              setCursorDate((d) => (viewMode === 'month' ? addMonths(d, 1) : addDays(d, 7)))
            }
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="soft" onClick={() => setCursorDate(new Date())}>
            Today
          </Button>
        </div>

        <div className="inline-flex rounded-xl border border-border p-1">
          {(['month', 'week', 'day'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`rounded-lg px-3 py-1 text-xs font-medium capitalize ${
                viewMode === m ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Calendar Grid + Reminders Column */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div
            className={`grid gap-2 ${
              viewMode === 'day' ? 'grid-cols-1' : 'grid-cols-7'
            }`}
          >
            {viewMode !== 'day' &&
              ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="text-center text-xs font-semibold text-muted-foreground py-1">
                  {d}
                </div>
              ))}

            {calendarDays.map((day) => {
              const iso = toIsoDate(day);
              const dayEvents = events.filter((e) => e.event_date === iso);
              const dayReminders = upcomingReminders.filter(
                (r) => toIsoDate(new Date(r.remind_at)) === iso
              );
              const isToday = isSameDay(day, new Date());
              const inMonth = isSameMonth(day, cursorDate);

              return (
                <div
                  key={iso}
                  className={`rounded-xl border p-2 ${
                    viewMode === 'day' ? 'min-h-[260px]' : 'min-h-[92px]'
                  } ${
                    isToday
                      ? 'border-primary bg-lavender-50/60 dark:bg-lavender-700/20'
                      : inMonth
                        ? 'border-border bg-card'
                        : 'border-border/50 bg-muted/20 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-medium mb-1">
                    <span>{format(day, 'd')}</span>
                  </div>
                  <div className="space-y-1">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="group flex items-center justify-between rounded-md bg-lavender-100 dark:bg-lavender-700/30 px-1.5 py-0.5 text-[11px]"
                      >
                        <span className="truncate font-medium">{ev.title}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteCalendarEvent(ev.id);
                            setEvents((prev) => prev.filter((x) => x.id !== ev.id));
                          }}
                          className="opacity-0 group-hover:opacity-100 text-destructive ml-1"
                          aria-label="Delete event"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    {dayReminders.map((r) => (
                      <div
                        key={r.id}
                        className="truncate rounded-md bg-sage-100 dark:bg-sage-600/30 px-1.5 py-0.5 text-[10px]"
                      >
                        🔔 {r.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Reminders Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" /> Upcoming Reminders ({upcomingReminders.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {upcomingReminders.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4">No active reminders.</p>
              ) : (
                upcomingReminders.map((r) => (
                  <div key={r.id} className="rounded-xl border border-border p-3 text-xs space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm">{r.title}</p>
                        <p className="text-muted-foreground">
                          {format(parseISO(r.remind_at), 'MMM d, yyyy · h:mm a')}
                        </p>
                      </div>
                      <Badge variant="lavender">{r.repeat_frequency}</Badge>
                    </div>
                    {r.description && <p className="text-muted-foreground">{r.description}</p>}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          const updated = await updateReminderStatus(r, 'completed');
                          setReminders((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
                          toast({ title: 'Reminder completed', variant: 'success' });
                        }}
                      >
                        <Check className="h-3 w-3" /> Complete
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const updated = await updateReminderStatus(r, 'snoozed', 15);
                          setReminders((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
                          toast({ title: 'Snoozed +15 minutes', variant: 'info' });
                        }}
                      >
                        <Clock className="h-3 w-3" /> +15m
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          const updated = await updateReminderStatus(r, 'dismissed');
                          setReminders((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
                        }}
                      >
                        Dismiss
                      </Button>
                      {r.related_file_id && (
                        <Link
                          to={`/app/space/file/${r.related_file_id}`}
                          className="inline-flex items-center gap-1 text-primary font-medium hover:underline ml-auto"
                        >
                          Open File <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                      {r.related_task_id && (
                        <Link
                          to="/app/daily"
                          className="inline-flex items-center gap-1 text-primary font-medium hover:underline ml-auto"
                        >
                          Open Task <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Completed & Dismissed</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-60 overflow-y-auto">
              {completedReminders.length === 0 ? (
                <p className="text-xs text-muted-foreground">None yet.</p>
              ) : (
                completedReminders.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2 text-xs"
                  >
                    <span className="truncate line-through text-muted-foreground">{r.title}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await deleteReminder(r.id);
                        setReminders((prev) => prev.filter((x) => x.id !== r.id));
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add Event Dialog */}
      <Dialog open={eventModalOpen} onOpenChange={setEventModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Calendar Event</DialogTitle>
            <DialogDescription>Meetings, classes, interviews, birthdays, or project deadlines.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Event title" />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={evCategory}
                onChange={(e) => setEvCategory(e.target.value as CalendarCategory)}
                className="h-10 rounded-xl border border-input bg-background px-3 text-sm capitalize"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <Input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input type="time" value={evStart} onChange={(e) => setEvStart(e.target.value)} />
              <Input
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="Location or link"
              />
            </div>
            <select
              value={evFileId}
              onChange={(e) => setEvFileId(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="">Link to file (optional)</option>
              {files.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>
            <Textarea value={evDesc} onChange={(e) => setEvDesc(e.target.value)} placeholder="Notes..." />
            <Button className="w-full" onClick={handleCreateEvent}>
              Save Event
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Reminder Dialog */}
      <Dialog open={remModalOpen} onOpenChange={setRemModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Reminder</DialogTitle>
            <DialogDescription>Schedule one-time or recurring alerts linked to any file.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="Reminder title"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input type="date" value={remDate} onChange={(e) => setRemDate(e.target.value)} />
              <Input type="time" value={remTime} onChange={(e) => setRemTime(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={remRepeat}
                onChange={(e) => setRemRepeat(e.target.value as RepeatFrequency)}
                className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="never">Never repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="custom">Custom interval</option>
              </select>
              <Input
                type="number"
                min={0}
                value={remAdvance}
                onChange={(e) => setRemAdvance(Number(e.target.value) || 0)}
                placeholder="Advance mins"
              />
            </div>
            <select
              value={remFileId}
              onChange={(e) => setRemFileId(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="">Link to file (optional)</option>
              {files.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>
            <Textarea
              value={remDesc}
              onChange={(e) => setRemDesc(e.target.value)}
              placeholder="Description..."
            />
            <Button className="w-full" onClick={handleCreateReminder}>
              Schedule Reminder
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
