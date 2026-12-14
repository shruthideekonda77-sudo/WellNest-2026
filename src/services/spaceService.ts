
import { requireSupabase, WELLNEST_STORAGE_BUCKET } from '@/lib/supabase';
import {
  changeFilePassword,
  changeFilePasswordWithRecoveryKey,
  createFileEncryptionBundle,
  decryptBinaryBuffer,
  decryptJsonPayload,
  encryptBinaryBuffer,
  encryptJsonPayload,
  unlockFileWithPassword,
  unlockFileWithRecoveryKey,
} from '@/lib/crypto';
import { unlockedKeyStore } from '@/lib/unlockedKeys';
import { ALLOWED_MEDIA_LIMITS, detectMediaType } from '@/lib/utils';
import type {
  EncryptedPayload,
  Folder,
  JournalEntry,
  JournalTemplate,
  MediaAttachment,
  WellNestFile,
} from '@/types/wellnest';

export interface EncryptedFileBundlePayload {
  content: Record<string, unknown>;
  entries?: Array<Pick<JournalEntry, 'id' | 'title' | 'entry_date' | 'location' | 'mood_tag' | 'rich_content' | 'plain_text'>>;
}

export async function listFolders(userId: string): Promise<Folder[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('folders')
    .select('*')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Folder[];
}

export async function createFolder(
  userId: string,
  input: Pick<Folder, 'name' | 'description' | 'icon' | 'cover_color' | 'parent_id'>
): Promise<Folder> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('folders')
    .insert({
      user_id: userId,
      name: input.name,
      description: input.description || '',
      icon: input.icon || 'Folder',
      cover_color: input.cover_color || '#EFEAF8',
      parent_id: input.parent_id ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Folder;
}

export async function updateFolder(
  folderId: string,
  updates: Partial<Pick<Folder, 'name' | 'description' | 'icon' | 'cover_color' | 'parent_id' | 'is_archived'>>
): Promise<Folder> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('folders')
    .update(updates)
    .eq('id', folderId)
    .select('*')
    .single();
  if (error) throw error;
  return data as Folder;
}

export async function duplicateFolder(userId: string, folder: Folder): Promise<Folder> {
  return createFolder(userId, {
    name: `${folder.name} (Copy)`,
    description: folder.description,
    icon: folder.icon,
    cover_color: folder.cover_color,
    parent_id: folder.parent_id,
  });
}

export async function deleteFolder(folderId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('folders').delete().eq('id', folderId);
  if (error) throw error;
}

export async function listFiles(userId: string): Promise<WellNestFile[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('files')
    .select('*')
    .eq('user_id', userId)
    .order('is_pinned', { ascending: false })
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as WellNestFile[];
}

export async function getFileById(fileId: string): Promise<WellNestFile> {
  const sb = requireSupabase();
  const { data, error } = await sb.from('files').select('*').eq('id', fileId).single();
  if (error) throw error;
  return data as WellNestFile;
}

export async function createFile(
  userId: string,
  input: {
    title: string;
    file_type: string;
    folder_id?: string | null;
    template_id?: string | null;
    description?: string;
    icon?: string;
    cover_color?: string;
    tags?: string[];
    content?: Record<string, unknown>;
    plain_preview?: string;
  }
): Promise<WellNestFile> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('files')
    .insert({
      user_id: userId,
      title: input.title,
      file_type: input.file_type,
      folder_id: input.folder_id ?? null,
      template_id: input.template_id ?? null,
      description: input.description ?? '',
      icon: input.icon ?? 'FileText',
      cover_color: input.cover_color ?? '#FAF6EE',
      tags: input.tags ?? [],
      content: input.content ?? { type: 'doc', content: [{ type: 'paragraph' }] },
      plain_preview: input.plain_preview ?? '',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as WellNestFile;
}

export async function updateFile(
  fileId: string,
  updates: Partial<
    Pick<
      WellNestFile,
      | 'title'
      | 'file_type'
      | 'folder_id'
      | 'template_id'
      | 'description'
      | 'icon'
      | 'cover_color'
      | 'tags'
      | 'is_pinned'
      | 'is_archived'
      | 'content'
      | 'plain_preview'
      | 'last_opened_at'
      | 'encrypted_payload'
    >
  >
): Promise<WellNestFile> {
  const sb = requireSupabase();
  const existingKey = unlockedKeyStore.getKey(fileId, 0);

  const payloadToWrite = { ...updates };

  if (existingKey && updates.content !== undefined) {
    const encrypted = await encryptJsonPayload({ content: updates.content }, existingKey);
    payloadToWrite.encrypted_payload = encrypted;
    payloadToWrite.content = {};
    payloadToWrite.plain_preview = '';
  }

  const { data, error } = await sb
    .from('files')
    .update(payloadToWrite)
    .eq('id', fileId)
    .select('*')
    .single();

  if (error) throw error;
  return data as WellNestFile;
}

export async function duplicateFile(userId: string, source: WellNestFile): Promise<WellNestFile> {
  return createFile(userId, {
    title: `${source.title} (Copy)`,
    file_type: source.file_type,
    folder_id: source.folder_id,
    template_id: source.template_id,
    description: source.description,
    icon: source.icon,
    cover_color: source.cover_color,
    tags: source.tags,
    content: source.is_locked ? {} : source.content,
    plain_preview: source.is_locked ? '' : source.plain_preview,
  });
}

export async function deleteFile(fileId: string): Promise<void> {
  const sb = requireSupabase();
  unlockedKeyStore.clearKey(fileId);
  const { error } = await sb.from('files').delete().eq('id', fileId);
  if (error) throw error;
}

// -----------------------------------------------------------------------------
// Genuine AES-256-GCM File Locking & Encryption Operations
// -----------------------------------------------------------------------------

export async function lockFileWithPassword(
  file: WellNestFile,
  password: string
): Promise<{ updatedFile: WellNestFile; recoveryKey: string }> {
  const sb = requireSupabase();
  const entries = await listJournalEntries(file.id);

  const bundlePayload: EncryptedFileBundlePayload = {
    content: file.content || {},
    entries: entries.map((e) => ({
      id: e.id,
      title: e.title,
      entry_date: e.entry_date,
      location: e.location,
      mood_tag: e.mood_tag,
      rich_content: e.rich_content,
      plain_text: e.plain_text,
    })),
  };

  const { encryptionMeta, encryptedPayload, recoveryKey, contentKey } =
    await createFileEncryptionBundle(password, bundlePayload);

  for (const entry of entries) {
    const encEntry = await encryptJsonPayload(
      {
        title: entry.title,
        location: entry.location,
        mood_tag: entry.mood_tag,
        rich_content: entry.rich_content,
        plain_text: entry.plain_text,
      },
      contentKey
    );

    await sb
      .from('journal_entries')
      .update({
        title: 'Locked Entry',
        location: '',
        mood_tag: '',
        rich_content: {},
        plain_text: '',
        is_encrypted: true,
        encrypted_payload: encEntry,
      })
      .eq('id', entry.id);
  }

  const { data, error } = await sb
    .from('files')
    .update({
      is_locked: true,
      encryption_meta: encryptionMeta,
      encrypted_payload: encryptedPayload,
      content: {},
      plain_preview: '',
    })
    .eq('id', file.id)
    .select('*')
    .single();

  if (error) throw error;

  unlockedKeyStore.setKey(file.id, contentKey);
  return { updatedFile: data as WellNestFile, recoveryKey };
}

export async function unlockFileSession(
  file: WellNestFile,
  secret: string,
  mode: 'password' | 'recovery' = 'password'
): Promise<{ content: Record<string, unknown>; key: CryptoKey }> {
  if (!file.encryption_meta || !file.encrypted_payload) {
    throw new Error('This file is missing encryption metadata.');
  }

  const key =
    mode === 'recovery'
      ? await unlockFileWithRecoveryKey(secret, file.encryption_meta)
      : await unlockFileWithPassword(secret, file.encryption_meta);

  const decrypted = await decryptJsonPayload<EncryptedFileBundlePayload | { content: Record<string, unknown> }>(
    file.encrypted_payload,
    key
  );

  unlockedKeyStore.setKey(file.id, key);
  return { content: decrypted.content ?? {}, key };
}

export async function updateLockedFilePassword(
  file: WellNestFile,
  currentPassword: string,
  newPassword: string,
  mode: 'password' | 'recovery' = 'password'
): Promise<WellNestFile> {
  if (!file.encryption_meta) throw new Error('File is not locked.');

  const updatedMeta = mode === 'recovery'
    ? await changeFilePasswordWithRecoveryKey(currentPassword, newPassword, file.encryption_meta)
    : await changeFilePassword(currentPassword, newPassword, file.encryption_meta);

  const sb = requireSupabase();
  const { data, error } = await sb
    .from('files')
    .update({ encryption_meta: updatedMeta })
    .eq('id', file.id)
    .select('*')
    .single();

  if (error) throw error;
  return data as WellNestFile;
}

export async function removeFileLock(
  file: WellNestFile,
  password: string
): Promise<WellNestFile> {
  if (!file.encryption_meta || !file.encrypted_payload) {
    throw new Error('File is not encrypted.');
  }

  const key = await unlockFileWithPassword(password, file.encryption_meta);
  const decrypted = await decryptJsonPayload<EncryptedFileBundlePayload>(file.encrypted_payload, key);
  const sb = requireSupabase();

  const encryptedEntries = await listJournalEntries(file.id);

  for (const entry of encryptedEntries) {
    if (entry.is_encrypted && entry.encrypted_payload) {
      const plainEntry = await decryptJsonPayload<{
        title: string;
        location: string;
        mood_tag: string;
        rich_content: Record<string, unknown>;
        plain_text: string;
      }>(entry.encrypted_payload, key);

      await sb
        .from('journal_entries')
        .update({
          title: plainEntry.title,
          location: plainEntry.location,
          mood_tag: plainEntry.mood_tag,
          rich_content: plainEntry.rich_content,
          plain_text: plainEntry.plain_text,
          is_encrypted: false,
          encrypted_payload: null,
        })
        .eq('id', entry.id);
    }
  }

  const plainPreview =
    typeof decrypted.content?.plainText === 'string'
      ? decrypted.content.plainText.slice(0, 180)
      : '';

  const { data, error } = await sb
    .from('files')
    .update({
      is_locked: false,
      encryption_meta: null,
      encrypted_payload: null,
      content: decrypted.content ?? {},
      plain_preview: plainPreview,
    })
    .eq('id', file.id)
    .select('*')
    .single();

  if (error) throw error;

  unlockedKeyStore.clearKey(file.id);
  return data as WellNestFile;
}

// -----------------------------------------------------------------------------
// Templates & Journal Entries
// -----------------------------------------------------------------------------

export async function listJournalTemplates(userId: string): Promise<JournalTemplate[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('journal_templates')
    .select('*')
    .or(`is_system.eq.true,user_id.eq.${userId}`)
    .order('is_system', { ascending: false })
    .order('name', { ascending: true });

  if (error) throw error;
  return (data ?? []) as JournalTemplate[];
}

export async function saveCustomTemplate(
  userId: string,
  input: {
    name: string;
    category: string;
    description: string;
    preview_color?: string;
    content_template?: Record<string, unknown>;
    canvas_template?: JournalTemplate['canvas_template'];
  }
): Promise<JournalTemplate> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('journal_templates')
    .insert({
      user_id: userId,
      is_system: false,
      name: input.name,
      category: input.category,
      description: input.description,
      preview_color: input.preview_color ?? '#EFEAF8',
      content_template: input.content_template ?? {},
      canvas_template: input.canvas_template ?? null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as JournalTemplate;
}

export async function listJournalEntries(fileId: string): Promise<JournalEntry[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('journal_entries')
    .select('*')
    .eq('file_id', fileId)
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as JournalEntry[];
}

export async function decryptEntryIfNeeded(
  entry: JournalEntry,
  key: CryptoKey | null
): Promise<JournalEntry> {
  if (!entry.is_encrypted || !entry.encrypted_payload) return entry;
  if (!key) return entry;

  const plain = await decryptJsonPayload<{
    title: string;
    location: string;
    mood_tag: string;
    rich_content: Record<string, unknown>;
    plain_text: string;
  }>(entry.encrypted_payload as EncryptedPayload, key);

  return {
    ...entry,
    title: plain.title,
    location: plain.location,
    mood_tag: plain.mood_tag,
    rich_content: plain.rich_content,
    plain_text: plain.plain_text,
  };
}

export async function upsertJournalEntry(
  userId: string,
  entry: Partial<JournalEntry> & { file_id: string },
  activeEncryptionKey?: CryptoKey | null
): Promise<JournalEntry> {
  const sb = requireSupabase();

  let rowPayload: Record<string, unknown> = {
    user_id: userId,
    file_id: entry.file_id,
    entry_date: entry.entry_date ?? new Date().toISOString().slice(0, 10),
    template_id: entry.template_id ?? null,
  };

  if (activeEncryptionKey) {
    const encrypted = await encryptJsonPayload(
      {
        title: entry.title ?? 'Untitled Entry',
        location: entry.location ?? '',
        mood_tag: entry.mood_tag ?? '',
        rich_content: entry.rich_content ?? {},
        plain_text: entry.plain_text ?? '',
      },
      activeEncryptionKey
    );

    rowPayload = {
      ...rowPayload,
      title: 'Locked Entry',
      location: '',
      mood_tag: '',
      rich_content: {},
      plain_text: '',
      is_encrypted: true,
      encrypted_payload: encrypted,
    };
  } else {
    rowPayload = {
      ...rowPayload,
      title: entry.title ?? 'Untitled Entry',
      location: entry.location ?? '',
      mood_tag: entry.mood_tag ?? '',
      rich_content: entry.rich_content ?? {},
      plain_text: entry.plain_text ?? '',
      is_encrypted: false,
      encrypted_payload: null,
    };
  }

  if (entry.id) {
    const { data, error } = await sb
      .from('journal_entries')
      .update(rowPayload)
      .eq('id', entry.id)
      .select('*')
      .single();

    if (error) throw error;
    return data as JournalEntry;
  } else {
    const { data, error } = await sb
      .from('journal_entries')
      .insert(rowPayload)
      .select('*')
      .single();

    if (error) throw error;
    return data as JournalEntry;
  }
}

export async function deleteJournalEntry(entryId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('journal_entries').delete().eq('id', entryId);
  if (error) throw error;
}

// -----------------------------------------------------------------------------
// Private Storage Media Uploads (with optional AES-GCM client-side encryption)
// -----------------------------------------------------------------------------

export async function listMediaAttachments(
  fileId: string,
  scope?: { entryId?: string | null; pageId?: string | null }
): Promise<MediaAttachment[]> {
  const sb = requireSupabase();
  let query = sb.from('media_attachments').select('*').eq('file_id', fileId);

  if (scope && Object.prototype.hasOwnProperty.call(scope, 'entryId')) {
    query = scope.entryId
      ? query.eq('entry_id', scope.entryId)
      : query.is('entry_id', null);
  }

  if (scope && Object.prototype.hasOwnProperty.call(scope, 'pageId')) {
    query = scope.pageId
      ? query.eq('page_id', scope.pageId)
      : query.is('page_id', null);
  }

  const { data, error } = await query
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as MediaAttachment[];
}

export async function attachUnassignedMediaToEntry(
  fileId: string,
  entryId: string
): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('media_attachments')
    .update({ entry_id: entryId })
    .eq('file_id', fileId)
    .is('entry_id', null)
    .is('page_id', null);

  if (error) throw error;
}

export async function listRecentMediaAttachments(
  userId: string,
  limit = 8
): Promise<MediaAttachment[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('media_attachments')
    .select('*')
    .eq('user_id', userId)
    .eq('is_encrypted', false)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as MediaAttachment[];
}

export async function uploadMediaAttachment(params: {
  userId: string;
  fileId: string;
  entryId?: string | null;
  pageId?: string | null;
  file: File;
  caption?: string;
  description?: string;
  encryptionKey?: CryptoKey | null;
  onProgress?: (pct: number) => void;
}): Promise<MediaAttachment> {
  if (params.entryId && params.pageId) {
    throw new Error('An attachment can belong to a journal entry or a Visual Diary page, not both.');
  }

  const sb = requireSupabase();

  // Determine a reliable MIME type for uploaded media.
  const fileMimeType = params.file.type || 'application/octet-stream';
  const mediaType = detectMediaType(fileMimeType);
  const maxAllowed = ALLOWED_MEDIA_LIMITS[mediaType];

  if (params.file.size > maxAllowed) {
    throw new Error(
      `File "${params.file.name}" exceeds the ${Math.round(maxAllowed / (1024 * 1024))} MB limit for ${mediaType}.`
    );
  }

  if (mediaType === 'document' && fileMimeType === 'application/octet-stream') {
    throw new Error(
      'The file type could not be identified. Please choose a supported image, video, audio, or document file.'
    );
  }

  params.onProgress?.(15);

  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${params.userId}/${params.fileId}/${Date.now()}_${safeName}`;

  let uploadBody: Blob | ArrayBuffer = params.file;
  let encryptionIv: string | null = null;
  let isEncrypted = false;

  // IMPORTANT:
  // Keep the original MIME type as Storage metadata even when the file
  // bytes are encrypted. The app downloads and decrypts the file before
  // creating a playback/preview Blob.
  const contentType = fileMimeType;

  if (params.encryptionKey) {
    const rawBuffer = await params.file.arrayBuffer();

    const { encryptedBuffer, iv } = await encryptBinaryBuffer(
      rawBuffer,
      params.encryptionKey
    );

    uploadBody = encryptedBuffer;
    encryptionIv = iv;
    isEncrypted = true;
  }

  params.onProgress?.(55);

  const { error: uploadError } = await sb.storage
    .from(WELLNEST_STORAGE_BUCKET)
    .upload(storagePath, uploadBody, {
      contentType,
      upsert: false,
    });

  if (uploadError) throw uploadError;

  params.onProgress?.(85);

  const { data, error: dbError } = await sb
    .from('media_attachments')
    .insert({
      user_id: params.userId,
      file_id: params.fileId,
      entry_id: params.entryId ?? null,
      page_id: params.pageId ?? null,
      media_type: mediaType,
      file_name: params.file.name,
      mime_type: fileMimeType,
      size_bytes: params.file.size,
      storage_path: storagePath,
      caption: params.caption ?? '',
      description: params.description ?? '',
      is_encrypted: isEncrypted,
      encryption_iv: encryptionIv,
    })
    .select('*')
    .single();

  if (dbError) {
    // Remove the uploaded object if its database record could not be saved.
    await sb.storage
      .from(WELLNEST_STORAGE_BUCKET)
      .remove([storagePath]);

    throw dbError;
  }

  params.onProgress?.(100);
  return data as MediaAttachment;
}

export async function getAttachmentObjectUrl(
  attachment: MediaAttachment,
  encryptionKey?: CryptoKey | null
): Promise<string> {
  const sb = requireSupabase();

  if (!attachment.is_encrypted) {
    const { data, error } = await sb.storage
      .from(WELLNEST_STORAGE_BUCKET)
      .createSignedUrl(attachment.storage_path, 3600);

    if (error || !data?.signedUrl) {
      throw error ?? new Error('Unable to generate signed media URL.');
    }

    return data.signedUrl;
  }

  if (!encryptionKey || !attachment.encryption_iv) {
    throw new Error('File must be unlocked to decrypt this attachment.');
  }

  const { data, error } = await sb.storage
    .from(WELLNEST_STORAGE_BUCKET)
    .download(attachment.storage_path);

  if (error || !data) {
    throw error ?? new Error('Failed to download encrypted media.');
  }

  const encryptedBuffer = await data.arrayBuffer();

  const decrypted = await decryptBinaryBuffer(
    encryptedBuffer,
    attachment.encryption_iv,
    encryptionKey
  );

  const blob = new Blob([decrypted], {
    type: attachment.mime_type || 'application/octet-stream',
  });

  return URL.createObjectURL(blob);
}

export async function updateMediaAttachment(
  attachmentId: string,
  updates: Partial<Pick<MediaAttachment, 'caption' | 'description' | 'crop_data' | 'sort_order'>>
): Promise<MediaAttachment> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('media_attachments')
    .update(updates)
    .eq('id', attachmentId)
    .select('*')
    .single();

  if (error) throw error;
  return data as MediaAttachment;
}

export async function deleteMediaAttachment(attachment: MediaAttachment): Promise<void> {
  const sb = requireSupabase();

  const { error: storageError } = await sb.storage
    .from(WELLNEST_STORAGE_BUCKET)
    .remove([attachment.storage_path]);

  if (storageError) throw storageError;

  const { error } = await sb
    .from('media_attachments')
    .delete()
    .eq('id', attachment.id);

  if (error) throw error;
}
