import type { Metadata } from 'next';
import { getLatestEpisodes } from '@/lib/queries';
import { EpisodeFeed } from '@/components/EpisodeFeed';

export const metadata: Metadata = { title: 'New episodes' };

export default async function LatestPage() {
  const episodes = await getLatestEpisodes(14);
  return (
    <main className="px-4 pt-6 sm:px-8 lg:px-12">
      <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl" style={{ fontStretch: '85%' }}>
        New episodes
      </h1>
      <p className="mt-2 max-w-xl text-sm text-muted">Everything that aired in the last two weeks, newest first.</p>
      <EpisodeFeed episodes={episodes} empty="No new episodes in the last two weeks" />
    </main>
  );
}
