import { requireAdmin } from '@/lib/admin/auth';
import { Card, PageHeader } from '../../../_components/ui';
import { TmdbImport } from './TmdbImport';
import { TitleForm } from '../TitleForm';

export const metadata = { title: 'Add title' };

export default async function NewTitlePage() {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  return (
    <>
      <PageHeader
        title="Add a title"
        description="Import any movie, series or anime from TMDB with its poster, story, trailer and episodes, or enter one by hand."
        back={{ href: '/admin/titles', label: 'Titles' }}
      />
      <div className="grid gap-6 2xl:grid-cols-2">
        <Card title="Import from TMDB" description="Fastest: search, then press Import. Everything is filled in for you.">
          <TmdbImport />
        </Card>
        <Card title="Enter by hand" description="For your own films or titles that aren’t on TMDB. Manual titles are locked, so the sync never changes them.">
          <TitleForm mode="create" />
        </Card>
      </div>
    </>
  );
}
