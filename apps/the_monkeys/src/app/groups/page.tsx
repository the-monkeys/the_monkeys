import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { JsonLd } from '@/components/seo/JsonLd';
import {
  DirectorySearch,
  directoryFilters,
  directoryHref,
  directoryPage,
  directoryPageState,
  directoryParams,
  ordinaryDirectory,
} from '@/lib/directoryPageData';
import { GROUPS_SEO, noIndexFollowRobots, pageMetadata } from '@/lib/seo';
import { groupsHubGraph } from '@/lib/seoSchema';
import { HydrationBoundary } from '@tanstack/react-query';

import GroupsPageClient from './GroupsPageClient';

type PageProps = { searchParams?: DirectorySearch };

export function generateMetadata({ searchParams }: PageProps): Metadata {
  const params = directoryParams(searchParams);
  const filters = directoryFilters('groups', params);
  const metadata = pageMetadata({
    ...GROUPS_SEO,
    path: directoryHref('groups', filters, directoryPage(params) ?? 1),
    rss: '/groups/feed.xml',
  });
  if (!ordinaryDirectory(params)) metadata.robots = noIndexFollowRobots;
  return metadata;
}

export default async function GroupsPage({ searchParams }: PageProps) {
  const params = directoryParams(searchParams);
  const page = directoryPage(params);
  if (page === null) notFound();
  if (
    params.has('page') &&
    (page === 1 || params.get('page') !== String(page))
  ) {
    if (page === 1) params.delete('page');
    else params.set('page', String(page));
    redirect(`/groups${params.size ? `?${params}` : ''}`);
  }
  const state = await directoryPageState(false, params);
  const data = state.queries.find(
    (query) => query.queryKey[0] === 'groups' && query.queryKey[1] === 'list'
  )?.state.data as { groups?: unknown[]; total?: number } | undefined;
  if (
    page > 1 &&
    data &&
    (data.total !== undefined
      ? (page - 1) * 30 >= data.total
      : !data.groups?.length)
  )
    notFound();
  const graph = groupsHubGraph([]);
  graph['@graph'] = graph['@graph'].filter(
    (node) => node['@type'] !== 'FAQPage'
  );
  return (
    <>
      <JsonLd data={graph} />
      <HydrationBoundary state={state}>
        <GroupsPageClient />
      </HydrationBoundary>
    </>
  );
}
