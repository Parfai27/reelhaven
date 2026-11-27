# Reelhaven — Build Spec v2

Replaces "MediaVault v1.0" (`../Movie website.txt`). Only the changes are listed here; everything else follows v1.

## Name & identity
- **Reelhaven** — "a haven for reels". Wordmark in the navbar, footer and metadata.

## Stack (actual versions)
- Next.js 16 (App Router, Turbopack), React 19, TypeScript strict, Tailwind CSS v4
- PostgreSQL 17 + Prisma (driver adapter `@prisma/adapter-pg`)
- `hls.js` player, `lucide-react` icons, `zod` validation, `nuqs` URL state,
  `embla-carousel-react` rows, `cmdk` command search, `sonner` toasts, `motion`

## Theme — chosen by the viewer
- Three options: **Light / Dark / System** (default System), toggle in the navbar.
- Saved in `localStorage` (`rh-theme`); applied by an inline script before first paint (no flash).
- All colours are CSS variables, so both themes share every component.
  - Dark: background `#0B0E14`, surface `#151A24`, accent `#3B82F6`, 4K `#10B981`
  - Light: background `#F7F8FA`, surface `#FFFFFF`, accent `#2563EB`, 4K `#059669`

## Removed from v1
- Magnet links, `magnetUrl` column and the torrent-filename parser (`parse-torrent-title`).
- `/api/ingest` torrent-style ingestion → replaced by a protected admin flow.
- Quality chips on every card (one **4K** badge only when true).
- "Complete" nav link (now a filter + badge on series).

## Added
- **Home**: hero banner (featured title, Play / My List) + horizontal rows:
  Continue Watching, Trending, New on Reelhaven, Series, by genre.
- **/browse**: full grid with filters (type, genre, year, language, quality, complete, sort) kept in the URL.
- **/title/[slug]**: detail page — backdrop, synopsis, genres, season/episode picker, trailer, similar titles.
- **/watch/[slug]?s=&e=**: player-only page, resume from saved time, next-episode button, subtitles (WebVTT) when present.
- **⌘K / Ctrl+K search** palette with poster results, plus **/search** page.
- **My List** shared across navbar + pages (one store, syncs across tabs), toasts on save/share.
- **/admin** (protected by `ADMIN_SECRET`): add a title, attach an HLS stream, feature / trend a title.
- Loading skeletons, designed empty / error / 404 pages.
- SEO: `generateMetadata`, sitemap, robots, Open Graph images per title.
- Legal: `/about`, `/terms`, `/privacy`, `/dmca`; TMDB attribution in the footer.
- Content policy: public-domain, Creative Commons or licensed media only. Seed = Blender open movies (CC BY).

## Data model changes
- `Media`: + `tagline`, `runtime`, `trailerKey`, `isFeatured`; `tmdbId` optional (not every title is on TMDB).
- `MediaSource`: − `magnetUrl`, + `subtitlesUrl`, + `license`.
- `Episode`: + `overview`, `runtime`, `stillUrl`.

## Later (not in this build)
- Optional sign-in to sync My List across devices.
- Ratings / reactions, multi-language UI (EN / FR / RW), PWA install.
