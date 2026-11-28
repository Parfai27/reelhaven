'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { TitleVideo } from '@/lib/enrich';
import { Row } from './Row';
import { VideoModal, VideoThumb } from './VideoGallery';

export function TrailersRow({ items }: { items: { slug: string; title: string; video: TitleVideo }[] }) {
  const [playing, setPlaying] = useState<TitleVideo | null>(null);
  if (items.length === 0) return null;
  return (
    <>
      <Row title="New trailers" wide>
        {items.map((t) => (
          <div key={t.video.youtubeId}>
            <VideoThumb v={t.video} label={t.title} onPlay={() => setPlaying(t.video)} />
            <Link href={`/title/${t.slug}`} className="mt-0.5 block text-xs text-muted hover:text-accent">
              Details
            </Link>
          </div>
        ))}
      </Row>
      <VideoModal video={playing} onClose={() => setPlaying(null)} />
    </>
  );
}