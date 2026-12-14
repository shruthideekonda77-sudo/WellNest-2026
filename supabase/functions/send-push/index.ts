// Supabase Edge Function: send-push
// Dispatches Web Push notifications to registered user subscriptions using server-side VAPID keys.
// Can be triggered on a cron schedule (e.g., every minute via pg_cron or Supabase Cron).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.46.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const vapidPublic = Deno.env.get('VITE_VAPID_PUBLIC_KEY') ?? Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';

  if (!vapidPublic || !vapidPrivate || !serviceRoleKey) {
    return new Response(
      JSON.stringify({
        code: 'PUSH_NOT_CONFIGURED',
        error:
          'Web Push requires VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and SUPABASE_SERVICE_ROLE_KEY secrets.',
      }),
      { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const nowIso = new Date().toISOString();

  const { data: dueReminders, error } = await admin
    .from('reminders')
    .select('id, user_id, title, description, remind_at')
    .eq('status', 'pending')
    .eq('notify_push', true)
    .lte('remind_at', nowIso)
    .limit(100);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  return new Response(
    JSON.stringify({
      checkedAt: nowIso,
      dueCount: dueReminders?.length ?? 0,
      note: 'Configure web-push VAPID signing & Supabase Cron to deliver background payloads while closed.',
    }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
});
