import { requireSupabase } from '@/lib/supabase';
import type {
  DailyPlan,
  DailyTask,
  SubtaskItem,
  TaskPriority,
  TaskStatus,
  TaskStatusHistory,
} from '@/types/wellnest';

export interface DailyStats {
  total: number;
  completed: number;
  pending: number;
  postponed: number;
  skipped: number;
  completionRate: number;
}

export function computeDailyStats(tasks: DailyTask[]): DailyStats {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'done').length;
  const pending = tasks.filter((t) => t.status === 'todo').length;
  const postponed = tasks.filter((t) => t.status === 'postponed').length;
  const skipped = tasks.filter((t) => t.status === 'skipped').length;
  // Skipped tasks do NOT count as completed.
  const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { total, completed, pending, postponed, skipped, completionRate };
}

export async function getDailyPlan(userId: string, planDate: string): Promise<DailyPlan | null> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('daily_plans')
    .select('*')
    .eq('user_id', userId)
    .eq('plan_date', planDate)
    .maybeSingle();
  if (error) throw error;
  return data as DailyPlan | null;
}

export async function upsertDailyPlan(
  userId: string,
  planDate: string,
  updates: Partial<
    Pick<
      DailyPlan,
      | 'daily_goal'
      | 'reflection_accomplished'
      | 'reflection_difficult'
      | 'reflection_postponed'
      | 'reflection_skipped'
      | 'reflection_learned'
      | 'reflection_tomorrow'
    >
  >
): Promise<DailyPlan> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('daily_plans')
    .upsert(
      {
        user_id: userId,
        plan_date: planDate,
        ...updates,
      },
      { onConflict: 'user_id,plan_date' }
    )
    .select('*')
    .single();
  if (error) throw error;
  return data as DailyPlan;
}

export async function listTasksForDate(userId: string, planDate: string): Promise<DailyTask[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('daily_tasks')
    .select('*')
    .eq('user_id', userId)
    .eq('plan_date', planDate)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as DailyTask[];
}

export async function listTasksInRange(
  userId: string,
  startDate: string,
  endDate: string
): Promise<DailyTask[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('daily_tasks')
    .select('*')
    .eq('user_id', userId)
    .gte('plan_date', startDate)
    .lte('plan_date', endDate)
    .order('plan_date', { ascending: true });
  if (error) throw error;
  return (data ?? []) as DailyTask[];
}

export async function createDailyTask(
  userId: string,
  input: {
    plan_date: string;
    title: string;
    notes?: string;
    priority?: TaskPriority;
    due_time?: string | null;
    subtasks?: SubtaskItem[];
  }
): Promise<DailyTask> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('daily_tasks')
    .insert({
      user_id: userId,
      plan_date: input.plan_date,
      title: input.title,
      notes: input.notes ?? '',
      priority: input.priority ?? 'medium',
      status: 'todo',
      due_time: input.due_time || null,
      subtasks: input.subtasks ?? [],
      original_date: input.plan_date,
    })
    .select('*')
    .single();
  if (error) throw error;

  const created = data as DailyTask;
  await sb.from('task_status_history').insert({
    user_id: userId,
    task_id: created.id,
    from_status: null,
    to_status: 'todo',
    from_date: null,
    to_date: created.plan_date,
    reason: 'Created task',
  });

  return created;
}

export async function updateDailyTask(
  taskId: string,
  updates: Partial<Pick<DailyTask, 'title' | 'notes' | 'priority' | 'due_time' | 'subtasks' | 'sort_order'>>
): Promise<DailyTask> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('daily_tasks')
    .update(updates)
    .eq('id', taskId)
    .select('*')
    .single();
  if (error) throw error;
  return data as DailyTask;
}

export async function transitionTaskStatus(
  userId: string,
  task: DailyTask,
  nextStatus: Exclude<TaskStatus, 'postponed'>,
  skipReason = ''
): Promise<DailyTask> {
  const sb = requireSupabase();
  const completedAt = nextStatus === 'done' ? new Date().toISOString() : null;
  const { data, error } = await sb
    .from('daily_tasks')
    .update({
      status: nextStatus,
      skip_reason: nextStatus === 'skipped' ? skipReason : task.skip_reason,
      completed_at: completedAt,
    })
    .eq('id', task.id)
    .select('*')
    .single();
  if (error) throw error;

  await sb.from('task_status_history').insert({
    user_id: userId,
    task_id: task.id,
    from_status: task.status,
    to_status: nextStatus,
    from_date: task.plan_date,
    to_date: task.plan_date,
    reason: nextStatus === 'skipped' ? skipReason : '',
  });

  return data as DailyTask;
}

/**
 * Mandatory Postponement Flow:
 * - Preserves the original task on its original plan_date with status = 'postponed'
 * - Creates a linked destination task on `targetDate` with status = 'todo'
 * - Maintains original_task_id, original_date, postponed_from_task_id, postponed_to_task_id
 * - Appends history entries for both tasks so multi-day postponement chains are traceable
 */
export async function postponeDailyTask(
  userId: string,
  task: DailyTask,
  targetDate: string,
  reason = ''
): Promise<{ originalTask: DailyTask; linkedTask: DailyTask }> {
  if (targetDate === task.plan_date) {
    throw new Error('Please choose a future date different from the current date.');
  }

  const sb = requireSupabase();
  const rootTaskId = task.original_task_id ?? task.id;
  const rootDate = task.original_date ?? task.plan_date;

  // 1. Create the linked destination task on targetDate
  const { data: linkedData, error: createErr } = await sb
    .from('daily_tasks')
    .insert({
      user_id: userId,
      plan_date: targetDate,
      title: task.title,
      notes: task.notes,
      priority: task.priority,
      status: 'todo',
      due_time: task.due_time,
      subtasks: task.subtasks,
      postponed_from_task_id: task.id,
      original_task_id: rootTaskId,
      original_date: rootDate,
    })
    .select('*')
    .single();
  if (createErr) throw createErr;

  const linkedTask = linkedData as DailyTask;

  // 2. Preserve original task & mark it postponed with link to destination task
  const { data: updatedOrigData, error: updateErr } = await sb
    .from('daily_tasks')
    .update({
      status: 'postponed',
      postponed_to_task_id: linkedTask.id,
      postponed_to_date: targetDate,
      completed_at: null,
    })
    .eq('id', task.id)
    .select('*')
    .single();
  if (updateErr) throw updateErr;

  const originalTask = updatedOrigData as DailyTask;

  // 3. Record postponement history
  await sb.from('task_status_history').insert([
    {
      user_id: userId,
      task_id: task.id,
      from_status: task.status,
      to_status: 'postponed',
      from_date: task.plan_date,
      to_date: targetDate,
      reason: reason || `Postponed to ${targetDate}`,
    },
    {
      user_id: userId,
      task_id: linkedTask.id,
      from_status: 'postponed',
      to_status: 'todo',
      from_date: task.plan_date,
      to_date: targetDate,
      reason: `Carried over from ${task.plan_date}`,
    },
  ]);

  return { originalTask, linkedTask };
}

export async function getTaskHistory(taskId: string): Promise<TaskStatusHistory[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('task_status_history')
    .select('*')
    .eq('task_id', taskId)
    .order('changed_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as TaskStatusHistory[];
}

export async function deleteDailyTask(taskId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('daily_tasks').delete().eq('id', taskId);
  if (error) throw error;
}
