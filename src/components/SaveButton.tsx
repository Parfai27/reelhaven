'use client';

import { Check, Heart, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '@/hooks/useLibrary';

interface Props {
  id: number;
  title: string;
  variant?: 'icon' | 'button';
}

export function SaveButton({ id, title, variant = 'icon' }: Props) {
  const { isSaved, toggleSaved } = useLibrary();
  const saved = isSaved(id);

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const added = toggleSaved(id);
    toast(added ? `Added ${title} to My List` : `Removed ${title} from My List`);
  };

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface/80 px-5 text-sm font-semibold text-ink backdrop-blur transition hover:bg-surface-2"
      >
        {saved ? <Check className="h-4 w-4 text-accent" /> : <Plus className="h-4 w-4" />}
        {saved ? 'In My List' : 'My List'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${title} from My List` : `Add ${title} to My List`}
      className="grid h-8 w-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/75"
    >
      <Heart className={`h-4 w-4 ${saved ? 'fill-heart text-heart' : ''}`} />
    </button>
  );
}
