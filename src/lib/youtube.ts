/** Accepts youtube.com/watch?v=…, youtu.be/…, /embed/…, /shorts/… or /live/… and returns the 11-character id. */
export function youTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return /^[\w-]{11}$/.test(u.pathname.slice(1, 12)) ? u.pathname.slice(1, 12) : null;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[\w-]{11}/.test(v)) return v.slice(0, 11);
      return u.pathname.match(/\/(embed|shorts|live)\/([\w-]{11})/)?.[2] ?? null;
    }
  } catch {}
  return null;
}
