// Supabase Edge Function: pinterest-analyze
// Gemini credentials remain server-side. The function accepts an uploaded
// reference image or a Pinterest Pin URL and returns an original editable layout.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.46.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_TEXTURES = new Set(['none', 'paper-grain', 'dotted', 'lined', 'grid']);
const ALLOWED_OBJECT_TYPES = new Set(['heading', 'text', 'shape', 'frame', 'washi', 'sticker']);

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isAllowedPinterestHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'pinterest.com' || host.endsWith('.pinterest.com') || host === 'pin.it' || host.endsWith('.pin.it');
}

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'pinimg.com' || host.endsWith('.pinimg.com') || host === 'pinterest.com' || host.endsWith('.pinterest.com');
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function readAttribute(tag: string, name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = tag.match(new RegExp(`\\b${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? decodeHtml(match[1] ?? match[2] ?? match[3] ?? '') : null;
}

function extractOpenGraphImage(html: string): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const property = (readAttribute(tag, 'property') ?? readAttribute(tag, 'name') ?? '').toLowerCase();
    if (property === 'og:image' || property === 'og:image:secure_url') {
      const content = readAttribute(tag, 'content');
      if (content) return content;
    }
  }
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

async function fetchPinterestOgImage(pinUrl: string): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const parsed = new URL(pinUrl);
    if (parsed.protocol !== 'https:' || !isAllowedPinterestHost(parsed.hostname)) return null;

    const pageResponse = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; WellNestPreview/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(12_000),
    });
    if (!pageResponse.ok || !isAllowedPinterestHost(new URL(pageResponse.url).hostname)) return null;
    const html = await pageResponse.text();
    if (html.length > 2_000_000) return null;

    const rawImageUrl = extractOpenGraphImage(html);
    if (!rawImageUrl) return null;
    const imageUrl = new URL(rawImageUrl, pageResponse.url);
    if (imageUrl.protocol !== 'https:' || !isAllowedImageHost(imageUrl.hostname)) return null;

    const imageResponse = await fetch(imageUrl.toString(), {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; WellNestPreview/1.0)', Accept: 'image/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
    });
    if (!imageResponse.ok || !isAllowedImageHost(new URL(imageResponse.url).hostname)) return null;

    const mimeType = (imageResponse.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(mimeType)) return null;
    const contentLength = Number(imageResponse.headers.get('content-length') ?? 0);
    if (contentLength > MAX_IMAGE_BYTES) return null;

    const buffer = new Uint8Array(await imageResponse.arrayBuffer());
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
    return { base64: bytesToBase64(buffer), mimeType };
  } catch {
    return null;
  }
}

function parseGeminiLayout(raw: string): Record<string, unknown> {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') throw new Error('AI returned an invalid layout.');

  const palette = Array.isArray(parsed.palette)
    ? parsed.palette.filter((value): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)).slice(0, 8)
    : [];
  const backgroundColor = typeof parsed.background_color === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.background_color)
    ? parsed.background_color
    : '#FDFBF7';
  const texture = typeof parsed.background_texture === 'string' && ALLOWED_TEXTURES.has(parsed.background_texture)
    ? parsed.background_texture
    : 'paper-grain';
  const rawObjects = Array.isArray(parsed.objects) ? parsed.objects : [];
  const objects = rawObjects.slice(0, 15).flatMap((value) => {
    if (!value || typeof value !== 'object') return [];
    const object = value as Record<string, unknown>;
    if (typeof object.object_type !== 'string' || !ALLOWED_OBJECT_TYPES.has(object.object_type)) return [];
    const number = (key: string, fallback: number) => {
      const candidate = Number(object[key]);
      return Number.isFinite(candidate) ? candidate : fallback;
    };
    return [{
      object_type: object.object_type,
      name: typeof object.name === 'string' ? object.name.slice(0, 100) : 'Diary layer',
      x: Math.max(0, Math.min(780, number('x', 80))),
      y: Math.max(0, Math.min(1020, number('y', 100))),
      width: Math.max(20, Math.min(800, number('width', 200))),
      height: Math.max(20, Math.min(1040, number('height', 100))),
      rotation: Math.max(-45, Math.min(45, number('rotation', 0))),
      opacity: Math.max(0.1, Math.min(1, number('opacity', 1))),
      props: object.props && typeof object.props === 'object' && !Array.isArray(object.props) ? object.props : {},
    }];
  });

  if (!objects.length) throw new Error('AI could not create usable editable objects. Try another image or add a style note.');
  return {
    styleName: typeof parsed.styleName === 'string' ? parsed.styleName.slice(0, 80) : 'Pinterest-inspired spread',
    palette: palette.length ? palette : [backgroundColor, '#E8DCCB', '#8C6EC7'],
    background_color: backgroundColor,
    background_texture: texture,
    objects,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ code: 'METHOD_NOT_ALLOWED', error: 'Use POST for Pinterest analysis.' }, 405);

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return jsonResponse({ code: 'UNAUTHORIZED', error: 'Please sign in before using Pinterest AI.' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ code: 'SUPABASE_NOT_CONFIGURED', error: 'The Pinterest function is missing its Supabase environment configuration.' }, 503);
    }
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return jsonResponse({ code: 'UNAUTHORIZED', error: 'Your session could not be verified. Sign in again and retry.' }, 401);

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiKey) {
      return jsonResponse({
        code: 'AI_NOT_CONFIGURED',
        error: 'Pinterest AI is not configured yet. Add GEMINI_API_KEY to Supabase Edge Function secrets and redeploy pinterest-analyze.',
      }, 503);
    }

    const body = await req.json() as AnalyzeRequest;
    let imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.replace(/^data:image\/[^;]+;base64,/i, '').trim() : '';
    let mimeType = typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].toLowerCase() : 'image/jpeg';

    if (imageBase64) {
      if (!ALLOWED_IMAGE_TYPES.has(mimeType)) return jsonResponse({ code: 'INVALID_IMAGE_TYPE', error: 'Upload a JPG, PNG, WEBP, or GIF reference image.' }, 415);
      if (imageBase64.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 8) return jsonResponse({ code: 'IMAGE_TOO_LARGE', error: 'Reference images must be 12 MB or smaller.' }, 413);
    } else if (typeof body.pinterestUrl === 'string' && body.pinterestUrl.trim()) {
      const fetched = await fetchPinterestOgImage(body.pinterestUrl.trim());
      if (!fetched) {
        return jsonResponse({
          code: 'URL_INACCESSIBLE',
          error: 'Pinterest did not provide an accessible preview image for that Pin. Upload a screenshot of the Pin instead.',
        }, 422);
      }
      imageBase64 = fetched.base64;
      mimeType = fetched.mimeType;
    }

    if (!imageBase64) return jsonResponse({ code: 'IMAGE_REQUIRED', error: 'Paste a Pinterest Pin URL or upload a reference screenshot.' }, 400);

    const systemPrompt = `You are a creative journal layout designer for WellNest Visual Diary Studio. Analyze the reference image's mood, composition, color palette, typography feel, paper texture, and decorative balance. Do not reproduce copyrighted artwork, logos, or exact photos. Create an original editable diary layout for an 800x1040 canvas. Return only JSON with this shape: {"styleName":"short name","palette":["#hex"],"background_color":"#hex","background_texture":"none|paper-grain|dotted|lined|grid","objects":[{"object_type":"heading|text|shape|frame|washi|sticker","name":"layer name","x":number,"y":number,"width":number,"height":number,"rotation":number,"opacity":number,"props":{"text":"optional editable copy","fontSize":number,"fontFamily":"Fraunces|Plus Jakarta Sans","fill":"#hex","stroke":"#hex","cornerRadius":number,"shapeKind":"rect|circle|pill","frameStyle":"polaroid|arch|classic","stickerId":"botanical-leaf|star-sparkle|heart-stamp|sun-doodle|coffee-cup|moon-crescent|ribbon-bow","washiPattern":"stripe|dots|solid"}}]}. Include 6 to 11 well-spaced objects. Keep all positions within the canvas.`;

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body: JSON.stringify({
          contents: [{ parts: [
            { text: body.promptNote ? `${systemPrompt}\nStyle note: ${String(body.promptNote).slice(0, 500)}` : systemPrompt },
            { inline_data: { mime_type: mimeType, data: imageBase64 } },
          ] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.65 },
        }),
        signal: AbortSignal.timeout(45_000),
      }
    );

    if (!geminiResponse.ok) {
      let detail = '';
      try {
        const errorBody = await geminiResponse.json();
        detail = errorBody?.error?.message ?? '';
      } catch { /* keep generic response */ }
      return jsonResponse({
        code: 'GEMINI_REQUEST_FAILED',
        error: detail || `The AI image service returned status ${geminiResponse.status}. Check the Gemini API key and quota.`,
      }, 502);
    }

    const geminiData = await geminiResponse.json();
    const rawText = geminiData?.candidates?.[0]?.content?.parts?.find((part: { text?: string }) => typeof part.text === 'string')?.text;
    if (!rawText) return jsonResponse({ code: 'EMPTY_AI_RESPONSE', error: 'The AI service returned no layout. Please try again.' }, 502);

    const layout = parseGeminiLayout(rawText);
    return jsonResponse({ layout });
  } catch (err) {
    const message = err instanceof Error && err.name === 'TimeoutError'
      ? 'Pinterest AI took too long to respond. Please try again.'
      : err instanceof Error ? err.message : 'Unexpected Pinterest analysis error.';
    return jsonResponse({ code: 'PINTEREST_ANALYSIS_FAILED', error: message }, 500);
  }
});
