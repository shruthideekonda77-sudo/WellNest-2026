import { describe, expect, it } from 'vitest';
import { computeDailyStats } from '@/services/dailyService';
import { canvasHistoryReducer } from '@/lib/canvasReducer';
import { fileLockSchema, signupSchema } from '@/lib/validation';
import type { CanvasObject, DailyTask } from '@/types/wellnest';

function makeTask(status: DailyTask['status'], id: string): DailyTask {
  return {
    id,
    user_id: 'u1',
    plan_date: '2026-12-13',
    title: `Task ${id}`,
    notes: '',
    priority: 'medium',
    status,
    due_time: null,
    subtasks: [],
    skip_reason: '',
    postponed_from_task_id: null,
    postponed_to_task_id: null,
    postponed_to_date: null,
    original_task_id: null,
    original_date: null,
    sort_order: 0,
    completed_at: null,
    created_at: '',
    updated_at: '',
  };
}

function makeCanvasObject(id: string, name: string): CanvasObject {
  return {
    id,
    user_id: 'u1',
    page_id: 'p1',
    object_type: 'text',
    name,
    x: 50,
    y: 50,
    width: 200,
    height: 80,
    rotation: 0,
    opacity: 1,
    z_index: 0,
    locked: false,
    visible: true,
    props: { text: name },
    created_at: '',
    updated_at: '',
  };
}

describe('Daily Task Stats & Postponement/Skip Rules', () => {
  it('computes all four statuses accurately and never counts skipped as completed', () => {
    const tasks = [
      makeTask('done', '1'),
      makeTask('todo', '2'),
      makeTask('postponed', '3'),
      makeTask('skipped', '4'),
    ];
    const stats = computeDailyStats(tasks);
    expect(stats.total).toBe(4);
    expect(stats.completed).toBe(1);
    expect(stats.pending).toBe(1);
    expect(stats.postponed).toBe(1);
    expect(stats.skipped).toBe(1);
    expect(stats.completionRate).toBe(25);
  });

  it('returns 0% completion rate for empty day', () => {
    expect(computeDailyStats([]).completionRate).toBe(0);
  });
});

describe('Visual Diary Studio Canvas Reducer (Undo / Redo / Layers)', () => {
  it('supports adding, updating, reordering, duplicating, undoing, and redoing objects', () => {
    const obj1 = makeCanvasObject('obj-1', 'Title');
    const obj2 = makeCanvasObject('obj-2', 'Sticker');

    let state = canvasHistoryReducer({ past: [], present: [], future: [] }, { type: 'ADD', object: obj1 });
    state = canvasHistoryReducer(state, { type: 'ADD', object: obj2 });
    expect(state.present).toHaveLength(2);

    // Bring obj1 forward
    state = canvasHistoryReducer(state, { type: 'BRING_FORWARD', id: 'obj-1' });
    expect(state.present[1].id).toBe('obj-1');

    // Duplicate
    state = canvasHistoryReducer(state, { type: 'DUPLICATE', id: 'obj-1', newId: 'obj-3' });
    expect(state.present).toHaveLength(3);
    expect(state.present[2].x).toBe(74);

    // Undo duplicate
    state = canvasHistoryReducer(state, { type: 'UNDO' });
    expect(state.present).toHaveLength(2);

    // Redo duplicate
    state = canvasHistoryReducer(state, { type: 'REDO' });
    expect(state.present).toHaveLength(3);
  });
});

describe('Zod Form Validation', () => {
  it('enforces strong password and matching confirmation on signup', () => {
    const bad = signupSchema.safeParse({
      fullName: 'Aarav',
      email: 'aarav@example.com',
      password: 'weak',
      confirmPassword: 'different',
    });
    expect(bad.success).toBe(false);

    const good = signupSchema.safeParse({
      fullName: 'Aarav Mehta',
      email: 'aarav@example.com',
      password: 'Password1',
      confirmPassword: 'Password1',
    });
    expect(good.success).toBe(true);
  });

  it('validates file lock PIN/password matching', () => {
    expect(fileLockSchema.safeParse({ password: '123', confirmPassword: '123' }).success).toBe(false);
    expect(fileLockSchema.safeParse({ password: '1234', confirmPassword: '1234' }).success).toBe(true);
  });
});
