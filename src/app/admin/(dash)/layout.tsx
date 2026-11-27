import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/prisma';
import { AdminNav } from '../_components/client';

export const metadata: Metadata = {
  title: { default: 'Admin', template: '%s | Reelhaven admin' },
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const failing = await prisma.mediaSource.count({ where: { lastStatus: 'error' } });

  return (
    <div className="min-h-screen bg-bg lg:flex">
      <AdminNav badges={{ '/admin/servers': failing }} />
      <main className="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:px-10">{children}</main>
    </div>
  );
}
