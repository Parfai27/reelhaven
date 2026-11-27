import type { Metadata } from 'next';
import { getSchedule } from '@/lib/queries';
import { EpisodeFeed } from '@/components/EpisodeFeed';

export const metadata: Metadata = { title: 'Schedule' };

export default async function SchedulePage() {
  const episodes = await getSchedule(14);
  return (
    <main className="px-4 pt-6 sm:px-8 lg:px-12">
      <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl" style={{ fontStretch: '85%' }}>
        Schedule
      </h1>
      <p className="mt-2 max-w-xl text-sm text-muted">
        Episodes airing in the next two weeks. Dates are the original air date in the show’s home country.
      </p>
      <EpisodeFeed episodes={episodes} empty="Nothing scheduled in the next two weeks" />
    </main>
  );
}
