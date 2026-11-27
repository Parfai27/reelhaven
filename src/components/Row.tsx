'use client';

import { Children, useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  title: string;
  href?: string;
  children: ReactNode;
  /** Wider tiles, for landscape cards like Continue Watching. */
  wide?: boolean;
}

export function Row({ title, href, children, wide }: Props) {
  const [viewportRef, embla] = useEmblaCarousel({
    align: 'start',
    slidesToScroll: 'auto',
    containScroll: 'trimSnaps',
    dragFree: true,
  });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    if (!embla) return;
    setCanPrev(embla.canScrollPrev());
    setCanNext(embla.canScrollNext());
  }, [embla]);

  useEffect(() => {
    if (!embla) return;
    queueMicrotask(update);
    embla.on('select', update).on('reInit', update).on('scroll', update);
    return () => {
      embla.off('select', update).off('reInit', update).off('scroll', update);
    };
  }, [embla, update]);

  const items = Children.toArray(children);
  if (items.length === 0) return null;

  const basis = wide
    ? 'basis-[78%] sm:basis-[44%] md:basis-[32%] lg:basis-[24%]'
    : 'basis-[42%] sm:basis-[28%] md:basis-[21%] lg:basis-[15.5%]';

  return (
    <section aria-label={title} className="group/row relative">
      <div className="mb-3 flex items-end justify-between gap-4 px-4 sm:px-8 lg:px-12">
        <h2 className="font-display text-lg font-bold tracking-tight text-ink sm:text-xl">{title}</h2>
        {href && (
          <Link href={href} className="text-sm font-medium text-muted transition hover:text-accent">
            See all
          </Link>
        )}
      </div>

      <div ref={viewportRef} className="overflow-hidden px-4 sm:px-8 lg:px-12">
        <div className="-ml-3 flex touch-pan-y sm:-ml-4">
          {items.map((child, i) => (
            <div key={i} className={`min-w-0 shrink-0 grow-0 pl-3 sm:pl-4 ${basis}`}>
              {child}
            </div>
          ))}
        </div>
      </div>

      {canPrev && (
        <button
          type="button"
          aria-label={`Scroll ${title} back`}
          onClick={() => embla?.scrollPrev()}
          className="absolute left-1 top-[45%] hidden h-11 w-11 place-items-center rounded-full border border-line bg-surface/90 text-ink shadow-lg opacity-0 backdrop-blur transition group-hover/row:opacity-100 focus-visible:opacity-100 md:grid"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {canNext && (
        <button
          type="button"
          aria-label={`Scroll ${title} forward`}
          onClick={() => embla?.scrollNext()}
          className="absolute right-1 top-[45%] hidden h-11 w-11 place-items-center rounded-full border border-line bg-surface/90 text-ink shadow-lg opacity-0 backdrop-blur transition group-hover/row:opacity-100 focus-visible:opacity-100 md:grid"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </section>
  );
}
