export function Prose({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-[68ch] px-5 pt-10">
      <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl" style={{ fontStretch: '85%' }}>
        {title}
      </h1>
      {updated && <p className="mt-3 text-sm text-muted">Last updated {updated}</p>}
      <div className="mt-8 space-y-5 text-base leading-[1.75] text-ink-soft [&_a]:text-accent [&_a]:underline [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
        {children}
      </div>
    </main>
  );
}
