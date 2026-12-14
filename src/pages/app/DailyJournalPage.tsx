import { useCallback, useEffect, useState } from 'react';
import { addDays, endOfMonth, format, parseISO, startOfMonth, subDays } from 'date-fns';
import {
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  PauseCircle,
  Plus,
  Save,
  Trash2,
  XCircle,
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
import {
  computeDailyStats,
  createDailyTask,
  deleteDailyTask,
  getDailyPlan,
  getTaskHistory,
  listTasksForDate,
  listTasksInRange,
  postponeDailyTask,
  transitionTaskStatus,
  updateDailyTask,
  upsertDailyPlan,
} from '@/services/dailyService';
import { createReminder } from '@/services/calendarService';
import type {
  DailyPlan,
  DailyTask,
  SubtaskItem,
  TaskPriority,
  TaskStatusHistory,
} from '@/types/wellnest';

export function DailyJournalPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState(() => toIsoDate(new Date()));
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [weekTasks, setWeekTasks] = useState<DailyTask[]>([]);
  const [monthTasks, setMonthTasks] = useState<DailyTask[]>([]);
  const [plan, setPlan] = useState<Partial<DailyPlan>>({
    daily_goal: '',
    reflection_accomplished: '',
    reflection_difficult: '',
    reflection_postponed: '',
    reflection_skipped: '',
    reflection_learned: '',
    reflection_tomorrow: '',
  });
  const [loading, setLoading] = useState(true);
  const [savingPlan, setSavingPlan] = useState(false);

  // Add Task Form
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [newTime, setNewTime] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newSubtasksText, setNewSubtasksText] = useState('');

  // Postpone Dialog
  const [postponeTarget, setPostponeTarget] = useState<DailyTask | null>(null);
  const [postponeDate, setPostponeDate] = useState(() => toIsoDate(addDays(new Date(), 1)));
  const [postponeReason, setPostponeReason] = useState('');

  // Skip Dialog
  const [skipTarget, setSkipTarget] = useState<DailyTask | null>(null);
  const [skipReason, setSkipReason] = useState('');

  // History Dialog
  const [historyTarget, setHistoryTarget] = useState<DailyTask | null>(null);
  const [historyRows, setHistoryRows] = useState<TaskStatusHistory[]>([]);

  const loadDay = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const currentObj = parseISO(selectedDate);
      const weekStart = toIsoDate(subDays(currentObj, 6));
      const monthStart = toIsoDate(startOfMonth(currentObj));
      const monthEnd = toIsoDate(endOfMonth(currentObj));

      const [dayTasks, dayPlan, wTasks, mTasks] = await Promise.all([
        listTasksForDate(user.id, selectedDate),
        getDailyPlan(user.id, selectedDate),
        listTasksInRange(user.id, weekStart, selectedDate),
        listTasksInRange(user.id, monthStart, monthEnd),
      ]);

      setTasks(dayTasks);
      setWeekTasks(wTasks);
      setMonthTasks(mTasks);
      setPlan(
        dayPlan ?? {
          daily_goal: '',
          reflection_accomplished: '',
          reflection_difficult: '',
          reflection_postponed: '',
          reflection_skipped: '',
          reflection_learned: '',
          reflection_tomorrow: '',
        }
      );
    } catch (err) {
      toast({
        title: 'Could not load Daily Journal',
        description: err instanceof Error ? err.message : '',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [user, selectedDate, toast]);

  useEffect(() => {
    loadDay();
  }, [loadDay]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newTitle.trim()) return;
    const subtasks: SubtaskItem[] = newSubtasksText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title) => ({ id: crypto.randomUUID(), title, done: false }));

    try {
      const created = await createDailyTask(user.id, {
        plan_date: selectedDate,
        title: newTitle.trim(),
        notes: newNotes.trim(),
        priority: newPriority,
        due_time: newTime || null,
        subtasks,
      });
      setTasks((prev) => [...prev, created]);
      setNewTitle('');
      setNewNotes('');
      setNewTime('');
      setNewSubtasksText('');
      toast({ title: 'Task added to daily plan', variant: 'success' });
    } catch (err) {
      toast({ title: 'Failed to add task', description: err instanceof Error ? err.message : '', variant: 'error' });
    }
  };

  const handleSavePlan = async () => {
    if (!user) return;
    setSavingPlan(true);
    try {
      const saved = await upsertDailyPlan(user.id, selectedDate, {
        daily_goal: plan.daily_goal || '',
        reflection_accomplished: plan.reflection_accomplished || '',
        reflection_difficult: plan.reflection_difficult || '',
        reflection_postponed: plan.reflection_postponed || '',
        reflection_skipped: plan.reflection_skipped || '',
        reflection_learned: plan.reflection_learned || '',
        reflection_tomorrow: plan.reflection_tomorrow || '',
      });
      setPlan(saved);
      toast({ title: 'Daily goals & reflections saved', variant: 'success' });
    } catch (err) {
      toast({ title: 'Save failed', description: err instanceof Error ? err.message : '', variant: 'error' });
    } finally {
      setSavingPlan(false);
    }
  };

  const stats = computeDailyStats(tasks);
  const weekStats = computeDailyStats(weekTasks);
  const monthStats = computeDailyStats(monthTasks);

  return (
    <div className="space-y-6">
      {/* Header & Date Navigator */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-semibold">Daily Journal</h1>
          <p className="text-sm text-muted-foreground">
            Set daily intentions, track tasks with honest postponement history, and reflect gently each evening.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-1.5 shadow-sm">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setSelectedDate(toIsoDate(subDays(parseISO(selectedDate), 1)))}
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2 px-2">
            <CalendarIcon className="h-4 w-4 text-primary" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="bg-transparent text-sm font-medium focus:outline-none"
              aria-label="Select journal date"
            />
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setSelectedDate(toIsoDate(addDays(parseISO(selectedDate), 1)))}
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="soft" onClick={() => setSelectedDate(toIsoDate(new Date()))}>
            Today
          </Button>
        </div>
      </div>

      {/* Progress & Weekly/Monthly Summaries */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{format(parseISO(selectedDate), 'MMM d')} Progress</span>
              <Badge variant="sage">{stats.completionRate}%</Badge>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-sage-500 transition-all" style={{ width: `${stats.completionRate}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.completed} done · {stats.pending} to do · {stats.postponed} postponed · {stats.skipped} skipped
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs text-muted-foreground">7-Day Summary</p>
            <p className="font-serif text-2xl font-semibold">{weekStats.completionRate}%</p>
            <p className="text-xs text-muted-foreground">
              {weekStats.completed} of {weekStats.total} tasks completed
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs text-muted-foreground">Monthly Summary</p>
            <p className="font-serif text-2xl font-semibold">{monthStats.completionRate}%</p>
            <p className="text-xs text-muted-foreground">
              {monthStats.completed} done · {monthStats.postponed} postponed
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Morning Goal + Tasks */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Morning Goal & Focus</CardTitle>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Input
                value={plan.daily_goal || ''}
                onChange={(e) => setPlan((p) => ({ ...p, daily_goal: e.target.value }))}
                placeholder="What is the main intention for this day?"
              />
              <Button onClick={handleSavePlan} disabled={savingPlan}>
                <Save className="h-4 w-4" /> Save
              </Button>
            </CardContent>
          </Card>

          {/* Add Task Form */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Add Daily Task</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddTask} className="space-y-3">
                <div className="grid sm:grid-cols-12 gap-2">
                  <Input
                    className="sm:col-span-6"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Task title..."
                  />
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                    className="sm:col-span-3 h-10 rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                  </select>
                  <Input
                    type="time"
                    className="sm:col-span-3"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                  />
                </div>
                <div className="grid sm:grid-cols-12 gap-2">
                  <Input
                    className="sm:col-span-6"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Optional notes..."
                  />
                  <Input
                    className="sm:col-span-6"
                    value={newSubtasksText}
                    onChange={(e) => setNewSubtasksText(e.target.value)}
                    placeholder="Subtasks (comma separated)"
                  />
                </div>
                <Button type="submit" size="sm">
                  <Plus className="h-4 w-4" /> Add Task
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Task List with 4 Mandatory Statuses */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Tasks ({tasks.length})
            </h2>

            {loading ? (
              <div className="h-32 rounded-2xl bg-muted/40 animate-pulse" />
            ) : tasks.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm text-muted-foreground">
                  No tasks planned for {selectedDate} yet. Add a goal above to begin.
                </CardContent>
              </Card>
            ) : (
              tasks.map((task) => (
                <Card key={task.id} className="overflow-hidden">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-medium text-sm ${
                              task.status === 'done'
                                ? 'line-through text-muted-foreground'
                                : task.status === 'skipped'
                                  ? 'text-muted-foreground'
                                  : ''
                            }`}
                          >
                            {task.title}
                          </span>
                          <Badge
                            variant={
                              task.status === 'done'
                                ? 'sage'
                                : task.status === 'postponed'
                                  ? 'cream'
                                  : task.status === 'skipped'
                                    ? 'blush'
                                    : 'lavender'
                            }
                          >
                            {task.status.toUpperCase()}
                          </Badge>
                          <Badge variant="outline" className="text-[10px]">
                            {task.priority}
                          </Badge>
                          {task.due_time && (
                            <span className="text-xs text-muted-foreground">{task.due_time.slice(0, 5)}</span>
                          )}
                        </div>

                        {task.notes && <p className="text-xs text-muted-foreground">{task.notes}</p>}

                        {task.postponed_from_task_id && task.original_date && (
                          <p className="text-[11px] text-primary">
                            Carried over from original date: {task.original_date}
                          </p>
                        )}
                        {task.status === 'postponed' && task.postponed_to_date && (
                          <p className="text-[11px] text-amber-700 dark:text-amber-300">
                            Postponed → Linked task scheduled on {task.postponed_to_date}
                          </p>
                        )}
                        {task.status === 'skipped' && task.skip_reason && (
                          <p className="text-[11px] text-blush-500">Skipped reason: {task.skip_reason}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <Button
                          size="sm"
                          variant={task.status === 'todo' ? 'soft' : 'ghost'}
                          onClick={async () => {
                            if (!user) return;
                            const updated = await transitionTaskStatus(user.id, task, 'todo');
                            setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
                          }}
                          title="Mark To Do"
                        >
                          <Clock className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant={task.status === 'done' ? 'secondary' : 'ghost'}
                          onClick={async () => {
                            if (!user) return;
                            const updated = await transitionTaskStatus(user.id, task, 'done');
                            setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
                          }}
                          title="Mark Done"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-sage-600" />
                        </Button>
                        <Button
                          size="sm"
                          variant={task.status === 'postponed' ? 'soft' : 'ghost'}
                          disabled={task.status === 'postponed'}
                          onClick={() => {
                            setPostponeTarget(task);
                            setPostponeDate(toIsoDate(addDays(parseISO(selectedDate), 1)));
                            setPostponeReason('');
                          }}
                          title="Postpone to another date"
                        >
                          <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                        </Button>
                        <Button
                          size="sm"
                          variant={task.status === 'skipped' ? 'soft' : 'ghost'}
                          onClick={() => {
                            setSkipTarget(task);
                            setSkipReason(task.skip_reason || '');
                          }}
                          title="Mark Skipped"
                        >
                          <XCircle className="h-3.5 w-3.5 text-blush-500" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Set reminder for task"
                          onClick={async () => {
                            if (!user) return;
                            const remindTime = task.due_time || '09:00:00';
                            await createReminder(user.id, {
                              title: task.title,
                              description: `Daily task from ${task.plan_date}`,
                              remind_at: new Date(`${task.plan_date}T${remindTime}`).toISOString(),
                              related_task_id: task.id,
                            });
                            toast({ title: 'Reminder created for task', variant: 'success' });
                          }}
                        >
                          <Bell className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="View status history"
                          onClick={async () => {
                            const rows = await getTaskHistory(task.id);
                            setHistoryRows(rows);
                            setHistoryTarget(task);
                          }}
                        >
                          <History className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Delete task"
                          onClick={async () => {
                            await deleteDailyTask(task.id);
                            setTasks((prev) => prev.filter((t) => t.id !== task.id));
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    {/* Interactive Subtasks */}
                    {task.subtasks && task.subtasks.length > 0 && (
                      <div className="pl-2 space-y-1 border-l-2 border-lavender-200">
                        {task.subtasks.map((sub) => (
                          <label key={sub.id} className="flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sub.done}
                              onChange={async () => {
                                const nextSubs = task.subtasks.map((s) =>
                                  s.id === sub.id ? { ...s, done: !s.done } : s
                                );
                                const updated = await updateDailyTask(task.id, { subtasks: nextSubs });
                                setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
                              }}
                            />
                            <span className={sub.done ? 'line-through text-muted-foreground' : ''}>
                              {sub.title}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>

        {/* End-of-Day Reflections */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">End-of-Day Reflections</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {(
                [
                  ['reflection_accomplished', 'What did I accomplish today?'],
                  ['reflection_difficult', 'What was difficult?'],
                  ['reflection_postponed', 'What did I postpone?'],
                  ['reflection_skipped', 'What did I skip?'],
                  ['reflection_learned', 'What did I learn today?'],
                  ['reflection_tomorrow', 'What should I do tomorrow?'],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">{label}</label>
                  <Textarea
                    rows={2}
                    value={(plan[field] as string) || ''}
                    onChange={(e) => setPlan((p) => ({ ...p, [field]: e.target.value }))}
                    placeholder="Reflect honestly without judgment..."
                  />
                </div>
              ))}
              <Button className="w-full" onClick={handleSavePlan} disabled={savingPlan}>
                <Save className="h-4 w-4" /> Save Daily Reflection
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Postpone Dialog */}
      <Dialog open={postponeTarget !== null} onOpenChange={(o) => !o && setPostponeTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Postpone Task</DialogTitle>
            <DialogDescription>
              The original task remains preserved on {postponeTarget?.plan_date} as POSTPONED, and a linked
              task will be created on your chosen future date.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">Move to date</label>
              <Input
                type="date"
                value={postponeDate}
                min={toIsoDate(addDays(parseISO(selectedDate), 1))}
                onChange={(e) => setPostponeDate(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Reason (optional)</label>
              <Input
                value={postponeReason}
                onChange={(e) => setPostponeReason(e.target.value)}
                placeholder="e.g., Prioritized urgent exam prep"
              />
            </div>
            <Button
              className="w-full"
              onClick={async () => {
                if (!user || !postponeTarget) return;
                try {
                  const { originalTask } = await postponeDailyTask(
                    user.id,
                    postponeTarget,
                    postponeDate,
                    postponeReason
                  );
                  setTasks((prev) => prev.map((t) => (t.id === originalTask.id ? originalTask : t)));
                  setPostponeTarget(null);
                  toast({
                    title: 'Task postponed with history preserved',
                    description: `Linked task added to ${postponeDate}`,
                    variant: 'success',
                  });
                } catch (err) {
                  toast({
                    title: 'Could not postpone',
                    description: err instanceof Error ? err.message : '',
                    variant: 'error',
                  });
                }
              }}
            >
              Confirm Postponement
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Skip Dialog */}
      <Dialog open={skipTarget !== null} onOpenChange={(o) => !o && setSkipTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Skip Task Intentionally</DialogTitle>
            <DialogDescription>
              Skipped tasks are not counted as completed and remain transparently recorded.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={skipReason}
              onChange={(e) => setSkipReason(e.target.value)}
              placeholder="Optional reason for skipping..."
            />
            <Button
              className="w-full"
              onClick={async () => {
                if (!user || !skipTarget) return;
                const updated = await transitionTaskStatus(user.id, skipTarget, 'skipped', skipReason);
                setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
                setSkipTarget(null);
                toast({ title: 'Task marked as skipped', variant: 'info' });
              }}
            >
              Confirm Skip
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Task History Dialog */}
      <Dialog open={historyTarget !== null} onOpenChange={(o) => !o && setHistoryTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Status & Postponement History</DialogTitle>
            <DialogDescription>{historyTarget?.title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {historyRows.length === 0 ? (
              <p className="text-xs text-muted-foreground">No status transitions logged yet.</p>
            ) : (
              historyRows.map((h) => (
                <div key={h.id} className="rounded-xl border border-border p-3 text-xs space-y-0.5">
                  <div className="flex items-center justify-between font-semibold">
                    <span>
                      {h.from_status ? `${h.from_status.toUpperCase()} → ` : ''}
                      {h.to_status.toUpperCase()}
                    </span>
                    <span className="text-muted-foreground">
                      {format(new Date(h.changed_at), 'MMM d, h:mm a')}
                    </span>
                  </div>
                  {h.to_date && <p className="text-muted-foreground">Target date: {h.to_date}</p>}
                  {h.reason && <p className="text-muted-foreground">Note: {h.reason}</p>}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
