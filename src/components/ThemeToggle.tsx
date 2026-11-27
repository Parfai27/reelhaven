'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { applyTheme, THEME_KEY, type ThemeChoice } from '@/lib/theme';

const OPTIONS: { value: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'Match my device', Icon: Monitor },
];

function readChoice(): ThemeChoice {
  if (typeof window === 'undefined') return 'system';
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

const THEME_EVENT = 'rh-theme-change';

function subscribeChoice(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
}
const noopSubscribe = () => () => {};

export function ThemeToggle() {
  const choice = useSyncExternalStore(subscribeChoice, readChoice, () => 'system' as ThemeChoice);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const notify = () => window.dispatchEvent(new Event(THEME_EVENT));
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  // Follow the device setting live while "system" is selected.
  useEffect(() => {
    if (choice !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [choice]);

  // Keep other open tabs in step.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== THEME_KEY) return;
      const next = readChoice();
      notify();
      applyTheme(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const select = (value: ThemeChoice) => {
    localStorage.setItem(THEME_KEY, value);
    notify();
    applyTheme(value);
    setOpen(false);
  };

  const Current = mounted ? OPTIONS.find((o) => o.value === choice)!.Icon : Monitor;

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Change theme"
        className="grid h-9 w-9 place-items-center rounded-full text-ink-soft transition hover:bg-surface-2 hover:text-ink"
      >
        <Current className="h-[18px] w-[18px]" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-11 z-50 w-48 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-xl shadow-black/10"
        >
          {OPTIONS.map(({ value, label, Icon }) => (
            <button
              key={value}
              role="menuitemradio"
              aria-checked={choice === value}
              onClick={() => select(value)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${
                choice === value ? 'bg-surface-2 text-ink' : 'text-ink-soft hover:bg-surface-2'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              {choice === value && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
