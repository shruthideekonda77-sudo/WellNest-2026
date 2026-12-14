import { requireSupabase, WELLNEST_STORAGE_BUCKET } from '@/lib/supabase';
import { decryptJsonPayload, encryptJsonPayload } from '@/lib/crypto';
import type {
  BackgroundTexture,
  CanvasObject,
  CanvasPage,
  EncryptedPayload,
} from '@/types/wellnest';

export async function listCanvasPages(fileId: string): Promise<CanvasPage[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('canvas_pages')
    .select('*')
    .eq('file_id', fileId)
    .order('page_number', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CanvasPage[];
}

export async function createCanvasPage(
  userId: string,
  fileId: string,
  pageNumber: number,
  options?: Partial<Pick<CanvasPage, 'title' | 'background_color' | 'background_texture' | 'ai_inspired_meta'>>
): Promise<CanvasPage> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('canvas_pages')
    .insert({
      user_id: userId,
      file_id: fileId,
      page_number: pageNumber,
      title: options?.title ?? `Page ${pageNumber}`,
      background_color: options?.background_color ?? '#FDFBF7',
      background_texture: options?.background_texture ?? 'paper-grain',
      ai_inspired_meta: options?.ai_inspired_meta ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as CanvasPage;
}

export async function updateCanvasPage(
  pageId: string,
  updates: Partial<
    Pick<
      CanvasPage,
      'title' | 'background_color' | 'background_texture' | 'background_image_path' | 'reference_image_path' | 'ai_inspired_meta'
    >
  >
): Promise<CanvasPage> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('canvas_pages')
    .update(updates)
    .eq('id', pageId)
    .select('*')
    .single();
  if (error) throw error;
  return data as CanvasPage;
}

export async function listCanvasObjects(pageId: string): Promise<CanvasObject[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('canvas_objects')
    .select('*')
    .eq('page_id', pageId)
    .order('z_index', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CanvasObject[];
}

export async function saveCanvasPageSnapshot(
  userId: string,
  page: CanvasPage,
  objects: CanvasObject[],
  encryptionKey?: CryptoKey | null
): Promise<void> {
  const sb = requireSupabase();

  if (encryptionKey) {
    const encryptedPayload = await encryptJsonPayload({ page, objects }, encryptionKey);
    await sb
      .from('canvas_pages')
      .update({
        is_encrypted: true,
        encrypted_payload: encryptedPayload,
      })
      .eq('id', page.id);
    // Keep plaintext canvas_objects cleared when page is encrypted
    await sb.from('canvas_objects').delete().eq('page_id', page.id);
    return;
  }

  await sb
    .from('canvas_pages')
    .update({
      title: page.title,
      background_color: page.background_color,
      background_texture: page.background_texture,
      ai_inspired_meta: page.ai_inspired_meta,
      is_encrypted: false,
      encrypted_payload: null,
    })
    .eq('id', page.id);

  // Replace objects cleanly for the page to ensure ordering & deletions stay synced
  await sb.from('canvas_objects').delete().eq('page_id', page.id);
  if (objects.length > 0) {
    const rows = objects.map((obj, idx) => ({
      id: obj.id,
      user_id: userId,
      page_id: page.id,
      object_type: obj.object_type,
      name: obj.name,
      x: obj.x,
      y: obj.y,
      width: obj.width,
      height: obj.height,
      rotation: obj.rotation,
      opacity: obj.opacity,
      z_index: idx,
      locked: obj.locked,
      visible: obj.visible,
      props: obj.props,
    }));
    const { error } = await sb.from('canvas_objects').insert(rows);
    if (error) throw error;
  }
}

export async function decryptCanvasPageIfNeeded(
  page: CanvasPage,
  key: CryptoKey | null
): Promise<{ page: CanvasPage; objects: CanvasObject[] | null }> {
  if (!page.is_encrypted || !page.encrypted_payload) {
    return { page, objects: null };
  }
  if (!key) {
    throw new Error('File must be unlocked to view encrypted canvas pages.');
  }
  const plain = await decryptJsonPayload<{ page: CanvasPage; objects: CanvasObject[] }>(
    page.encrypted_payload as EncryptedPayload,
    key
  );
  return { page: plain.page, objects: plain.objects };
}

export async function uploadCanvasImageAsset(
  userId: string,
  fileId: string,
  file: File
): Promise<{ storagePath: string; signedUrl: string }> {
  const sb = requireSupabase();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${userId}/${fileId}/canvas_${Date.now()}_${safeName}`;
  const { error } = await sb.storage.from(WELLNEST_STORAGE_BUCKET).upload(storagePath, file, {
    contentType: file.type || 'image/png',
  });
  if (error) throw error;
  const { data } = await sb.storage.from(WELLNEST_STORAGE_BUCKET).createSignedUrl(storagePath, 3600 * 12);
  return { storagePath, signedUrl: data?.signedUrl ?? '' };
}

export async function getCanvasImageSignedUrl(storagePath: string): Promise<string> {
  const sb = requireSupabase();
  const { data, error } = await sb.storage
    .from(WELLNEST_STORAGE_BUCKET)
    .createSignedUrl(storagePath, 3600 * 12);
  if (error || !data?.signedUrl) throw error ?? new Error('Unable to refresh canvas image URL.');
  return data.signedUrl;
}

export async function duplicateCanvasImageAsset(
  userId: string,
  targetFileId: string,
  sourceStoragePath: string,
  fileName: string
): Promise<{ storagePath: string; signedUrl: string }> {
  const sb = requireSupabase();
  const { data: sourceBlob, error: downloadError } = await sb.storage
    .from(WELLNEST_STORAGE_BUCKET)
    .download(sourceStoragePath);
  if (downloadError || !sourceBlob) throw downloadError ?? new Error('Could not copy the template photo.');

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'template-photo';
  const storagePath = `${userId}/${targetFileId}/canvas_${Date.now()}_${safeName}`;
  const { error: uploadError } = await sb.storage
    .from(WELLNEST_STORAGE_BUCKET)
    .upload(storagePath, sourceBlob, {
      contentType: sourceBlob.type || 'image/png',
      upsert: false,
    });
  if (uploadError) throw uploadError;

  const signedUrl = await getCanvasImageSignedUrl(storagePath);
  return { storagePath, signedUrl };
}

// -----------------------------------------------------------------------------
// Pinterest-Inspired Editable Design Generator
// -----------------------------------------------------------------------------

export interface GeneratedLayoutResult {
  styleName: string;
  palette: string[];
  background_color: string;
  background_texture: BackgroundTexture;
  objects: Array<{
    object_type: CanvasObject['object_type'];
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    opacity: number;
    props: CanvasObject['props'];
  }>;
}

export async function analyzePinterestReference(input: {
  pinterestUrl?: string;
  imageBase64?: string;
  mimeType?: string;
  promptNote?: string;
}): Promise<{ layout: GeneratedLayoutResult } | { error: string; code?: string }> {
  const sb = requireSupabase();
  const { data, error } = await sb.functions.invoke('pinterest-analyze', {
    body: input,
  });

  if (data?.error) {
    return { error: String(data.error), code: typeof data.code === 'string' ? data.code : 'AI_ERROR' };
  }

  if (error) {
    return {
      error: error.message || 'Pinterest AI endpoint is unavailable. Deploy the pinterest-analyze function and configure its Gemini secret.',
      code: 'AI_UNAVAILABLE',
    };
  }


  if (!data?.layout) {
    return { error: 'AI returned an empty layout response.', code: 'EMPTY_RESPONSE' };
  }

  return { layout: data.layout as GeneratedLayoutResult };
}
