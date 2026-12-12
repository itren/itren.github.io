import { createHash } from 'node:crypto';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

function shortHash(input: string): string {
  return createHash('sha256').update(input).digest('hex').slice(0, 8);
}

const blog = defineCollection({
  loader: glob({
    pattern: '**/*.{md,mdx}',
    base: './src/content/blog',
    generateId({ entry, data }) {
      const normalized = entry.replace(/\\/g, '/');
      const lastSlash = normalized.lastIndexOf('/');
      const dir = lastSlash >= 0 ? normalized.slice(0, lastSlash) : '';
      const baseName = (lastSlash >= 0 ? normalized.slice(lastSlash + 1) : normalized).replace(/\.(md|mdx)$/i, '');

      const customSlug = typeof data.slug === 'string' ? data.slug.trim().replace(/^\/+|\/+$/g, '') : '';
      if (customSlug) {
        return customSlug.includes('/') || !dir ? customSlug : `${dir}/${customSlug}`;
      }

      const idPart = /^[a-zA-Z0-9._-]+$/.test(baseName) ? baseName.toLowerCase() : shortHash(normalized);
      return dir ? `${dir}/${idPart}` : idPart;
    },
  }),
  // Type-check frontmatter using a schema
  schema: z.object({
    title: z.string(),
    slug: z.string().optional(),
    description: z.string(),
    // Transform string to Date object
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    heroImage: z.string().optional(),
    tags: z.array(z.string()).default(['unsorted']),
    isDraft: z.boolean().default(false),
    category: z.string().default('unsorted'),
  }),
});

export const collections = { blog };
