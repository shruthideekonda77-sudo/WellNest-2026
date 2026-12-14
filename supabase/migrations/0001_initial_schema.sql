-- =============================================================================
-- WellNest Initial Database Schema
-- PostgreSQL / Supabase Migration 0001
-- =============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. Profiles & User Preferences
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text,
  bio text not null default '',
  recovery_key_hint text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'lavender-cream',
  color_mode text not null default 'light' check (color_mode in ('light', 'dark')),
  email_notifications boolean not null default true,
  browser_notifications boolean not null default true,
  push_notifications boolean not null default false,
  default_reminder_minutes integer not null default 15,
  auto_lock_minutes integer not null default 5,
  custom_file_types jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. Folders & Files (My Space)
-- -----------------------------------------------------------------------------
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.folders(id) on delete cascade,
  name text not null,
  description text not null default '',
  icon text not null default 'Folder',
  cover_color text not null default '#EFEAF8',
  cover_image_path text,
  is_archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_folders_user_parent on public.folders(user_id, parent_id);

create table if not exists public.journal_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  is_system boolean not null default false,
  name text not null,
  category text not null,
  description text not null default '',
  preview_color text not null default '#EFEAF8',
  content_template jsonb not null default '{}'::jsonb,
  canvas_template jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_journal_templates_user on public.journal_templates(user_id);

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  title text not null,
  file_type text not null default 'Custom Document',
  template_id uuid references public.journal_templates(id) on delete set null,
  description text not null default '',
  icon text not null default 'FileText',
  cover_color text not null default '#FAF6EE',
  cover_image_path text,
  tags text[] not null default '{}',
  is_pinned boolean not null default false,
  is_archived boolean not null default false,
  is_locked boolean not null default false,
  -- Cryptographic metadata & encrypted payload for AES-GCM file-level locking.
  -- Raw file passwords and unwrapped keys are NEVER persisted.
  encryption_meta jsonb,
  encrypted_payload jsonb,
  content jsonb not null default '{}'::jsonb,
  plain_preview text not null default '',
  last_opened_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_files_user_folder on public.files(user_id, folder_id);
create index if not exists idx_files_user_updated on public.files(user_id, updated_at desc);

-- -----------------------------------------------------------------------------
-- 3. Creative Journaling & Multimedia Attachments
-- -----------------------------------------------------------------------------
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_id uuid not null references public.files(id) on delete cascade,
  title text not null default 'Untitled Entry',
  entry_date date not null default current_date,
  location text not null default '',
  mood_tag text not null default '',
  rich_content jsonb not null default '{}'::jsonb,
  plain_text text not null default '',
  is_encrypted boolean not null default false,
  encrypted_payload jsonb,
  template_id uuid references public.journal_templates(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_journal_entries_file on public.journal_entries(user_id, file_id, entry_date desc);

create table if not exists public.media_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_id uuid not null references public.files(id) on delete cascade,
  entry_id uuid references public.journal_entries(id) on delete cascade,
  media_type text not null check (media_type in ('photo', 'video', 'audio', 'document')),
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  storage_path text not null,
  caption text not null default '',
  description text not null default '',
  crop_data jsonb,
  sort_order integer not null default 0,
  is_encrypted boolean not null default false,
  encryption_iv text,
  created_at timestamptz not null default now()
);

create index if not exists idx_media_attachments_file on public.media_attachments(user_id, file_id);

-- -----------------------------------------------------------------------------
-- 4. Visual Diary Studio (Editable Structured Canvas)
-- -----------------------------------------------------------------------------
create table if not exists public.canvas_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_id uuid not null references public.files(id) on delete cascade,
  page_number integer not null default 1,
  title text not null default 'Page 1',
  width integer not null default 800,
  height integer not null default 1040,
  background_color text not null default '#FDFBF7',
  background_texture text not null default 'none',
  background_image_path text,
  reference_image_path text,
  ai_inspired_meta jsonb,
  is_encrypted boolean not null default false,
  encrypted_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_canvas_pages_file on public.canvas_pages(user_id, file_id, page_number);

create table if not exists public.canvas_objects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  page_id uuid not null references public.canvas_pages(id) on delete cascade,
  object_type text not null,
  name text not null default '',
  x double precision not null default 100,
  y double precision not null default 100,
  width double precision not null default 200,
  height double precision not null default 120,
  rotation double precision not null default 0,
  opacity double precision not null default 1,
  z_index integer not null default 0,
  locked boolean not null default false,
  visible boolean not null default true,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_canvas_objects_page on public.canvas_objects(user_id, page_id, z_index);

-- -----------------------------------------------------------------------------
-- 5. Daily Journal, Tasks & Postponement History
-- -----------------------------------------------------------------------------
create table if not exists public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_date date not null,
  daily_goal text not null default '',
  reflection_accomplished text not null default '',
  reflection_difficult text not null default '',
  reflection_postponed text not null default '',
  reflection_skipped text not null default '',
  reflection_learned text not null default '',
  reflection_tomorrow text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, plan_date)
);

create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_date date not null,
  title text not null,
  notes text not null default '',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'todo' check (status in ('todo', 'done', 'postponed', 'skipped')),
  due_time time,
  subtasks jsonb not null default '[]'::jsonb,
  skip_reason text not null default '',
  postponed_from_task_id uuid references public.daily_tasks(id) on delete set null,
  postponed_to_task_id uuid references public.daily_tasks(id) on delete set null,
  postponed_to_date date,
  original_task_id uuid references public.daily_tasks(id) on delete set null,
  original_date date,
  sort_order integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_daily_tasks_user_date on public.daily_tasks(user_id, plan_date);

create table if not exists public.task_status_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.daily_tasks(id) on delete cascade,
  from_status text,
  to_status text not null,
  from_date date,
  to_date date,
  reason text not null default '',
  changed_at timestamptz not null default now()
);

create index if not exists idx_task_status_history_task on public.task_status_history(user_id, task_id, changed_at desc);

-- -----------------------------------------------------------------------------
-- 6. Calendar Events, Reminders & Notifications
-- -----------------------------------------------------------------------------
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'personal' check (
    category in ('meeting', 'college', 'interview', 'appointment', 'birthday', 'deadline', 'project', 'personal', 'custom')
  ),
  event_date date not null,
  start_time time,
  end_time time,
  all_day boolean not null default false,
  location text not null default '',
  color text not null default '#8C6EC7',
  related_file_id uuid references public.files(id) on delete set null,
  related_task_id uuid references public.daily_tasks(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_calendar_events_user_date on public.calendar_events(user_id, event_date);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  remind_at timestamptz not null,
  repeat_frequency text not null default 'never' check (repeat_frequency in ('never', 'daily', 'weekly', 'monthly', 'custom')),
  custom_repeat_days integer,
  advance_minutes integer not null default 15,
  notify_in_app boolean not null default true,
  notify_browser boolean not null default true,
  notify_push boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'completed', 'dismissed', 'snoozed')),
  snoozed_until timestamptz,
  related_file_id uuid references public.files(id) on delete set null,
  related_task_id uuid references public.daily_tasks(id) on delete set null,
  related_event_id uuid references public.calendar_events(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reminders_user_time on public.reminders(user_id, remind_at);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_id uuid references public.reminders(id) on delete cascade,
  title text not null,
  body text not null default '',
  link_path text not null default '/app/calendar',
  is_read boolean not null default false,
  delivered_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_read on public.notifications(user_id, is_read, delivered_at desc);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Updated_at triggers
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'user_preferences', 'folders', 'journal_templates', 'files',
    'journal_entries', 'canvas_pages', 'canvas_objects', 'daily_plans',
    'daily_tasks', 'calendar_events', 'reminders'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();', tbl, tbl);
  end loop;
end;
$$;
