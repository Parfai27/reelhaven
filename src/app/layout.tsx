import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Instrument_Sans } from 'next/font/google';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { Toaster } from 'sonner';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { themeScript } from '@/lib/theme';
import './globals.css';

const display = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  axes: ['opsz', 'wdth'],
  display: 'swap',
});

const body = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: 'Reelhaven: movies, series and anime', template: '%s | Reelhaven' },
  description:
    'Trending movies, series, anime and cartoons, new episodes and air dates. No account needed: save titles to My List and pick up where you left off.',
  applicationName: 'Reelhaven',
  openGraph: { siteName: 'Reelhaven', type: 'website' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f6f9' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0e14' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-bg pb-16 text-ink md:pb-0">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink"
        >
          Skip to content
        </a>
        <NuqsAdapter>
          <Navbar />
          <div id="main">{children}</div>
          <Footer />
        </NuqsAdapter>
        <Toaster
          position="bottom-center"
          toastOptions={{
            classNames: {
              toast: '!bg-surface !text-ink !border-line !rounded-xl !shadow-xl',
            },
          }}
        />
      </body>
    </html>
  );
}
