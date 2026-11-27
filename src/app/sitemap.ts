import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
  const titles = await prisma.media.findMany({ select: { slug: true, updatedAt: true } }).catch(() => []);
  return [
    { url: base, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/browse`, changeFrequency: 'daily' },
    ...['about', 'terms', 'privacy', 'dmca'].map((p) => ({ url: `${base}/${p}` })),
    ...titles.map((t) => ({ url: `${base}/title/${t.slug}`, lastModified: t.updatedAt })),
  ];
}

export const revalidate = 3600;
