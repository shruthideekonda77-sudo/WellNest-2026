
-- =============================================================================
-- WELLNEST MIGRATION 0002
-- Row Level Security, Auto-Provisioning, Ownership Integrity & Private Storage
-- PostgreSQL / Supabase
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SECURE USER SIGNUP AUTO-PROVISIONING
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        COALESCE(NEW.email, '')
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.user_preferences (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();


-- -----------------------------------------------------------------------------
-- 2. ENABLE ROW LEVEL SECURITY ON ALL 16 TABLES
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canvas_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canvas_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;


-- -----------------------------------------------------------------------------
-- 3. PROFILE POLICIES
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;
CREATE POLICY "Users view own profile"
ON public.profiles
FOR SELECT TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile"
ON public.profiles
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
ON public.profiles
FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);


-- -----------------------------------------------------------------------------
-- 4. JOURNAL TEMPLATE POLICIES
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Read system or own templates"
ON public.journal_templates;

CREATE POLICY "Read system or own templates"
ON public.journal_templates
FOR SELECT TO authenticated
USING (
    is_system = TRUE
    OR auth.uid() = user_id
);

DROP POLICY IF EXISTS "Insert own templates"
ON public.journal_templates;

CREATE POLICY "Insert own templates"
ON public.journal_templates
FOR INSERT TO authenticated
WITH CHECK (
    auth.uid() = user_id
    AND is_system = FALSE
);

DROP POLICY IF EXISTS "Update own templates"
ON public.journal_templates;

CREATE POLICY "Update own templates"
ON public.journal_templates
FOR UPDATE TO authenticated
USING (
    auth.uid() = user_id
    AND is_system = FALSE
)
WITH CHECK (
    auth.uid() = user_id
    AND is_system = FALSE
);

DROP POLICY IF EXISTS "Delete own templates"
ON public.journal_templates;

CREATE POLICY "Delete own templates"
ON public.journal_templates
FOR DELETE TO authenticated
USING (
    auth.uid() = user_id
    AND is_system = FALSE
);


-- -----------------------------------------------------------------------------
-- 5. USER OWNERSHIP POLICIES FOR REMAINING TABLES
-- -----------------------------------------------------------------------------

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'user_preferences',
        'folders',
        'files',
        'journal_entries',
        'media_attachments',
        'canvas_pages',
        'canvas_objects',
        'daily_plans',
        'daily_tasks',
        'task_status_history',
        'calendar_events',
        'reminders',
        'notifications',
        'push_subscriptions'
    ]
    LOOP
        EXECUTE format(
            'DROP POLICY IF EXISTS %I ON public.%I',
            'Select own ' || tbl, tbl
        );

        EXECUTE format(
            'CREATE POLICY %I ON public.%I
             FOR SELECT TO authenticated
             USING (auth.uid() = user_id)',
            'Select own ' || tbl, tbl
        );

        EXECUTE format(
            'DROP POLICY IF EXISTS %I ON public.%I',
            'Insert own ' || tbl, tbl
        );

        EXECUTE format(
            'CREATE POLICY %I ON public.%I
             FOR INSERT TO authenticated
             WITH CHECK (auth.uid() = user_id)',
            'Insert own ' || tbl, tbl
        );

        EXECUTE format(
            'DROP POLICY IF EXISTS %I ON public.%I',
            'Update own ' || tbl, tbl
        );

        EXECUTE format(
            'CREATE POLICY %I ON public.%I
             FOR UPDATE TO authenticated
             USING (auth.uid() = user_id)
             WITH CHECK (auth.uid() = user_id)',
            'Update own ' || tbl, tbl
        );

        EXECUTE format(
            'DROP POLICY IF EXISTS %I ON public.%I',
            'Delete own ' || tbl, tbl
        );

        EXECUTE format(
            'CREATE POLICY %I ON public.%I
             FOR DELETE TO authenticated
             USING (auth.uid() = user_id)',
            'Delete own ' || tbl, tbl
        );
    END LOOP;
END;
$$;


-- -----------------------------------------------------------------------------
-- 6. COMPOSITE UNIQUE CONSTRAINTS
-- These allow foreign keys to verify both record ID and owner.
-- -----------------------------------------------------------------------------

ALTER TABLE public.folders
DROP CONSTRAINT IF EXISTS uq_folders_id_user;

ALTER TABLE public.folders
ADD CONSTRAINT uq_folders_id_user
UNIQUE (id, user_id);

ALTER TABLE public.files
DROP CONSTRAINT IF EXISTS uq_files_id_user;

ALTER TABLE public.files
ADD CONSTRAINT uq_files_id_user
UNIQUE (id, user_id);

ALTER TABLE public.journal_entries
DROP CONSTRAINT IF EXISTS uq_journal_entries_id_user_file;

ALTER TABLE public.journal_entries
ADD CONSTRAINT uq_journal_entries_id_user_file
UNIQUE (id, user_id, file_id);

ALTER TABLE public.canvas_pages
DROP CONSTRAINT IF EXISTS uq_canvas_pages_id_user;

ALTER TABLE public.canvas_pages
ADD CONSTRAINT uq_canvas_pages_id_user
UNIQUE (id, user_id);

ALTER TABLE public.daily_tasks
DROP CONSTRAINT IF EXISTS uq_daily_tasks_id_user;

ALTER TABLE public.daily_tasks
ADD CONSTRAINT uq_daily_tasks_id_user
UNIQUE (id, user_id);

ALTER TABLE public.calendar_events
DROP CONSTRAINT IF EXISTS uq_calendar_events_id_user;

ALTER TABLE public.calendar_events
ADD CONSTRAINT uq_calendar_events_id_user
UNIQUE (id, user_id);

ALTER TABLE public.reminders
DROP CONSTRAINT IF EXISTS uq_reminders_id_user;

ALTER TABLE public.reminders
ADD CONSTRAINT uq_reminders_id_user
UNIQUE (id, user_id);


-- -----------------------------------------------------------------------------
-- 7. FOLDER OWNERSHIP RELATIONSHIPS
-- -----------------------------------------------------------------------------

ALTER TABLE public.folders
DROP CONSTRAINT IF EXISTS fk_folders_parent_owner;

ALTER TABLE public.folders
ADD CONSTRAINT fk_folders_parent_owner
FOREIGN KEY (parent_id, user_id)
REFERENCES public.folders (id, user_id)
ON DELETE CASCADE;


-- -----------------------------------------------------------------------------
-- 8. FILE OWNERSHIP RELATIONSHIPS
-- -----------------------------------------------------------------------------

ALTER TABLE public.files
DROP CONSTRAINT IF EXISTS fk_files_folder_owner;

ALTER TABLE public.files
ADD CONSTRAINT fk_files_folder_owner
FOREIGN KEY (folder_id, user_id)
REFERENCES public.folders (id, user_id)
ON DELETE SET NULL (folder_id);


-- -----------------------------------------------------------------------------
-- 9. JOURNAL ENTRY OWNERSHIP RELATIONSHIPS
-- -----------------------------------------------------------------------------

ALTER TABLE public.journal_entries
DROP CONSTRAINT IF EXISTS fk_journal_entries_file_owner;

ALTER TABLE public.journal_entries
ADD CONSTRAINT fk_journal_entries_file_owner
FOREIGN KEY (file_id, user_id)
REFERENCES public.files (id, user_id)
ON DELETE CASCADE;


-- -----------------------------------------------------------------------------
-- 10. MEDIA ATTACHMENT OWNERSHIP RELATIONSHIPS
-- -----------------------------------------------------------------------------

ALTER TABLE public.media_attachments
DROP CONSTRAINT IF EXISTS fk_media_file_owner;

ALTER TABLE public.media_attachments
ADD CONSTRAINT fk_media_file_owner
FOREIGN KEY (file_id, user_id)
REFERENCES public.files (id, user_id)
ON DELETE CASCADE;

ALTER TABLE public.media_attachments
DROP CONSTRAINT IF EXISTS fk_media_entry_owner;

ALTER TABLE public.media_attachments
ADD CONSTRAINT fk_media_entry_owner
FOREIGN KEY (entry_id, user_id, file_id)
REFERENCES public.journal_entries (id, user_id, file_id)
ON DELETE CASCADE;


-- -----------------------------------------------------------------------------
-- 11. CANVAS OWNERSHIP RELATIONSHIPS
-- -----------------------------------------------------------------------------

ALTER TABLE public.canvas_pages
DROP CONSTRAINT IF EXISTS fk_canvas_pages_file_owner;

ALTER TABLE public.canvas_pages
ADD CONSTRAINT fk_canvas_pages_file_owner
FOREIGN KEY (file_id, user_id)
REFERENCES public.files (id, user_id)
ON DELETE CASCADE;

ALTER TABLE public.canvas_objects
DROP CONSTRAINT IF EXISTS fk_canvas_objects_page_owner;

ALTER TABLE public.canvas_objects
ADD CONSTRAINT fk_canvas_objects_page_owner
FOREIGN KEY (page_id, user_id)
REFERENCES public.canvas_pages (id, user_id)
ON DELETE CASCADE;


-- -----------------------------------------------------------------------------
-- 12. DAILY TASK OWNERSHIP RELATIONSHIPS
-- -----------------------------------------------------------------------------

ALTER TABLE public.daily_tasks
DROP CONSTRAINT IF EXISTS fk_tasks_postponed_from_owner;

ALTER TABLE public.daily_tasks
ADD CONSTRAINT fk_tasks_postponed_from_owner
FOREIGN KEY (postponed_from_task_id, user_id)
REFERENCES public.daily_tasks (id, user_id)
ON DELETE SET NULL (postponed_from_task_id);

ALTER TABLE public.daily_tasks
DROP CONSTRAINT IF EXISTS fk_tasks_postponed_to_owner;

ALTER TABLE public.daily_tasks
ADD CONSTRAINT fk_tasks_postponed_to_owner
FOREIGN KEY (postponed_to_task_id, user_id)
REFERENCES public.daily_tasks (id, user_id)
ON DELETE SET NULL (postponed_to_task_id);

ALTER TABLE public.daily_tasks
DROP CONSTRAINT IF EXISTS fk_tasks_original_owner;

ALTER TABLE public.daily_tasks
ADD CONSTRAINT fk_tasks_original_owner
FOREIGN KEY (original_task_id, user_id)
REFERENCES public.daily_tasks (id, user_id)
ON DELETE SET NULL (original_task_id);

ALTER TABLE public.task_status_history
DROP CONSTRAINT IF EXISTS fk_task_history_task_owner;

ALTER TABLE public.task_status_history
ADD CONSTRAINT fk_task_history_task_owner
FOREIGN KEY (task_id, user_id)
REFERENCES public.daily_tasks (id, user_id)
ON DELETE CASCADE;


-- -----------------------------------------------------------------------------
-- 13. CALENDAR EVENT OWNERSHIP RELATIONSHIPS
-- -----------------------------------------------------------------------------

ALTER TABLE public.calendar_events
DROP CONSTRAINT IF EXISTS fk_calendar_file_owner;

ALTER TABLE public.calendar_events
ADD CONSTRAINT fk_calendar_file_owner
FOREIGN KEY (related_file_id, user_id)
REFERENCES public.files (id, user_id)
ON DELETE SET NULL (related_file_id);

ALTER TABLE public.calendar_events
DROP CONSTRAINT IF EXISTS fk_calendar_task_owner;

ALTER TABLE public.calendar_events
ADD CONSTRAINT fk_calendar_task_owner
FOREIGN KEY (related_task_id, user_id)
REFERENCES public.daily_tasks (id, user_id)
ON DELETE SET NULL (related_task_id);


-- -----------------------------------------------------------------------------
-- 14. REMINDER OWNERSHIP RELATIONSHIPS
-- -----------------------------------------------------------------------------

ALTER TABLE public.reminders
DROP CONSTRAINT IF EXISTS fk_reminders_file_owner;

ALTER TABLE public.reminders
ADD CONSTRAINT fk_reminders_file_owner
FOREIGN KEY (related_file_id, user_id)
REFERENCES public.files (id, user_id)
ON DELETE SET NULL (related_file_id);

ALTER TABLE public.reminders
DROP CONSTRAINT IF EXISTS fk_reminders_task_owner;

ALTER TABLE public.reminders
ADD CONSTRAINT fk_reminders_task_owner
FOREIGN KEY (related_task_id, user_id)
REFERENCES public.daily_tasks (id, user_id)
ON DELETE SET NULL (related_task_id);

ALTER TABLE public.reminders
DROP CONSTRAINT IF EXISTS fk_reminders_event_owner;

ALTER TABLE public.reminders
ADD CONSTRAINT fk_reminders_event_owner
FOREIGN KEY (related_event_id, user_id)
REFERENCES public.calendar_events (id, user_id)
ON DELETE SET NULL (related_event_id);


-- -----------------------------------------------------------------------------
-- 15. NOTIFICATION OWNERSHIP RELATIONSHIP
-- -----------------------------------------------------------------------------

ALTER TABLE public.notifications
DROP CONSTRAINT IF EXISTS fk_notifications_reminder_owner;

ALTER TABLE public.notifications
ADD CONSTRAINT fk_notifications_reminder_owner
FOREIGN KEY (reminder_id, user_id)
REFERENCES public.reminders (id, user_id)
ON DELETE CASCADE;


-- -----------------------------------------------------------------------------
-- 16. CUSTOM JOURNAL TEMPLATE OWNERSHIP VALIDATION
-- System templates can be shared.
-- Custom templates must belong to the same user.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.validate_template_owner()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.template_id IS NOT NULL
       AND NOT EXISTS (
           SELECT 1
           FROM public.journal_templates jt
           WHERE jt.id = NEW.template_id
             AND (
                 jt.is_system = TRUE
                 OR jt.user_id = NEW.user_id
             )
       )
    THEN
        RAISE EXCEPTION
            'Template does not exist or does not belong to this user.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_file_template
ON public.files;

CREATE TRIGGER trg_validate_file_template
BEFORE INSERT OR UPDATE OF template_id, user_id
ON public.files
FOR EACH ROW
EXECUTE FUNCTION public.validate_template_owner();

DROP TRIGGER IF EXISTS trg_validate_journal_template
ON public.journal_entries;

CREATE TRIGGER trg_validate_journal_template
BEFORE INSERT OR UPDATE OF template_id, user_id
ON public.journal_entries
FOR EACH ROW
EXECUTE FUNCTION public.validate_template_owner();

REVOKE ALL ON FUNCTION public.validate_template_owner()
FROM PUBLIC, anon, authenticated;


-- -----------------------------------------------------------------------------
-- 17. PRIVATE STORAGE BUCKET
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'wellnest-media',
    'wellnest-media',
    FALSE,
    52428800,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'video/mp4',
        'video/webm',
        'video/quicktime',
        'audio/webm',
        'audio/mpeg',
        'audio/wav',
        'audio/ogg',
        'audio/mp4',
        'application/pdf',
        'text/plain'
    ]
)
ON CONFLICT (id)
DO UPDATE SET
    public = FALSE,
    file_size_limit = 52428800,
    allowed_mime_types = EXCLUDED.allowed_mime_types;


-- -----------------------------------------------------------------------------
-- 18. PRIVATE STORAGE ACCESS POLICIES
-- Object path must start with the authenticated user's UUID.
-- Example: UUID/photo.jpg
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users view own media objects"
ON storage.objects;

CREATE POLICY "Users view own media objects"
ON storage.objects
FOR SELECT TO authenticated
USING (
    bucket_id = 'wellnest-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Users upload own media objects"
ON storage.objects;

CREATE POLICY "Users upload own media objects"
ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'wellnest-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Users update own media objects"
ON storage.objects;

CREATE POLICY "Users update own media objects"
ON storage.objects
FOR UPDATE TO authenticated
USING (
    bucket_id = 'wellnest-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
)
WITH CHECK (
    bucket_id = 'wellnest-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Users delete own media objects"
ON storage.objects;

CREATE POLICY "Users delete own media objects"
ON storage.objects
FOR DELETE TO authenticated
USING (
    bucket_id = 'wellnest-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
);


-- =============================================================================
-- END OF WELLNEST MIGRATION 0002
-- =============================================================================
