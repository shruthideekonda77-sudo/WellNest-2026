import { requireSupabase } from '@/lib/supabase';
import type {
  AppNotification,
  CalendarCategory,
  CalendarEvent,
  Reminder,
  RepeatFrequency,
} from '@/types/wellnest';

export async function listCalendarEvents(userId: string): Promise<CalendarEvent[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('calendar_events')
    .select('*')
    .eq('user_id', userId)
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CalendarEvent[];
}

export async function createCalendarEvent(
  userId: string,
  input: {
    title: string;
    description?: string;
    category: CalendarCategory;
    event_date: string;
    start_time?: string | null;
    end_time?: string | null;
    all_day?: boolean;
    location?: string;
    color?: string;
    related_file_id?: string | null;
    related_task_id?: string | null;
  }
): Promise<CalendarEvent> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('calendar_events')
    .insert({
      user_id: userId,
      title: input.title,
      description: input.description ?? '',
      category: input.category,
      event_date: input.event_date,
      start_time: input.start_time || null,
      end_time: input.end_time || null,
      all_day: input.all_day ?? false,
      location: input.location ?? '',
      color: input.color ?? '#8C6EC7',
      related_file_id: input.related_file_id ?? null,
      related_task_id: input.related_task_id ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as CalendarEvent;
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('calendar_events').delete().eq('id', eventId);
  if (error) throw error;
}

export async function listReminders(userId: string): Promise<Reminder[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('reminders')
    .select('*')
    .eq('user_id', userId)
    .order('remind_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Reminder[];
}

export async function createReminder(
  userId: string,
  input: {
    title: string;
    description?: string;
    remind_at: string;
    repeat_frequency?: RepeatFrequency;
    custom_repeat_days?: number | null;
    advance_minutes?: number;
    notify_in_app?: boolean;
    notify_browser?: boolean;
    notify_push?: boolean;
    related_file_id?: string | null;
    related_task_id?: string | null;
    related_event_id?: string | null;
  }
): Promise<Reminder> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('reminders')
    .insert({
      user_id: userId,
      title: input.title,
      description: input.description ?? '',
      remind_at: input.remind_at,
      repeat_frequency: input.repeat_frequency ?? 'never',
      custom_repeat_days: input.custom_repeat_days ?? null,
      advance_minutes: input.advance_minutes ?? 15,
      notify_in_app: input.notify_in_app ?? true,
      notify_browser: input.notify_browser ?? true,
      notify_push: input.notify_push ?? false,
      related_file_id: input.related_file_id ?? null,
      related_task_id: input.related_task_id ?? null,
      related_event_id: input.related_event_id ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Reminder;
}

export async function updateReminderStatus(
  reminder: Reminder,
  status: 'completed' | 'dismissed' | 'snoozed' | 'pending',
  snoozeMinutes = 15
): Promise<Reminder> {
  const sb = requireSupabase();
  const updates: Record<string, unknown> = { status };

  if (status === 'completed') {
    updates.completed_at = new Date().toISOString();
  } else if (status === 'snoozed') {
    const snoozed = new Date(Date.now() + snoozeMinutes * 60_000).toISOString();
    updates.snoozed_until = snoozed;
    updates.remind_at = snoozed;
    updates.status = 'pending';
  }

  const { data, error } = await sb
    .from('reminders')
    .update(updates)
    .eq('id', reminder.id)
    .select('*')
    .single();
  if (error) throw error;
  return data as Reminder;
}

export async function deleteReminder(reminderId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('reminders').delete().eq('id', reminderId);
  if (error) throw error;
}

export async function listNotifications(userId: string): Promise<AppNotification[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('delivered_at', { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data ?? []) as AppNotification[];
}

export async function markNotificationRead(id: string): Promise<void> {
  const sb = requireSupabase();
  await sb.from('notifications').update({ is_read: true }).eq('id', id);
}

export async function createInAppNotification(
  userId: string,
  input: { reminder_id?: string | null; title: string; body: string; link_path?: string }
): Promise<AppNotification> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('notifications')
    .insert({
      user_id: userId,
      reminder_id: input.reminder_id ?? null,
      title: input.title,
      body: input.body,
      link_path: input.link_path ?? '/app/calendar',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as AppNotification;
}

// Browser & Service Worker Push helpers
export async function requestBrowserNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export function showBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  new Notification(title, { body, tag: `wellnest-${title}` });
}

export function isWebPushConfigured(): boolean {
  return Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim());
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeToWebPush(userId: string): Promise<{ supported: boolean; reason?: string }> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { supported: false, reason: 'Push notifications are not supported in this browser.' };
  }
  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim();
  if (!vapidPublicKey) {
    return {
      supported: false,
      reason:
        'Background Web Push requires VITE_VAPID_PUBLIC_KEY and server VAPID_PRIVATE_KEY. In-app and open-tab browser reminders remain active.',
    };
  }

  const permission = await requestBrowserNotificationPermission();
  if (permission !== 'granted') {
    return { supported: false, reason: 'Browser notification permission was denied.' };
  }

  const registration = await navigator.serviceWorker.register('/sw.js');
  const appServerKey = urlBase64ToUint8Array(vapidPublicKey);
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: appServerKey.buffer as ArrayBuffer,
  });

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return { supported: false, reason: 'Invalid push subscription keys returned by browser.' };
  }

  const sb = requireSupabase();
  const { error } = await sb.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
    { onConflict: 'endpoint' }
  );
  if (error) throw error;

  return { supported: true };
}
