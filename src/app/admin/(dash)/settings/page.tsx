import { connection } from 'next/server';
import { CheckCircle2, XCircle } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { MIN_PASSWORD, passwordSource, requireAdmin } from '@/lib/admin/auth';
import { Card, PageHeader, ago } from '../../_components/ui';
import { ActionButton } from '../../_components/client';
import { signOutEverywhere } from '../../actions';
import { PasswordForm } from './PasswordForm';

export const metadata = { title: 'Settings' };

function Check({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <li className="flex items-start gap-3 py-3">
      {ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-heart" />}
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted">{hint}</p>
      </div>
    </li>
  );
}

export default async function SettingsPage() {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  await connection();
  const [source, pwSetting, dbOk] = await Promise.all([
    passwordSource(),
    prisma.setting.findUnique({ where: { key: 'admin_password' }, select: { updatedAt: true } }),
    prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false),
  ]);
  const env = (k: string) => Boolean(process.env[k]);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'not set';

  return (
    <>
      <PageHeader title="Settings" description="Your admin password, sessions and how the site is set up." />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card
          title="Admin password"
          description={
            source === 'dashboard'
              ? `Set in the dashboard, last changed ${ago(pwSetting?.updatedAt)}.`
              : 'Currently the ADMIN_SECRET from the environment. Setting one here replaces it.'
          }
        >
          <PasswordForm min={MIN_PASSWORD} />
        </Card>

        <div className="space-y-6">
          <Card title="Sessions" description="Each sign-in lasts 12 hours, or 30 days with “Keep me signed in”. Changing the password signs out every other device.">
            <ActionButton
              variant="danger"
              action={signOutEverywhere}
              confirm="Sign out of the dashboard on every device, including this one?"
            >
              Sign out everywhere
            </ActionButton>
          </Card>

          <Card title="Site health">
            <ul className="divide-y divide-line">
              <Check ok={dbOk} label="Database" hint={dbOk ? 'Connected' : 'Can’t reach the database. Check DATABASE_URL.'} />
              <Check ok={env('TMDB_API_KEY')} label="TMDB key" hint={env('TMDB_API_KEY') ? 'Sync and import are available' : 'Add TMDB_API_KEY to enable sync and import'} />
              <Check ok={env('CRON_SECRET')} label="Daily sync key" hint={env('CRON_SECRET') ? 'The scheduled sync can run' : 'Add CRON_SECRET so the daily sync is protected and can run'} />
              <Check ok={appUrl !== 'not set'} label="Public address" hint={appUrl} />
              <Check ok label="Watch region" hint={(process.env.WATCH_REGION ?? 'US').toUpperCase()} />
            </ul>
            <p className="mt-3 text-xs text-muted">
              Environment values are changed in Vercel → Project → Settings → Environment Variables, then redeploy.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
