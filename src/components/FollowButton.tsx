'use client';

import { Bell, BellRing } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '@/hooks/useLibrary';

export function FollowButton({ id, title }: { id: number; title: string }) {
  const { isFollowing, toggleFollow } = useLibrary();
  const on = isFollowing(id);

  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        const now = toggleFollow(id);
        toast(now ? `Following ${title}. New episodes will show on your home page.` : `Stopped following ${title}`);
      }}
      className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface/80 px-5 text-sm font-semibold text-ink backdrop-blur transition hover:bg-surface-2"
    >
      {on ? <BellRing className="h-4 w-4 text-accent" /> : <Bell className="h-4 w-4" />}
      {on ? 'Following' : 'Follow'}
    </button>
  );
}
