-- Add theme column to templates table
ALTER TABLE public.templates ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT 'classic';

-- Distribute themes across existing templates for visual variety
-- Strategy & Leadership: professional/authoritative themes
UPDATE public.templates SET theme = 'slate_blue' WHERE category = 'Strategy and Leadership' AND slug LIKE '%executive%';
UPDATE public.templates SET theme = 'midnight' WHERE category = 'Strategy and Leadership' AND slug LIKE '%strategic%';
UPDATE public.templates SET theme = 'ink' WHERE category = 'Strategy and Leadership' AND slug LIKE '%annual%';
UPDATE public.templates SET theme = 'graphite' WHERE category = 'Strategy and Leadership' AND slug LIKE '%board%';
UPDATE public.templates SET theme = 'ocean' WHERE category = 'Strategy and Leadership' AND slug LIKE '%growth%';
UPDATE public.templates SET theme = 'wine' WHERE category = 'Strategy and Leadership' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Strategy and Leadership' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'terracotta' WHERE category = 'Strategy and Leadership' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Strategy and Leadership' AND theme = 'classic' LIMIT 2);

-- Startup & Fundraising: bold/energetic themes
UPDATE public.templates SET theme = 'coral' WHERE category = 'Startup and Fundraising' AND slug LIKE '%pitch%';
UPDATE public.templates SET theme = 'sunset' WHERE category = 'Startup and Fundraising' AND slug LIKE '%investor%';
UPDATE public.templates SET theme = 'neon' WHERE category = 'Startup and Fundraising' AND slug LIKE '%launch%';
UPDATE public.templates SET theme = 'candy' WHERE category = 'Startup and Fundraising' AND slug LIKE '%demo%';
UPDATE public.templates SET theme = 'citrus' WHERE category = 'Startup and Fundraising' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Startup and Fundraising' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'apricot' WHERE category = 'Startup and Fundraising' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Startup and Fundraising' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'lavender' WHERE category = 'Startup and Fundraising' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Startup and Fundraising' AND theme = 'classic' LIMIT 3);

-- Sales & Marketing: attention-grabbing themes
UPDATE public.templates SET theme = 'coral' WHERE category = 'Sales and Marketing' AND slug LIKE '%sales%';
UPDATE public.templates SET theme = 'sunset' WHERE category = 'Sales and Marketing' AND slug LIKE '%competitor%';
UPDATE public.templates SET theme = 'candy' WHERE category = 'Sales and Marketing' AND slug LIKE '%brand%';
UPDATE public.templates SET theme = 'apricot' WHERE category = 'Sales and Marketing' AND slug LIKE '%marketing%';
UPDATE public.templates SET theme = 'citrus' WHERE category = 'Sales and Marketing' AND slug LIKE '%go-to-market%';
UPDATE public.templates SET theme = 'rose' WHERE category = 'Sales and Marketing' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Sales and Marketing' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'lavender' WHERE category = 'Sales and Marketing' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Sales and Marketing' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'arctic' WHERE category = 'Sales and Marketing' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Sales and Marketing' AND theme = 'classic' LIMIT 3);

-- Product & Technology: modern/tech themes
UPDATE public.templates SET theme = 'midnight' WHERE category = 'Product and Technology' AND slug LIKE '%product%';
UPDATE public.templates SET theme = 'neon' WHERE category = 'Product and Technology' AND slug LIKE '%tech%';
UPDATE public.templates SET theme = 'arctic' WHERE category = 'Product and Technology' AND slug LIKE '%api%';
UPDATE public.templates SET theme = 'slate_blue' WHERE category = 'Product and Technology' AND slug LIKE '%architecture%';
UPDATE public.templates SET theme = 'ocean' WHERE category = 'Product and Technology' AND slug LIKE '%security%';
UPDATE public.templates SET theme = 'ink' WHERE category = 'Product and Technology' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Product and Technology' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'forest' WHERE category = 'Product and Technology' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Product and Technology' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'moss' WHERE category = 'Product and Technology' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Product and Technology' AND theme = 'classic' LIMIT 3);

-- Projects & Operations: structured/calm themes
UPDATE public.templates SET theme = 'graphite' WHERE category = 'Projects and Operations' AND slug LIKE '%project%';
UPDATE public.templates SET theme = 'sand' WHERE category = 'Projects and Operations' AND slug LIKE '%status%';
UPDATE public.templates SET theme = 'moss' WHERE category = 'Projects and Operations' AND slug LIKE '%team%';
UPDATE public.templates SET theme = 'arctic' WHERE category = 'Projects and Operations' AND slug LIKE '%plan%';
UPDATE public.templates SET theme = 'apricot' WHERE category = 'Projects and Operations' AND slug LIKE '%review%';
UPDATE public.templates SET theme = 'lavender' WHERE category = 'Projects and Operations' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Projects and Operations' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'terracotta' WHERE category = 'Projects and Operations' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'Projects and Operations' AND theme = 'classic' LIMIT 3);

-- AI & Data: futuristic themes
UPDATE public.templates SET theme = 'neon' WHERE category = 'AI and Data' AND slug LIKE '%ai%';
UPDATE public.templates SET theme = 'midnight' WHERE category = 'AI and Data' AND slug LIKE '%data%';
UPDATE public.templates SET theme = 'ink' WHERE category = 'AI and Data' AND slug LIKE '%machine%';
UPDATE public.templates SET theme = 'slate_blue' WHERE category = 'AI and Data' AND slug LIKE '%analytics%';
UPDATE public.templates SET theme = 'ocean' WHERE category = 'AI and Data' AND slug LIKE '%cloud%';
UPDATE public.templates SET theme = 'wine' WHERE category = 'AI and Data' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'AI and Data' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'forest' WHERE category = 'AI and Data' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'AI and Data' AND theme = 'classic' LIMIT 2);
UPDATE public.templates SET theme = 'candy' WHERE category = 'AI and Data' AND theme = 'classic' AND id IN (SELECT id FROM public.templates WHERE category = 'AI and Data' AND theme = 'classic' LIMIT 3);

-- Catch-all: any templates still on 'classic' get distributed
UPDATE public.templates SET theme = (
  CASE (ROW_NUMBER() OVER (ORDER BY id)) % 12
    WHEN 0 THEN 'coral'
    WHEN 1 THEN 'lavender'
    WHEN 2 THEN 'neon'
    WHEN 3 THEN 'terracotta'
    WHEN 4 THEN 'arctic'
    WHEN 5 THEN 'wine'
    WHEN 6 THEN 'citrus'
    WHEN 7 THEN 'sunset'
    WHEN 8 THEN 'candy'
    WHEN 9 THEN 'moss'
    WHEN 10 THEN 'apricot'
    WHEN 11 THEN 'slate_blue'
  END
) WHERE theme = 'classic';
