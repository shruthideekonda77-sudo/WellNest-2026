-- Visual Diary media belongs to one canvas page, never to every page in the file.
alter table public.media_attachments
  add column if not exists page_id uuid;

alter table public.canvas_pages
  drop constraint if exists uq_canvas_pages_id_user_file;
alter table public.canvas_pages
  add constraint uq_canvas_pages_id_user_file unique (id, user_id, file_id);

alter table public.media_attachments
  drop constraint if exists fk_media_attachments_page_owner;
alter table public.media_attachments
  add constraint fk_media_attachments_page_owner
  foreign key (page_id, user_id, file_id)
  references public.canvas_pages (id, user_id, file_id)
  on delete cascade;

alter table public.media_attachments
  drop constraint if exists chk_media_attachments_single_scope;
alter table public.media_attachments
  add constraint chk_media_attachments_single_scope
  check (page_id is null or entry_id is null);

create index if not exists idx_media_attachments_page
  on public.media_attachments(user_id, file_id, page_id);

-- Ensure every existing Visual Diary with media has a first page to own it.
insert into public.canvas_pages (user_id, file_id, page_number, title)
select f.user_id, f.id, 1, 'Page 1'
from public.files f
where f.file_type = 'Visual Diary'
  and not exists (select 1 from public.canvas_pages p where p.file_id = f.id);

-- Move old Visual Diary file-level media to its first page.
update public.media_attachments m
set page_id = (
  select p.id from public.canvas_pages p
  where p.file_id = m.file_id
  order by p.page_number asc, p.created_at asc
  limit 1
),
entry_id = null
where m.page_id is null
  and exists (select 1 from public.files f where f.id = m.file_id and f.file_type = 'Visual Diary');

-- Move old journal-level media to the first journal entry when one exists.
update public.media_attachments m
set entry_id = (
  select e.id from public.journal_entries e
  where e.file_id = m.file_id
  order by e.created_at asc, e.entry_date asc
  limit 1
)
where m.entry_id is null
  and m.page_id is null
  and exists (select 1 from public.journal_entries e where e.file_id = m.file_id);
