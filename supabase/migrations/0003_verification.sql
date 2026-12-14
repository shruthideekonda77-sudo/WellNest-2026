
-- ============================================
-- WELLNEST DATABASE SECURITY VERIFICATION
-- ============================================

-- 1. Check RLS on all 16 tables
SELECT
    tablename,
    rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;


-- 2. Check private storage bucket
SELECT
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
FROM storage.buckets
WHERE id = 'wellnest-media';


-- 3. Check storage policies
SELECT
    policyname,
    cmd,
    roles
FROM pg_policies
WHERE schemaname = 'storage'
AND tablename = 'objects'
AND policyname LIKE '%media objects%';


-- 4. Check signup trigger
SELECT
    trigger_name,
    event_manipulation,
    action_timing
FROM information_schema.triggers
WHERE trigger_name = 'on_auth_user_created';


-- 5. Check ownership constraints
SELECT
    conname,
    conrelid::regclass AS table_name
FROM pg_constraint
WHERE conname LIKE 'fk_%_owner'
ORDER BY conname;


-- 6. Check signup function security
SELECT
    p.proname,
    p.prosecdef AS security_definer,
    p.proconfig AS function_settings
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
AND p.proname = 'handle_new_user';
