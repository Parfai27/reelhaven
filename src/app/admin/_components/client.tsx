'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';
import { toast } from 'sonner';
import {
  Activity,
  ExternalLink,
  Film,
  GalleryHorizontalEnd,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  ScanSearch,
  Server,
  Settings,
  Stethoscope,
  X,
} from 'lucide-react';
import { checkStreamAction, listForCheck, saveCheck, signOut, type FormState } from '../actions';
import { btn, inputCls } from './styles';

export { btn, inputCls };

const NAV = [
  { href: '/admin', label: 'Overview', Icon: LayoutDashboard, exact: true },
  { href: '/admin/titles', label: 'Titles', Icon: Film },
  { href: '/admin/servers', label: 'Servers', Icon: Server },
  { href: '/admin/youtube', label: 'YouTube finder', Icon: ScanSearch },
  { href: '/admin/banner', label: 'Home banner', Icon: GalleryHorizontalEnd },
  { href: '/admin/sync', label: 'Catalogue sync', Icon: RefreshCw },
  { href: '/admin/activity', label: 'Activity', Icon: Activity },
  { href: '/admin/settings', label: 'Settings', Icon: Settings },
];

export function AdminNav({ badges }: { badges: Partial<Record<string, number>> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {NAV.map(({ href, label, Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        const badge = badges[href];
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active ? 'bg-accent text-accent-ink shadow-sm' : 'text-ink-soft hover:bg-surface-2 hover:text-ink'
            }`}
          >
            <Icon className="h-[18px] w-[18px]" />
            {label}
            {badge ? (
              <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${active ? 'bg-white/25' : 'bg-heart text-white'}`}>
                {badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="mt-auto space-y-1 border-t border-line pt-4">
      <Link href="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-surface-2 hover:text-ink">
        <ExternalLink className="h-4 w-4" /> View site
      </Link>
      <form action={signOut}>
        <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-surface-2 hover:text-ink">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </form>
    </div>
  );

  return (
    <>
      {/* Phones: top bar with a drawer */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-bg/95 px-4 backdrop-blur lg:hidden">
        <span className="font-display text-lg font-extrabold">reelhaven <span className="text-muted">admin</span></span>
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface-2">
          <Menu className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col gap-6 bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-extrabold">Admin</span>
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface-2">
                <X className="h-5 w-5" />
              </button>
            </div>
            {links}
            {footer}
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-line bg-surface p-4 lg:flex">
        <Link href="/admin" className="flex items-center gap-2 px-2 pt-1">
          <span className="relative grid h-8 w-8 place-items-center rounded-full bg-accent">
            <span className="h-2.5 w-2.5 rounded-full bg-surface" />
          </span>
          <span className="font-display text-xl font-extrabold tracking-tight">
            reelhaven <span className="text-sm font-semibold text-muted">admin</span>
          </span>
        </Link>
        {links}
        {footer}
      </aside>
    </>
  );
}

/* ---------- forms ---------- */

export function SubmitButton({ children, variant = 'primary', className = '' }: { children: React.ReactNode; variant?: 'primary' | 'ghost' | 'danger'; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${btn(variant)} ${className}`}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return (
    <p
      role={state.ok ? 'status' : 'alert'}
      className={`rounded-xl px-3 py-2 text-sm ${state.ok ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-heart/10 text-heart'}`}
    >
      {state.message}
    </p>
  );
}

export function Field({
  label,
  hint,
  className = '',
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="font-medium text-ink">{label}</span>
      <span className="mt-1.5 block">{children}</span>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Toggle({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 hover:bg-surface-2">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-line transition peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" />
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}

/* ---------- action buttons ---------- */

/**
 * Runs a server action from a button, with a pending spinner, an optional confirm step
 * and a toast with the result.
 */
export function ActionButton({
  action,
  children,
  confirm,
  variant = 'ghost',
  className = '',
  success,
  title,
}: {
  action: () => Promise<unknown>;
  children: React.ReactNode;
  confirm?: string;
  variant?: 'primary' | 'ghost' | 'danger' | 'subtle';
  className?: string;
  success?: string | ((result: unknown) => string | undefined);
  title?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      title={title}
      disabled={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          try {
            const r = await action();
            const msg = typeof success === 'function' ? success(r) : success;
            const state = r as FormState;
            if (state && typeof state === 'object' && 'message' in state && state.message) {
              if (state.ok) toast.success(state.message);
              else toast.error(state.message);
            } else if (msg) toast.success(msg);
          } catch (e) {
            // redirect() from a server action is not an error.
            if ((e as { digest?: string }).digest?.startsWith('NEXT_REDIRECT')) throw e;
            toast.error((e as Error).message || 'Something went wrong.');
          }
        });
      }}
      className={`${btn(variant)} ${className}`}
    >
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

/* ---------- display ---------- */

export function StatusDot({ status }: { status: string | null }) {
  const cls = status === 'ok' ? 'bg-emerald-500' : status === 'error' ? 'bg-heart' : 'bg-muted/40';
  const label = status === 'ok' ? 'Working' : status === 'error' ? 'Failing' : 'Not checked';
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className={`h-2 w-2 rounded-full ${cls}`} aria-hidden />
      {label}
    </span>
  );
}

/* ---------- health checks ---------- */

type Health = { ok: boolean; error?: string };

/**
 * Checks a file server the way a viewer's browser loads it. Some CDNs refuse requests from
 * servers but serve browsers normally, so this is the accurate test for files.
 */
async function browserProbe(url: string): Promise<Health> {
  let path = '';
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    return { ok: false, error: 'Not a valid link' };
  }
  if (path.endsWith('.m3u8')) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 10000);
      const r = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(t);
      if (!r.ok) return { ok: false, error: `Server answered ${r.status}` };
      return (await r.text()).startsWith('#EXTM3U') ? { ok: true } : { ok: false, error: 'Not an HLS playlist' };
    } catch (e) {
      return { ok: false, error: (e as Error).name === 'AbortError' ? 'No answer within 10 seconds' : 'Blocked or unreachable from browsers (check CORS)' };
    }
  }
  // MP4/WebM: load just the metadata in a hidden video element.
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    const finish = (h: Health) => {
      clearTimeout(t);
      v.removeAttribute('src');
      v.load();
      resolve(h);
    };
    const t = setTimeout(() => finish({ ok: false, error: 'No answer within 15 seconds' }), 15000);
    v.onloadedmetadata = () => finish(v.duration > 0 ? { ok: true } : { ok: false, error: 'File has no video' });
    v.onerror = () => finish({ ok: false, error: 'The browser could not load this file' });
    v.src = url;
  });
}

async function runChecks(items: { id: number; provider: string; streamUrl: string }[]) {
  const results: { id: number; ok: boolean; error?: string }[] = [];
  // YouTube is checked on the server (oEmbed); files in the browser.
  const youtube = items.filter((i) => i.provider === 'youtube');
  const files = items.filter((i) => i.provider !== 'youtube');
  let i = 0;
  await Promise.all([
    ...Array.from({ length: Math.min(4, files.length) }, async () => {
      while (i < files.length) {
        const s = files[i++];
        results.push({ id: s.id, ...(await browserProbe(s.streamUrl)) });
      }
    }),
    ...youtube.map(async (s) => {
      const h = await checkStreamAction(s.id);
      results.push({ id: s.id, ok: Boolean(h?.ok), error: h?.error });
    }),
  ]);
  const fileResults = results.filter((r) => files.some((f) => f.id === r.id));
  if (fileResults.length) await saveCheck(fileResults);
  return { ok: results.filter((r) => r.ok).length, bad: results.filter((r) => !r.ok).length, results };
}

/** Health-checks every server (or one title's). */
export function CheckAllButton({ mediaId, variant = 'ghost', label = 'Check all' }: { mediaId?: number; variant?: 'primary' | 'ghost'; label?: string }) {
  return (
    <ActionButton
      variant={variant}
      action={async () => runChecks(await listForCheck(mediaId))}
      success={(r) => {
        const x = r as { ok: number; bad: number };
        return `${x.ok} working, ${x.bad} failing.`;
      }}
    >
      <Stethoscope className="h-4 w-4" /> {label}
    </ActionButton>
  );
}

/** Health-checks one server. */
export function CheckOneButton({ id, provider, url }: { id: number; provider: string; url: string }) {
  return (
    <ActionButton
      variant="subtle"
      className="h-8 px-2"
      title="Check now"
      action={async () => (await runChecks([{ id, provider, streamUrl: url }])).results[0]}
      success={(r) => {
        const h = r as Health | undefined;
        return h?.ok ? 'Working.' : `Failing: ${h?.error ?? 'no answer'}`;
      }}
    >
      <Stethoscope className="h-4 w-4" />
    </ActionButton>
  );
}