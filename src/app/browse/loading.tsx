import { MediaCardSkeleton } from '@/components/MediaCard';

export default function Loading() {
  return (
    <main className="px-4 pt-6 sm:px-8 lg:px-12" aria-busy>
      <div className="skeleton h-12 w-64 rounded-lg" />
      <div className="mt-6 flex gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="skeleton h-9 w-24 rounded-full" />
        ))}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <MediaCardSkeleton key={i} />
        ))}
      </div>
    </main>
  );
}
