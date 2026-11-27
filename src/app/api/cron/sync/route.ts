import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { runSync } from '@/lib/tmdb-sync';

export const maxDuration = 300;

/**
 * Daily catalogue refresh. On Vercel, vercel.json schedules it and sends
 * `Authorization: Bearer $CRON_SECRET` automatically.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const result = await runSync(prisma, 'cron');
  revalidatePath('/', 'layout');
  return NextResponse.json(result);
}
