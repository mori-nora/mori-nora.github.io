import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { categories } from './garden';

const field = z.string().trim().min(1);
const excerpts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/excerpts' }),
  schema: z.object({
    author: field.optional(), work: field.optional(), reference: field.optional(),
    language: field,
    translation: field.optional(), translationLanguage: field.optional(),
    annotation: field.optional(),
    collected: z.iso.date().nullable(), createdAt: z.iso.datetime({offset:true}).optional(),
    category: z.enum(categories),
    tags: z.array(field)
  })
});
const notes = defineCollection({
  loader: glob({ pattern: '*.md', base:'./src/content/notes' }),
  schema: z.object({
    section:z.enum(['marginalia','library','cabinet']), title:field, author:field.optional(),
    url:z.url({protocol:/^https?$/}).optional(), tags:z.array(field),
    collected:z.iso.date(), createdAt:z.iso.datetime({offset:true})
  })
});
export const collections = { excerpts, notes };
