/** Class names shared by server and client admin components. */

export function btn(variant: 'primary' | 'ghost' | 'danger' | 'subtle' = 'primary') {
  const base =
    'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-60';
  return {
    primary: `${base} bg-accent text-accent-ink hover:brightness-110`,
    ghost: `${base} border border-line bg-surface text-ink hover:bg-surface-2`,
    danger: `${base} bg-heart/10 text-heart hover:bg-heart/20`,
    subtle: `${base} text-ink-soft hover:bg-surface-2 hover:text-ink`,
  }[variant];
}

export const inputCls =
  'h-10 w-full rounded-xl border border-line bg-bg px-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20';
