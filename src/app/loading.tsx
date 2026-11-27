import { MediaCardSkeleton } from '@/components/MediaCard';

export default function Loading() {
  return (
    <main aria-busy>
      <div className="skeleton -mt-16 h-[70svh]" />
      <div className="mt-10 flex gap-4 overflow-hidden px-4 sm:px-8 lg:px-12">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="w-[42%] shrink-0 sm:w-[28%] md:w-[21%] lg:w-[15.5%]">
            <MediaCardSkeleton />
          </div>
        ))}
      </div>
    </main>
  );
}
