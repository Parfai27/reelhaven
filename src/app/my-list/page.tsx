import type { Metadata } from 'next';
import { MyListView } from '@/components/MyListView';

export const metadata: Metadata = { title: 'My List' };

type Props = { searchParams: Promise<{ ids?: string }> };

export default async function MyListPage({ searchParams }: Props) {
  const { ids } = await searchParams;
  const shared =
    ids && /^\d+(,\d+)*$/.test(ids) ? ids.split(',').map(Number).slice(0, 200) : null;
  return <MyListView sharedIds={shared} />;
}
