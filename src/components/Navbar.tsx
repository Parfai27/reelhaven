'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { CalendarClock, Clapperboard, Heart, Home, Tv } from 'lucide-react';
import { useLibrary } from '@/hooks/useLibrary';
import { SearchPalette } from './SearchPalette';
import { ThemeToggle } from './ThemeToggle';

const LINKS = [
  { href: '/', label: 'Home', match: (p: string) => p === '/' },
  { href: '/browse?type=MOVIE', label: 'Movies', match: (p: string, t: string | null) => p === '/browse' && t === 'MOVIE' },
  { href: '/browse?type=SERIES', label: 'Series', match: (p: string, t: string | null) => p === '/browse' && t === 'SERIES' },
  { href: '/browse?kind=anime', label: 'Anime', match: (p: string, t: string | null, k?: string | null) => p === '/browse' && k === 'anime' },
  { href: '/latest', label: 'New episodes', match: (p: string) => p === '/latest' },
  { href: '/schedule', label: 'Schedule', match: (p: string) => p === '/schedule' },
];

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2" aria-label="Reelhaven home">
      <span className="relative grid h-8 w-8 place-items-center rounded-full bg-accent text-accent-ink">
        <span className="absolute h-2.5 w-2.5 rounded-full bg-bg" />
        <span className="absolute left-[7px] top-[7px] h-1.5 w-1.5 rounded-full bg-bg/70" />
        <span className="absolute bottom-[7px] right-[7px] h-1.5 w-1.5 rounded-full bg-bg/70" />
      </span>
      <span className="font-display text-xl font-extrabold tracking-[-0.03em] text-ink" style={{ fontStretch: '85%' }}>
        reelhaven
      </span>
    </Link>
  );
}

function ListCount({ className = '' }: { className?: string }) {
  const { list } = useLibrary();
  if (list.length === 0) return null;
  return (
    <span className={`grid min-w-[18px] place-items-center rounded-full bg-heart px-1 text-[10px] font-bold leading-[18px] text-white ${className}`}>
      {list.length}
    </span>
  );
}

function DesktopLinks() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const type = sp.get('type');
  const kind = sp.get('kind');
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
      {LINKS.map((l) => {
        const active = l.match(pathname, kind ? 'ANIME' : type, kind);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? 'page' : undefined}
            className={`${l.href === '/' ? 'hidden xl:block ' : l.href === '/schedule' ? 'hidden lg:block ' : ''}whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition ${
              active ? 'bg-surface-2 text-ink' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // The admin dashboard has its own navigation.
  if (pathname.startsWith('/admin')) return null;

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-colors ${
          scrolled ? 'border-b border-line bg-bg/90 backdrop-blur-md' : 'scrim-top border-b border-transparent'
        }`}
      >
        <div className="flex h-16 items-center gap-4 px-4 lg:gap-6 sm:px-8 lg:px-12">
          <Logo />
          <Suspense fallback={null}>
            <DesktopLinks />
          </Suspense>

          <div className="ml-auto flex items-center gap-2">
            <SearchPalette />
            <Link
              href="/my-list"
              aria-label="My List"
              className="relative hidden h-9 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink md:flex"
            >
              <Heart className="h-4 w-4" />
              <span className="hidden xl:inline">My List</span>
              <ListCount />
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Phone tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {[
          { href: '/', label: 'Home', Icon: Home },
          { href: '/browse?type=MOVIE', label: 'Movies', Icon: Clapperboard },
          { href: '/browse?type=SERIES', label: 'Series', Icon: Tv },
          { href: '/latest', label: 'New', Icon: CalendarClock },
          { href: '/my-list', label: 'My List', Icon: Heart },
        ].map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-ink-soft">
            <Icon className="h-5 w-5" />
            {label}
            {href === '/my-list' && <ListCount className="absolute right-[calc(50%-20px)] top-1.5" />}
          </Link>
        ))}
      </nav>
    </>
  );
}
