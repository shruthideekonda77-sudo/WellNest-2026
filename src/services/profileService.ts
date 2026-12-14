import { requireSupabase, WELLNEST_STORAGE_BUCKET } from '@/lib/supabase';
import type { Profile, UserPreferences } from '@/types/wellnest';

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const sb = requireSupabase();
  const { data, error } = await sb.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function updateProfile(
  userId: string,
  updates: Partial<Pick<Profile, 'full_name' | 'bio' | 'avatar_url' | 'recovery_key_hint'>>
): Promise<Profile> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function uploadProfileAvatar(userId: string, file: File): Promise<string> {
  const sb = requireSupabase();
  const ext = file.name.split('.').pop() || 'png';
  const path = `${userId}/avatar_${Date.now()}.${ext}`;
  const { error } = await sb.storage.from(WELLNEST_STORAGE_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: true,
  });
  if (error) throw error;
  const { data } = await sb.storage.from(WELLNEST_STORAGE_BUCKET).createSignedUrl(path, 3600 * 24 * 7);
  const avatarUrl = data?.signedUrl ?? path;
  await updateProfile(userId, { avatar_url: avatarUrl });
  return avatarUrl;
}

export async function fetchPreferences(userId: string): Promise<UserPreferences | null> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as UserPreferences | null;
}

export async function updatePreferences(
  userId: string,
  updates: Partial<
    Pick<
      UserPreferences,
      | 'theme'
      | 'color_mode'
      | 'email_notifications'
      | 'browser_notifications'
      | 'push_notifications'
      | 'default_reminder_minutes'
      | 'auto_lock_minutes'
      | 'custom_file_types'
    >
  >
): Promise<UserPreferences> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('user_preferences')
    .upsert({ user_id: userId, ...updates }, { onConflict: 'user_id' })
    .select('*')
    .single();
  if (error) throw error;
  return data as UserPreferences;
}

export async function exportUserWorkspaceData(userId: string): Promise<Record<string, unknown>> {
  const sb = requireSupabase();
  const [
    profile,
    preferences,
    folders,
    files,
    entries,
    plans,
    tasks,
    events,
    reminders,
  ] = await Promise.all([
    sb.from('profiles').select('*').eq('id', userId).maybeSingle(),
    sb.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('folders').select('*').eq('user_id', userId),
    sb.from('files').select('*').eq('user_id', userId),
    sb.from('journal_entries').select('*').eq('user_id', userId),
    sb.from('daily_plans').select('*').eq('user_id', userId),
    sb.from('daily_tasks').select('*').eq('user_id', userId),
    sb.from('calendar_events').select('*').eq('user_id', userId),
    sb.from('reminders').select('*').eq('user_id', userId),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    application: 'WellNest',
    profile: profile.data,
    preferences: preferences.data,
    folders: folders.data ?? [],
    files: files.data ?? [],
    journal_entries: entries.data ?? [],
    daily_plans: plans.data ?? [],
    daily_tasks: tasks.data ?? [],
    calendar_events: events.data ?? [],
    reminders: reminders.data ?? [],
  };
}

export async function requestAccountDeletion(): Promise<void> {
  const sb = requireSupabase();
  const { data, error } = await sb.functions.invoke('account-delete', { body: {} });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}
