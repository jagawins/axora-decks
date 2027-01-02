import { z } from "npm:zod@3";

// z.object drops unknown keys, so only the fields listed here reach the database.
const template = z.object({
  slug: z.string().min(1).max(200),
  title: z.string().min(1).max(300),
  description: z.string().max(2000).nullish(),
  category: z.string().min(1).max(100),
  tags: z.array(z.string().max(100)).max(50).optional(),
  thumbnail_url: z.string().url().max(2000).nullish(),
  is_featured: z.boolean().optional(),
  version: z.number().int().positive().optional(),
  default_theme_id: z.string().max(50).optional(),
});

const templateBlock = z.object({
  template_slug: z.string().min(1).max(200),
  order_index: z.number().int().min(0),
  type: z.string().min(1).max(50),
  content: z.record(z.unknown()),
});

const seedData = z.object({
  templates: z.array(template).min(1).max(500),
  template_blocks: z.array(templateBlock).max(20000),
  force: z.boolean().optional(),
});

export const parseSeedData = (body: unknown) => seedData.safeParse(body);
