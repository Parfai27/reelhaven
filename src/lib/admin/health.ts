import 'server-only';
import { prisma } from '@/lib/prisma';
import { youTubeId } from '@/lib/youtube';

export type Health = { ok: boolean; error?: string };

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: 'no-store', redirect: 'follow' });
  } finally {
    clearTimeout(t);
  }
}

/** Is this stream reachable and the right kind of file? */
export async function probe(provider: string, url: string): Promise<Health> {
  try {
    if (provider === 'youtube') {
      const id = youTubeId(url);
      if (!id) return { ok: false, error: 'Not a valid YouTube link' };
      const r = await fetchWithTimeout(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
      if (r.status === 401 || r.status === 403) return { ok: false, error: 'The owner has turned off embedding' };
      if (r.status === 404 || r.status === 400) return { ok: false, error: 'Video removed or private' };
      return r.ok ? { ok: true } : { ok: false, error: `YouTube answered ${r.status}` };
    }

    if (new URL(url).pathname.toLowerCase().endsWith('.m3u8')) {
      const r = await fetchWithTimeout(url);
      if (!r.ok) return { ok: false, error: `Server answered ${r.status}` };
      const text = (await r.text()).slice(0, 200);
      return text.startsWith('#EXTM3U') ? { ok: true } : { ok: false, error: 'Not an HLS playlist' };
    }

    // Video files: ask for the first byte only.
    const r = await fetchWithTimeout(url, { headers: { Range: 'bytes=0-0' } });
    if (!r.ok && r.status !== 206) return { ok: false, error: `Server answered ${r.status}` };
    const type = r.headers.get('content-type') ?? '';
    await r.body?.cancel();
    return /video|octet-stream|mp4|webm/i.test(type) || !type ? { ok: true } : { ok: false, error: `Unexpected type ${type}` };
  } catch (e) {
    return { ok: false, error: (e as Error).name === 'AbortError' ? 'No answer within 10 seconds' : (e as Error).message };
  }
}

export async function checkSource(id: number) {
  const s = await prisma.mediaSource.findUnique({ where: { id } });
  if (!s) return null;
  const h = await probe(s.provider, s.streamUrl);
  await prisma.mediaSource.update({
    where: { id },
    data: { lastStatus: h.ok ? 'ok' : 'error', lastError: h.error ?? null, lastCheckedAt: new Date() },
  });
  return h;
}

export async function checkMany(ids: number[]) {
  let ok = 0;
  let bad = 0;
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(6, ids.length) }, async () => {
      while (i < ids.length) {
        const h = await checkSource(ids[i++]);
        if (h?.ok) ok++;
        else bad++;
      }
    })
  );
  return { ok, bad };
}
