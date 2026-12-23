-- Distribute themes across existing templates.
-- The app reads each template's theme from the existing default_theme_id column,
-- so the distribution is written there (no separate theme column is added).

-- Templates that already had a deliberately chosen theme keep it.
CREATE TEMP TABLE _kept_template_themes ON COMMIT DROP AS
  SELECT id, default_theme_id FROM public.templates
  WHERE default_theme_id IS NOT NULL AND default_theme_id <> 'classic';

UPDATE public.templates SET default_theme_id = 'classic' WHERE default_theme_id IS NULL;

-- Distribute themes across existing templates for visual variety
-- Strategy & Leadership: professional/authoritative themes
UPDATE public.templates SET default_theme_id = 'slate_blue' WHERE category = 'Strategy and Leadership' AND slug LIKE '%executive%';
UPDATE public.templates SET default_theme_id = 'midnight' WHERE category = 'Strategy and Leadership' AND slug LIKE '%strategic%';
UPDATE public.templates SET default_theme_id = 'ink' WHERE category = 'Strategy and Leadership' AND slug LIKE '%annual%';
UPDATE public.templates SET default_theme_id = 'graphite' WHERE category = 'Strategy and Leadership' AND slug LIKE '%board%';
UPDATE public.templates SET default_theme_id = 'ocean' WHERE category = 'Strategy and Leadership' AND slug LIKE '%growth%';
UPDATE public.templates SET default_theme_id = 'wine' WHERE category = 'Strategy and Leadership' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Strategy and Leadership' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'terracotta' WHERE category = 'Strategy and Leadership' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Strategy and Leadership' AND default_theme_id = 'classic' LIMIT 2);

-- Startup & Fundraising: bold/energetic themes
UPDATE public.templates SET default_theme_id = 'coral' WHERE category = 'Startup and Fundraising' AND slug LIKE '%pitch%';
UPDATE public.templates SET default_theme_id = 'sunset' WHERE category = 'Startup and Fundraising' AND slug LIKE '%investor%';
UPDATE public.templates SET default_theme_id = 'neon' WHERE category = 'Startup and Fundraising' AND slug LIKE '%launch%';
UPDATE public.templates SET default_theme_id = 'candy' WHERE category = 'Startup and Fundraising' AND slug LIKE '%demo%';
UPDATE public.templates SET default_theme_id = 'citrus' WHERE category = 'Startup and Fundraising' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Startup and Fundraising' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'apricot' WHERE category = 'Startup and Fundraising' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Startup and Fundraising' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'lavender' WHERE category = 'Startup and Fundraising' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Startup and Fundraising' AND default_theme_id = 'classic' LIMIT 3);

-- Sales & Marketing: attention-grabbing themes
UPDATE public.templates SET default_theme_id = 'coral' WHERE category = 'Sales and Marketing' AND slug LIKE '%sales%';
UPDATE public.templates SET default_theme_id = 'sunset' WHERE category = 'Sales and Marketing' AND slug LIKE '%competitor%';
UPDATE public.templates SET default_theme_id = 'candy' WHERE category = 'Sales and Marketing' AND slug LIKE '%brand%';
UPDATE public.templates SET default_theme_id = 'apricot' WHERE category = 'Sales and Marketing' AND slug LIKE '%marketing%';
UPDATE public.templates SET default_theme_id = 'citrus' WHERE category = 'Sales and Marketing' AND slug LIKE '%go-to-market%';
UPDATE public.templates SET default_theme_id = 'rose' WHERE category = 'Sales and Marketing' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Sales and Marketing' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'lavender' WHERE category = 'Sales and Marketing' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Sales and Marketing' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'arctic' WHERE category = 'Sales and Marketing' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Sales and Marketing' AND default_theme_id = 'classic' LIMIT 3);

-- Product & Technology: modern/tech themes
UPDATE public.templates SET default_theme_id = 'midnight' WHERE category = 'Product and Technology' AND slug LIKE '%product%';
UPDATE public.templates SET default_theme_id = 'neon' WHERE category = 'Product and Technology' AND slug LIKE '%tech%';
UPDATE public.templates SET default_theme_id = 'arctic' WHERE category = 'Product and Technology' AND slug LIKE '%api%';
UPDATE public.templates SET default_theme_id = 'slate_blue' WHERE category = 'Product and Technology' AND slug LIKE '%architecture%';
UPDATE public.templates SET default_theme_id = 'ocean' WHERE category = 'Product and Technology' AND slug LIKE '%security%';
UPDATE public.templates SET default_theme_id = 'ink' WHERE category = 'Product and Technology' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Product and Technology' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'forest' WHERE category = 'Product and Technology' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Product and Technology' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'moss' WHERE category = 'Product and Technology' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Product and Technology' AND default_theme_id = 'classic' LIMIT 3);

-- Projects & Operations: structured/calm themes
UPDATE public.templates SET default_theme_id = 'graphite' WHERE category = 'Projects and Operations' AND slug LIKE '%project%';
UPDATE public.templates SET default_theme_id = 'sand' WHERE category = 'Projects and Operations' AND slug LIKE '%status%';
UPDATE public.templates SET default_theme_id = 'moss' WHERE category = 'Projects and Operations' AND slug LIKE '%team%';
UPDATE public.templates SET default_theme_id = 'arctic' WHERE category = 'Projects and Operations' AND slug LIKE '%plan%';
UPDATE public.templates SET default_theme_id = 'apricot' WHERE category = 'Projects and Operations' AND slug LIKE '%review%';
UPDATE public.templates SET default_theme_id = 'lavender' WHERE category = 'Projects and Operations' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Projects and Operations' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'terracotta' WHERE category = 'Projects and Operations' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Projects and Operations' AND default_theme_id = 'classic' LIMIT 3);

-- AI & Data: futuristic themes
UPDATE public.templates SET default_theme_id = 'neon' WHERE category = 'AI and Data' AND slug LIKE '%ai%';
UPDATE public.templates SET default_theme_id = 'midnight' WHERE category = 'AI and Data' AND slug LIKE '%data%';
UPDATE public.templates SET default_theme_id = 'ink' WHERE category = 'AI and Data' AND slug LIKE '%machine%';
UPDATE public.templates SET default_theme_id = 'slate_blue' WHERE category = 'AI and Data' AND slug LIKE '%analytics%';
UPDATE public.templates SET default_theme_id = 'ocean' WHERE category = 'AI and Data' AND slug LIKE '%cloud%';
UPDATE public.templates SET default_theme_id = 'wine' WHERE category = 'AI and Data' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'AI and Data' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'forest' WHERE category = 'AI and Data' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'AI and Data' AND default_theme_id = 'classic' LIMIT 2);
UPDATE public.templates SET default_theme_id = 'candy' WHERE category = 'AI and Data' AND default_theme_id = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'AI and Data' AND default_theme_id = 'classic' LIMIT 3);

-- Catch-all: any templates still on 'classic' get distributed
UPDATE public.templates t
SET default_theme_id = (ARRAY['coral','lavender','neon','terracotta','arctic','wine','citrus','sunset','candy','moss','apricot','slate_blue'])[(r.rn % 12) + 1]
FROM (
  SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn
  FROM public.templates
  WHERE default_theme_id = 'classic'
) r
WHERE t.id = r.id;

-- Restore the themes that were already chosen before this change
UPDATE public.templates t
SET default_theme_id = k.default_theme_id
FROM _kept_template_themes k
WHERE t.id = k.id;
