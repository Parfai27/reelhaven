# Reelhaven

**What's on in film, TV and anime: trending titles, new episodes, air dates and trailers, plus a multi‑server player for films you have the rights to stream.**

### 🔗 Live site: **[reelhaven-bice.vercel.app](https://reelhaven-bice.vercel.app)**

[![Live site](https://img.shields.io/badge/live-reelhaven--bice.vercel.app-3B82F6?style=for-the-badge&logo=vercel&logoColor=white)](https://reelhaven-bice.vercel.app)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000?style=for-the-badge&logo=nextdotjs)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
[![MIT License](https://img.shields.io/badge/license-MIT-10B981?style=for-the-badge)](LICENSE)

Reelhaven is a streaming-catalogue website built with Next.js 16. It keeps an up‑to‑date catalogue of movies, series, anime and cartoons from TMDB, tracks new episodes and upcoming air dates, and plays open, public-domain or licensed films in a custom video player with multiple servers, quality and speed controls, and subtitles. No account is needed: My List, Continue watching and followed shows are saved in the viewer's browser.

> **Content policy.** Reelhaven only streams video its operator owns or is licensed to show: public-domain films, Creative Commons work, licensed files, and official uploads by rights holders. Everything else is listed for discovery only (details, trailer, episodes, My List) with no Play button. The admin refuses links to web pages and third-party embed players.

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [How it works](#how-it-works)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Keeping the catalogue current](#keeping-the-catalogue-current)
- [Streaming servers](#streaming-servers)
- [The player](#the-player)
- [Admin](#admin)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Credits and licences](#credits-and-licences)
- [Roadmap](#roadmap)

---

## Features

**Discover**
- Home page with a rotating banner of the most popular recent releases, plus rows for new episodes, trending series and movies, anime, cartoons, new in cinemas, coming soon and top genres.
- **Movies, Series, Anime and Cartoons** only. Talk shows, news, reality and soaps are filtered out automatically.
- Browse with filters for type, genre, decade, language, airing status (still airing or ended), anime, cartoons and 4K, with sorting by popularity, rating, release or A to Z. Filters live in the URL, so filtered pages can be shared.
- Instant search (<kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> or <kbd>/</kbd>) and a full search page.
- Title pages with backdrop, story, status, next-episode countdown, trailer, similar titles and **every season** of a series (older seasons load on demand).

**Follow what's airing**
- **New episodes**: everything aired in the last two weeks, grouped by day.
- **Schedule**: the next two weeks of episodes.
- **All shows A to Z** with jump-to-letter links.
- **Follow** a show to see its new episodes first on the home page.

**Watch**
- Custom player with play/pause, ±10s, volume, seek bar with buffering, picture-in-picture and fullscreen.
- Settings menu: **quality** (Auto, 4K, 1080p, 720p…), **speed** (0.25× to 2×), **subtitles** (built-in tracks or **add your own .srt/.vtt**) and **subtitle size**.
- **Multiple servers per title or episode** with status dots and automatic failover: if one server fails, playback continues on the next from the same moment.
- Official **YouTube** uploads are supported as a server type.
- Continue watching, resume position and next-episode autoplay.

**No account needed**
- My List, Continue watching, followed shows, theme and player settings are stored in the browser (`localStorage`) and sync across tabs.
- Share My List as a link.

**Everything else**
- Light, dark or "match my device" theme, chosen by the viewer, with no flash on load.
- Responsive from phones (bottom tab bar) to wide screens.
- Accessible: keyboard navigation, visible focus, labelled controls, reduced-motion support.
- SEO: per-title metadata, sitemap and robots.txt.
- Legal pages: About and licences, Terms, Privacy, Copyright and takedowns.

## Tech stack

| Area | Choice |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack, Server Components and Server Actions) |
| UI | React 19, TypeScript (strict), [Tailwind CSS v4](https://tailwindcss.com), lucide-react icons |
| Data | PostgreSQL + [Prisma 7](https://www.prisma.io) with the `pg` driver adapter |
| Video | [hls.js](https://github.com/video-dev/hls.js) for adaptive HLS, native MP4/WebM, YouTube IFrame API |
| Metadata | [TMDB API](https://developer.themoviedb.org) |
| UX libraries | nuqs (URL state), embla-carousel (rows), cmdk (search palette), sonner (toasts), zod (validation) |
| Fonts | Bricolage Grotesque (display) and Instrument Sans (text) via `next/font` |

## How it works

```
TMDB ──(npm run sync / daily cron)──► PostgreSQL ◄── Admin (/admin): streams, featured titles
                                         │
                       Server Components │ queries (src/lib/queries.ts)
                                         ▼
               Pages: home · browse · title · watch · latest · schedule · shows
                                         │
                     Client components   │ player, search, rows, My List
                                         ▼
                      Browser localStorage: My List, progress, follows, theme
```

- **Catalogue sync** (`src/lib/tmdb-sync.ts`) pulls trending titles, cinema releases, upcoming films, shows on the air, and popular anime and cartoons. It stores details, trailers, season lists and episodes of the current seasons. Shows already in the catalogue are re-checked each run.
- **Pages** render on the server straight from Postgres, so they're fast and indexable.
- **Streams** are rows in `MediaSource`: one per server per title (or per episode), with a priority order, quality, licence and type (`file` or `youtube`).

## Getting started

Requirements: **Node.js 20+** and **PostgreSQL 14+** (local, or a hosted one such as Neon or Supabase).

```powershell
git clone https://github.com/Parfai27/reelhaven.git
cd reelhaven
npm install
copy .env.example .env
```

Edit `.env`: set `DATABASE_URL`, a long random `ADMIN_SECRET` and `CRON_SECRET`, and optionally a free `TMDB_API_KEY`. Then:

```powershell
npm run db:migrate   # create the tables
npm run db:seed      # open films (Blender Studio, CC BY) with working streams
npm run sync         # current movies, series, anime and cartoons from TMDB (needs TMDB_API_KEY)
npm run dev          # http://localhost:3000
```

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `ADMIN_SECRET` | Yes | Signs admin sessions, and is the first admin password until you set one in the dashboard (12+ characters) |
| `TMDB_API_KEY` | For sync | TMDB v3 API key or v4 read token ([get one free](https://www.themoviedb.org/settings/api)) |
| `CRON_SECRET` | In production | Protects `/api/cron/sync`; Vercel sends it automatically to cron jobs |
| `WATCH_REGION` | No | Two-letter region used for TMDB lists (default `US`) |
| `NEXT_PUBLIC_APP_URL` | No | Public site URL for metadata and the sitemap |
| `NEXT_PUBLIC_DMCA_EMAIL` | No | Contact address shown on the takedown page |
| `TMDB_BASE_URL`, `TMDB_IMAGE_BASE` | No | Override TMDB endpoints |

Never commit `.env`. It is already in `.gitignore`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Apply schema changes in development |
| `npm run db:seed` | Load the open films and their servers |
| `npm run db:studio` | Browse the database |
| `npm run sync` | Bring movies, series, anime and episodes up to date from TMDB |
| `npm run enrich` | Fill in TMDB artwork for hand-added titles |

## Keeping the catalogue current

Run `npm run sync` once a day. On Vercel, [`vercel.json`](vercel.json) schedules `GET /api/cron/sync` every day at 05:00 UTC. A full sync takes about 30–45 seconds and:

- adds new trending, in-cinema, upcoming and on-air titles;
- refreshes ratings, artwork, status, season lists and next air dates;
- saves episodes of the latest and upcoming season of every show;
- removes shows that turn out to be talk, news, reality or soap TV.

Older seasons are fetched the first time someone opens them on a title page.

## Streaming servers

Each title or episode can have several servers, managed in **Admin → Streams**:

| Field | Meaning |
|---|---|
| Server name | Shown to viewers, e.g. "Main", "Backup", "Blender Studio" |
| Order | 0 plays first; the player falls back to the next on failure |
| Link | A direct `https://` `.m3u8`, `.mp4` or `.webm` file, **or** an official YouTube video link |
| Quality | Shown as a tag (4K, 1080p, 720p, 480p) |
| Subtitles | Optional `.vtt` URL |
| Licence | Public domain, CC BY 4.0, or your licence agreement |

Good places to host your own files: Cloudflare Stream or R2, Bunny Stream, Mux, or S3 + CloudFront. Enable CORS for `GET` and `HEAD` from your domain.

To produce adaptive HLS from a master file:

```powershell
ffmpeg -i input.mp4 `
  -filter_complex "[0:v]split=2[v1][v2]; [v1]scale=w=1920:h=1080[v1out]; [v2]scale=w=1280:h=720[v2out]" `
  -map "[v1out]" -c:v:0 libx264 -b:v:0 5000k -maxrate:v:0 5350k -bufsize:v:0 7500k `
  -map "[v2out]" -c:v:1 libx264 -b:v:1 2800k -maxrate:v:1 2996k -bufsize:v:1 4200k `
  -map a:0 -c:a:0 aac -b:a:0 192k -ac 2 -map a:0 -c:a:1 aac -b:a:1 128k -ac 2 `
  -f hls -hls_time 6 -hls_playlist_type vod -hls_flags independent_segments `
  -master_pl_name master.m3u8 -hls_segment_filename "stream_%v/data%03d.ts" `
  -var_stream_map "v:0,a:0 v:1,a:1" stream_%v/playlist.m3u8
```

Upload the folder and paste the `master.m3u8` link into Streams.

## The player

| Key | Action |
|---|---|
| <kbd>Space</kbd> / <kbd>K</kbd> | Play or pause |
| <kbd>←</kbd> <kbd>→</kbd> | Back or forward 5 seconds |
| <kbd>J</kbd> <kbd>L</kbd> | Back or forward 10 seconds |
| <kbd>↑</kbd> <kbd>↓</kbd> | Volume |
| <kbd>M</kbd> | Mute |
| <kbd>F</kbd> | Fullscreen |
| <kbd>C</kbd> | Subtitles on or off |
| <kbd>&lt;</kbd> <kbd>&gt;</kbd> | Slower or faster |

Volume, speed and subtitle size are remembered per browser. YouTube servers use YouTube's own controls, as YouTube requires.

## Admin

Open **`/admin`** and sign in. Until you set a password in the dashboard, the password is `ADMIN_SECRET` from the environment (12+ characters). Change it anytime in **Settings**.

| Section | What you can do |
|---|---|
| **Overview** | Totals for titles, anime, episodes and servers; alerts for failing servers, a stale sync or a weak password; recent titles and activity; quick actions |
| **Titles** | Search, filter (type, anime/cartoon, has servers, banner, trending, locked, missing poster), sort and page through everything; pin, trend or lock in one click; bulk actions on many titles |
| **Add title** | **Import from TMDB** in one click (poster, story, trailer, seasons and episodes), or enter a title by hand |
| **Title editor** | Edit every field with live image previews, pin to the banner, mark trending, **lock your edits** so the sync keeps them, refresh from TMDB, see which seasons are saved, delete |
| **Servers** (per title) | Add servers (direct `.m3u8`/`.mp4`/`.webm` or official YouTube), pick the episode for series, reorder, rename, change licence, remove, and **health-check** each one |
| **Servers** (all) | Every server on the site with working / failing / not checked filters and *Check all*. File servers are checked from your browser, exactly as viewers load them; YouTube links are checked on the server |
| **Home banner** | See and change what's pinned; the rest fills itself with popular recent titles |
| **Catalogue sync** | Run the TMDB sync now and see the history of every run (dashboard, daily schedule or command line) |
| **Activity** | A searchable log of everything done in the dashboard, including sign-ins and failed attempts |
| **Settings** | Change password (with a strength meter), sign out on every device, and check database, TMDB, cron and address settings |

Security: sessions are signed, `httpOnly`, `SameSite=Strict` cookies (12 hours, or 30 days with *Keep me signed in*). Passwords are stored as scrypt hashes. After 5 wrong passwords, sign-in pauses for a minute, then longer. Changing the password signs every other device out.
## Project structure

```
prisma/
  schema.prisma          Media, Episode, MediaSource
  migrations/            SQL migrations
  seed.ts                Open films and their servers
scripts/
  sync-tmdb.ts           npm run sync
  enrich-tmdb.ts         npm run enrich
src/
  app/                   Routes: /, browse, title/[slug], watch/[slug], latest,
                         schedule, shows, search, my-list, admin, legal pages, api/*
  components/            Player, server bar, hero, rows, cards, search, filters…
  hooks/useLibrary.ts    My List, progress and follows in localStorage
  lib/                   Prisma client, queries, TMDB sync, formatting, theme
vercel.json              Daily catalogue sync
```

## Deployment

The site runs on **Vercel** with a hosted **PostgreSQL** database (Neon works well on the free tier). Production: **https://reelhaven-bice.vercel.app**, redeployed automatically on every push to `main`.

1. Import the repository in Vercel, or run `vercel` from the project folder.
2. Add a Postgres database (Vercel Marketplace → Neon) so `DATABASE_URL` is set.
3. Add `ADMIN_SECRET`, `CRON_SECRET`, `TMDB_API_KEY` and `NEXT_PUBLIC_APP_URL` in Project → Settings → Environment Variables.
4. Deploy. The build runs `prisma migrate deploy` before `next build`.
5. Load content once: run `npm run db:seed` and `npm run sync` against the production `DATABASE_URL`, or call `/api/cron/sync` with `Authorization: Bearer <CRON_SECRET>`.

## Credits and licences

- Film and TV data and images: [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is not endorsed or certified by TMDB.
- Open movies: © Blender Foundation, [studio.blender.org](https://studio.blender.org), licensed CC BY.
- Backup copies of the open films: [Internet Archive](https://archive.org).
- Code licensed under the [MIT License](LICENSE). The licence covers the code only: film data, artwork and videos keep their own licences and terms.

## Roadmap

- Optional sign-in to sync My List across devices
- Ratings and reactions
- Interface in English, French and Kinyarwanda
- Installable app (PWA)
- Creator uploads with revenue sharing
