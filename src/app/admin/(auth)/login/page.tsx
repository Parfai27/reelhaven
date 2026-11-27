import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isAdmin, passwordSource } from '@/lib/admin/auth';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Admin sign in', robots: { index: false, follow: false } };

export default async function LoginPage() {
  if (await isAdmin()) redirect('/admin');
  const source = await passwordSource();

  return (
    <main className="grid min-h-screen place-items-center px-5 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2">
          <span className="relative grid h-9 w-9 place-items-center rounded-full bg-accent">
            <span className="h-3 w-3 rounded-full bg-bg" />
          </span>
          <span className="font-display text-2xl font-extrabold tracking-tight">
            reelhaven <span className="text-base font-semibold text-muted">admin</span>
          </span>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-xl shadow-black/5">
          <h1 className="font-display text-xl font-bold">Sign in</h1>
          {source === 'missing' ? (
            <p className="mt-3 text-sm text-muted">
              No admin password is set. Add <code className="rounded bg-surface-2 px-1">ADMIN_SECRET</code> (12+ characters) to
              the environment, then reload this page.
            </p>
          ) : (
            <LoginForm />
          )}
        </div>
        <p className="mt-6 text-center text-xs text-muted">After 5 wrong passwords, sign-in pauses for a minute.</p>
      </div>
    </main>
  );
}
