-- =============================================================================
-- WellNest Built-in Starter Journal Templates
-- PostgreSQL / Supabase Migration 0003
-- =============================================================================

insert into public.journal_templates (id, user_id, is_system, name, category, description, preview_color, content_template, canvas_template)
values
  (
    '10000000-0000-4000-8000-000000000001',
    null,
    true,
    'Daily Diary',
    'Personal',
    'Warm structured spaces for morning thoughts, highlights, and evening reflection.',
    '#EFEAF8',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Today''s Story"}]},{"type":"paragraph","content":[{"type":"text","text":"Capture the moments, conversations, and small details you want to remember."}]},{"type":"heading","attrs":{"level":3},"content":[{"type":"text","text":"Highlights"}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"First bright moment..."}]}]}]}]}'::jsonb,
    '{"background_color":"#FAF6EE","background_texture":"paper-grain","objects":[]}'::jsonb
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    null,
    true,
    'Weekly Journal',
    'Planning',
    'Seven-day narrative overview with milestones, wins, and creative prompts.',
    '#E5EDE6',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Week in Review"}]},{"type":"paragraph","content":[{"type":"text","text":"Theme for this week:"}]},{"type":"heading","attrs":{"level":3},"content":[{"type":"text","text":"Key Milestones"}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Monday — "}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Midweek — "}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Weekend — "}]}]}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000003',
    null,
    true,
    'Travel Memories',
    'Memories',
    'Postcard-inspired entry with route, places visited, food notes, and photo slots.',
    '#FBEAEF',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Destination & Route"}]},{"type":"paragraph","content":[{"type":"text","text":"Where did today take you? Note the sights, sounds, and favorite stops."}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000004',
    null,
    true,
    'Gratitude Journal',
    'Personal',
    'Grounded prompts for three appreciations, small joys, and people who helped.',
    '#FAF6EE',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Three Things I Appreciate"}]},{"type":"orderedList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":""}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":""}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":""}]}]}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000005',
    null,
    true,
    'Study Journal',
    'Academic',
    'Cornell-inspired lecture summary, key concepts, questions, and review takeaways.',
    '#E5EDE6',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Topic & Core Concepts"}]},{"type":"paragraph","content":[{"type":"text","text":"Summarize the lecture or reading in your own words."}]},{"type":"heading","attrs":{"level":3},"content":[{"type":"text","text":"Open Questions"}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":""}]}]}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000006',
    null,
    true,
    'Meeting Journal',
    'Professional',
    'Structured agenda, attendees, key decisions, and action items with owners.',
    '#EFEAF8',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Meeting Overview"}]},{"type":"paragraph","content":[{"type":"text","text":"Attendees & Objective:"}]},{"type":"heading","attrs":{"level":3},"content":[{"type":"text","text":"Decisions & Action Items"}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"[Owner] — "}]}]}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000007',
    null,
    true,
    'Project Journal',
    'Professional',
    'Track architecture notes, experiments, blockers, and next sprint milestones.',
    '#EFEAF8',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Project Log"}]},{"type":"paragraph","content":[{"type":"text","text":"Current milestone, decisions made, and next steps."}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000008',
    null,
    true,
    'Memory Journal',
    'Memories',
    'Preserve milestones, family stories, photos, voice clips, and personal artifacts.',
    '#FBEAEF',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"A Memory Worth Keeping"}]},{"type":"paragraph","content":[{"type":"text","text":"Describe the scene, attach photos or voice recordings, and tag the date and place."}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000009',
    null,
    true,
    'Minimal Journal',
    'Minimal',
    'Distraction-free clean typography on warm cream paper.',
    '#FDFBF7',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Begin writing..."}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000010',
    null,
    true,
    'Vintage Diary',
    'Creative',
    'Classic serif aesthetics with parchment tone and framed keepsake layout.',
    '#F3ECE0',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Chronicle"}]},{"type":"blockquote","content":[{"type":"paragraph","content":[{"type":"text","text":"A quiet reflection from today."}]}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000011',
    null,
    true,
    'Scrapbook Journal',
    'Creative',
    'Layered photo-first layout with captions, stickers, and story blocks.',
    '#FBEAEF',
    '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Scrapbook Spread"}]},{"type":"paragraph","content":[{"type":"text","text":"Add photographs, audio clips, and short stories beside each memory."}]}]}'::jsonb,
    null
  ),
  (
    '10000000-0000-4000-8000-000000000012',
    null,
    true,
    'Blank Page',
    'General',
    'A completely open page ready for your own structure and style.',
    '#FFFFFF',
    '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
    null
  )
on conflict (id) do nothing;
