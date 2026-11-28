'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Navbar';

export function Footer() {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return null;

  return (
    <footer className="mt-24 border-t border-line">
      <div className="grid gap-10 px-4 py-12 sm:px-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] lg:px-12">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted">
            What’s new in movies, series, anime and cartoons, with new episodes and air dates in one place.
          </p>
        </div>

        <nav aria-label="Watch" className="text-sm">
          <p className="font-semibold text-ink">Watch</p>
          <ul className="mt-3 space-y-2 text-muted">
            <li><Link className="hover:text-ink" href="/browse?type=MOVIE">Movies</Link></li>
            <li><Link className="hover:text-ink" href="/browse?type=SERIES">Series</Link></li>
            <li><Link className="hover:text-ink" href="/browse?kind=anime">Anime</Link></li>
            <li><Link className="hover:text-ink" href="/browse?kind=cartoon">Cartoons</Link></li>
            <li><Link className="hover:text-ink" href="/latest">New episodes</Link></li>
            <li><Link className="hover:text-ink" href="/schedule">Schedule</Link></li>
            <li><Link className="hover:text-ink" href="/shows">All shows A to Z</Link></li>
            <li><Link className="hover:text-ink" href="/my-list">My List</Link></li>
          </ul>
        </nav>

        <nav aria-label="About" className="text-sm">
          <p className="font-semibold text-ink">Reelhaven</p>
          <ul className="mt-3 space-y-2 text-muted">
            <li><Link className="hover:text-ink" href="/about">About and licences</Link></li>
            <li><Link className="hover:text-ink" href="/terms">Terms</Link></li>
            <li><Link className="hover:text-ink" href="/privacy">Privacy</Link></li>
            <li><Link className="hover:text-ink" href="/dmca">Copyright and takedowns</Link></li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-line px-4 py-5 text-xs leading-relaxed text-muted sm:px-8 lg:px-12">
        Film data and images come from{' '}
        <a href="https://www.themoviedb.org" className="underline hover:text-ink" target="_blank" rel="noreferrer">
          TMDB
        </a>
        . This product uses the TMDB API but is not endorsed or certified by TMDB.
      </div>
    </footer>
  );
}
