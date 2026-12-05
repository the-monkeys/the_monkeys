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
import { parseEventTab } from '@/lib/eventsTab';
import {
  EVENTS_SEO,
  noIndexFollowRobots,
  noIndexRobots,
  pageMetadata,
} from '@/lib/seo';
import { eventsHubGraph } from '@/lib/seoSchema';
import { HydrationBoundary } from '@tanstack/react-query';

import EventsPageClient from './EventsPageClient';

type PageProps = { searchParams?: DirectorySearch };

export function generateMetadata({ searchParams }: PageProps): Metadata {
  const params = directoryParams(searchParams);
  const filters = directoryFilters('events', params);
  const tab = parseEventTab(params.get('tab'));
  const metadata = pageMetadata({
    ...EVENTS_SEO,
    path:
      tab === 'discover'
        ? directoryHref('events', filters, directoryPage(params) ?? 1)
        : '/events',
    rss: '/events/feed.xml',
  });
  if (tab === 'hosting' || tab === 'going') metadata.robots = noIndexRobots;
  else if (tab !== 'discover' || !ordinaryDirectory(params))
    metadata.robots = noIndexFollowRobots;
  return metadata;
}

export default async function EventsPage({ searchParams }: PageProps) {
  const params = directoryParams(searchParams);
  const discover = parseEventTab(params.get('tab')) === 'discover';
  const page = discover ? directoryPage(params) : 1;
  if (page === null) notFound();
  if (
    discover &&
    params.has('page') &&
    (page === 1 || params.get('page') !== String(page))
  ) {
    if (page === 1) params.delete('page');
    else params.set('page', String(page));
    redirect(`/events${params.size ? `?${params}` : ''}`);
  }
  const state = await directoryPageState(
    true,
    discover ? params : new URLSearchParams()
  );
  const data = state.queries.find(
    (query) => query.queryKey[0] === 'events' && query.queryKey[1] === 'list'
  )?.state.data as { events?: unknown[]; total?: number } | undefined;
  if (
    discover &&
    page > 1 &&
    data &&
    (data.total !== undefined
      ? (page - 1) * 12 >= data.total
      : !data.events?.length)
  )
    notFound();
  const graph = eventsHubGraph([]);
  graph['@graph'] = graph['@graph'].filter(
    (node) => node['@type'] !== 'FAQPage'
  );
  return (
    <>
      <JsonLd data={graph} />
      <h1 className='hidden text-2xl font-bold'>
        Research events and meetups on Monkeys. Host or RSVP to talks,
        workshops, and community sessions
      </h1>
      <HydrationBoundary state={state}>
        <EventsPageClient />
      </HydrationBoundary>
    </>
  );
}
