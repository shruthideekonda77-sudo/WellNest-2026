export type ColorMode = 'light' | 'dark';
export type ThemeName = 'lavender-cream' | 'sage-garden' | 'blush-editorial';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  bio: string;
  recovery_key_hint: string;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  user_id: string;
  theme: ThemeName;
  color_mode: ColorMode;
  email_notifications: boolean;
  browser_notifications: boolean;
  push_notifications: boolean;
  default_reminder_minutes: number;
  auto_lock_minutes: number;
  custom_file_types: string[];
  created_at: string;
  updated_at: string;
}

export interface Folder {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  description: string;
  icon: string;
  cover_color: string;
  cover_image_path: string | null;
  is_archived: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface EncryptionMeta {
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  wrappedKeyIv: string;
  wrappedKeyCiphertext: string;
  recoverySalt: string;
  recoveryWrappedKeyIv: string;
  recoveryWrappedKeyCiphertext: string;
  keyCheckIv: string;
  keyCheckCiphertext: string;
}

export interface EncryptedPayload {
  version: 1;
  iv: string;
  ciphertext: string;
}

export const DEFAULT_FILE_TYPES = [
  'Personal Diary',
  'Creative Journal',
  'Meeting Notes',
  'Meeting Checklist',
  'Study Notes',
  'Project Documentation',
  'Travel Journal',
  'Memory Journal',
  'Daily Records',
  'Custom Document',
  'Visual Diary',
] as const;

export interface WellNestFile {
  id: string;
  user_id: string;
  folder_id: string | null;
  title: string;
  file_type: string;
  template_id: string | null;
  description: string;
  icon: string;
  cover_color: string;
  cover_image_path: string | null;
  tags: string[];
  is_pinned: boolean;
  is_archived: boolean;
  is_locked: boolean;
  encryption_meta: EncryptionMeta | null;
  encrypted_payload: EncryptedPayload | null;
  content: Record<string, unknown>;
  plain_preview: string;
  last_opened_at: string;
  created_at: string;
  updated_at: string;
}

export interface JournalTemplate {
  id: string;
  user_id: string | null;
  is_system: boolean;
  name: string;
  category: string;
  description: string;
  preview_color: string;
  content_template: Record<string, unknown>;
  canvas_template: {
    background_color?: string;
    background_texture?: string;
    objects?: Array<Omit<CanvasObject, 'id' | 'user_id' | 'page_id' | 'created_at' | 'updated_at'>>;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  file_id: string;
  title: string;
  entry_date: string;
  location: string;
  mood_tag: string;
  rich_content: Record<string, unknown>;
  plain_text: string;
  is_encrypted: boolean;
  encrypted_payload: EncryptedPayload | null;
  template_id: string | null;
  created_at: string;
  updated_at: string;
}

export type MediaType = 'photo' | 'video' | 'audio' | 'document';

export interface MediaAttachment {
  id: string;
  user_id: string;
  file_id: string;
  entry_id: string | null;
  page_id: string | null;
  media_type: MediaType;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  caption: string;
  description: string;
  crop_data: { x: number; y: number; width: number; height: number; zoom?: number } | null;
  sort_order: number;
  is_encrypted: boolean;
  encryption_iv: string | null;
  created_at: string;
}

export type CanvasObjectType =
  | 'text'
  | 'heading'
  | 'photo'
  | 'sticker'
  | 'character'
  | 'shape'
  | 'frame'
  | 'washi'
  | 'drawing'
  | 'handwriting';

export interface CanvasObjectProps {
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontStyle?: string;
  align?: 'left' | 'center' | 'right';
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  cornerRadius?: number;
  shapeKind?: 'rect' | 'circle' | 'pill' | 'star';
  frameStyle?: 'polaroid' | 'arch' | 'classic' | 'stamp';
  stickerId?: string;
  characterId?: string;
  washiPattern?: 'stripe' | 'dots' | 'solid' | 'gingham';
  imageUrl?: string;
  storagePath?: string;
  points?: number[];
  caption?: string;
  shadowBlur?: number;
  [key: string]: unknown;
}

export interface CanvasObject {
  id: string;
  user_id: string;
  page_id: string;
  object_type: CanvasObjectType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  z_index: number;
  locked: boolean;
  visible: boolean;
  props: CanvasObjectProps;
  created_at: string;
  updated_at: string;
}

export type BackgroundTexture = 'none' | 'paper-grain' | 'dotted' | 'lined' | 'grid';

export interface CanvasPage {
  id: string;
  user_id: string;
  file_id: string;
  page_number: number;
  title: string;
  width: number;
  height: number;
  background_color: string;
  background_texture: BackgroundTexture;
  background_image_path: string | null;
  reference_image_path: string | null;
  ai_inspired_meta: {
    styleName?: string;
    palette?: string[];
    sourceType?: 'url' | 'upload' | 'preset';
  } | null;
  is_encrypted: boolean;
  encrypted_payload: EncryptedPayload | null;
  created_at: string;
  updated_at: string;
}

export type TaskStatus = 'todo' | 'done' | 'postponed' | 'skipped';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface SubtaskItem {
  id: string;
  title: string;
  done: boolean;
}

export interface DailyPlan {
  id: string;
  user_id: string;
  plan_date: string;
  daily_goal: string;
  reflection_accomplished: string;
  reflection_difficult: string;
  reflection_postponed: string;
  reflection_skipped: string;
  reflection_learned: string;
  reflection_tomorrow: string;
  created_at: string;
  updated_at: string;
}

export interface DailyTask {
  id: string;
  user_id: string;
  plan_date: string;
  title: string;
  notes: string;
  priority: TaskPriority;
  status: TaskStatus;
  due_time: string | null;
  subtasks: SubtaskItem[];
  skip_reason: string;
  postponed_from_task_id: string | null;
  postponed_to_task_id: string | null;
  postponed_to_date: string | null;
  original_task_id: string | null;
  original_date: string | null;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskStatusHistory {
  id: string;
  user_id: string;
  task_id: string;
  from_status: string | null;
  to_status: string;
  from_date: string | null;
  to_date: string | null;
  reason: string;
  changed_at: string;
}

export type CalendarCategory =
  | 'meeting'
  | 'college'
  | 'interview'
  | 'appointment'
  | 'birthday'
  | 'deadline'
  | 'project'
  | 'personal'
  | 'custom';

export interface CalendarEvent {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: CalendarCategory;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  all_day: boolean;
  location: string;
  color: string;
  related_file_id: string | null;
  related_task_id: string | null;
  created_at: string;
  updated_at: string;
}

export type RepeatFrequency = 'never' | 'daily' | 'weekly' | 'monthly' | 'custom';
export type ReminderStatus = 'pending' | 'completed' | 'dismissed' | 'snoozed';

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  description: string;
  remind_at: string;
  repeat_frequency: RepeatFrequency;
  custom_repeat_days: number | null;
  advance_minutes: number;
  notify_in_app: boolean;
  notify_browser: boolean;
  notify_push: boolean;
  status: ReminderStatus;
  snoozed_until: string | null;
  related_file_id: string | null;
  related_task_id: string | null;
  related_event_id: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  reminder_id: string | null;
  title: string;
  body: string;
  link_path: string;
  is_read: boolean;
  delivered_at: string;
}
