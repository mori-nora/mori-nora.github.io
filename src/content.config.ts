import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { categories } from './garden';

const field = z.string().trim().min(1);
const links = z.array(z.object({
  label:field, href:z.union([z.url({protocol:/^https?$/}),z.string().regex(/^\/(?!\/)/)])
})).optional();
const excerpts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/excerpts' }),
  schema: z.object({
    title: field.optional(), links, speaker:field.optional(), context:z.object({speaker:field, text:field}).optional(),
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
    status:field.optional(), year:z.int().optional(), position:z.int().optional(),
    facts:z.record(field,field).optional(), links,
    collected:z.iso.date().nullable(), createdAt:z.iso.datetime({offset:true}).optional()
  })
});
export const collections = { excerpts, notes };
