import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { browse, getByIds } from '@/lib/queries';

const Query = z.object({
  ids: z
    .string()
    .regex(/^\d+(,\d+)*$/)
    .transform((s) => s.split(',').map(Number).slice(0, 200))
    .optional(),
  q: z.string().trim().max(100).optional(),
  type: z.enum(['MOVIE', 'SERIES']).optional(),
  limit: z.coerce.number().int().min(1).max(96).default(48),
});

export async function GET(req: NextRequest) {
  const parsed = Query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid query', issues: parsed.error.issues }, { status: 400 });
  }
  const { ids, q, type, limit } = parsed.data;

  if (ids) return NextResponse.json({ items: await getByIds(ids) });

  const items = await browse({ q: q || undefined, type, sort: q ? 'az' : 'rating' });
  return NextResponse.json({ items: items.slice(0, limit) });
}
