-- =============================================================================
-- Migration 0004: Initial Taxonomies, Commission Defaults & Provisioning State
-- Contains ONLY structural taxonomies and configuration—NO fabricated users or sales.
-- =============================================================================

INSERT INTO public.admin_provisioning_state (singleton, expected_email, locked)
VALUES (true, 'mharronnoah@gmail.com', false)
ON CONFLICT (singleton) DO NOTHING;

INSERT INTO public.commission_settings (default_commission_bps, min_payout_centavos, currency, notes, is_active)
SELECT 1000, 50000, 'PHP', 'Initial default platform commission: 10.00% (1000 bps)', true
WHERE NOT EXISTS (SELECT 1 FROM public.commission_settings WHERE is_active = true);

INSERT INTO public.platform_settings (key, value, description, is_public)
VALUES
  (
    'marketplace_identity',
    '{"temporary_name":"[PLATFORM_NAME]","tagline":"Every resource has something to teach. Every creator has something to share."}'::jsonb,
    'Centralized platform identity tokens editable by super administrator.',
    true
  ),
  (
    'security_policies',
    '{"require_admin_mfa":true,"signed_download_ttl_seconds":60,"max_digital_upload_bytes":104857600}'::jsonb,
    'Platform-wide security enforcement settings.',
    false
  )
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.categories (name, slug, description, icon_name, sort_order)
VALUES
  ('Study Guides & Reviewers', 'study-guides-reviewers', 'Comprehensive reviewers, board exam notes, and subject outlines.', 'BookOpen', 1),
  ('Teaching & Lesson Kits', 'teaching-lesson-kits', 'Lesson plans, slide decks, rubrics, and classroom activities for educators.', 'Presentation', 2),
  ('Worksheets & Practice Sets', 'worksheets-practice-sets', 'Printable drills, problem sets, and formative assessments.', 'ClipboardList', 3),
  ('STEM & Laboratory Kits', 'stem-laboratory-kits', 'Physical lab kits, learning manipulatives, and hands-on science tools.', 'Microscope', 4),
  ('Programming & Tech Resources', 'programming-tech-resources', 'Coding workbooks, project templates, and technical study kits.', 'Code2', 5),
  ('Textbooks & Printed Workbooks', 'textbooks-printed-workbooks', 'Bound textbooks, physical workbooks, and curated reading packs.', 'Library', 6)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.academic_levels (name, slug, sort_order, description)
VALUES
  ('Early Childhood & Elementary', 'elementary', 1, 'Foundational literacy, numeracy, and discovery materials.'),
  ('Junior High School', 'junior-high', 2, 'Grades 7 to 10 core academic subjects.'),
  ('Senior High School', 'senior-high', 3, 'Grades 11 to 12 STEM, ABM, HUMSS, and TVL tracks.'),
  ('College & University', 'college-university', 4, 'Undergraduate and graduate coursework and research materials.'),
  ('Board & Licensure Exam Prep', 'board-exam-prep', 5, 'PRC licensure, civil service, and entrance exam preparation.'),
  ('Professional & Lifelong Learning', 'professional-lifelong', 6, 'Career upskilling, programming, and applied skills.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.subjects (name, slug, category_id, description)
SELECT s.name, s.slug, c.id, s.description
FROM (
  VALUES
    ('Mathematics & Statistics', 'mathematics-statistics', 'study-guides-reviewers', 'Algebra, calculus, probability, and applied statistics.'),
    ('Natural Sciences', 'natural-sciences', 'stem-laboratory-kits', 'Biology, chemistry, physics, and earth science.'),
    ('Computer Science & Python', 'computer-science-python', 'programming-tech-resources', 'Algorithms, Python programming, web engineering, and data literacy.'),
    ('Languages & Literature', 'languages-literature', 'study-guides-reviewers', 'English, Filipino, reading comprehension, and academic writing.'),
    ('Social Sciences & Humanities', 'social-sciences-humanities', 'teaching-lesson-kits', 'History, economics, psychology, and civic education.'),
    ('Accounting, Business & Management', 'accounting-business-management', 'worksheets-practice-sets', 'Financial accounting, entrepreneurship, and ABM competencies.'),
    ('Engineering & Architecture', 'engineering-architecture', 'study-guides-reviewers', 'Engineering mechanics, drafting, and licensure reviewers.'),
    ('Education & Pedagogy', 'education-pedagogy', 'teaching-lesson-kits', 'Curriculum design, LET preparation, and classroom pedagogy.')
) AS s(name, slug, cat_slug, description)
LEFT JOIN public.categories c ON c.slug = s.cat_slug
ON CONFLICT (slug) DO NOTHING;
