import type { Metadata } from 'next';

import { LandingClock } from '@/components/landing/LandingClock';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  LANDING_EVENT_FILTERS,
  LANDING_POST_LIMIT,
  LANDING_THIS_WEEK_EVENT_FILTERS,
} from '@/lib/landingPage';
import { landingEntityGraph, landingMetadata } from '@/lib/landingPageSeo';
import { publicEvent } from '@/lib/publicEvent';
import { prefetchPublicPageMetadata } from '@/lib/publicPagePrefetch';
import { queryKeys } from '@/lib/queryKeys';
import {
  type HomepageBlogsResponse,
  homepageBlogQuery,
} from '@/services/blog/homepageApi';
import type { ListEventsResp, ListFilters } from '@/services/events/eventTypes';
import { listEvents } from '@/services/events/eventsApi';
import {
  landingDiscussionQuery,
  landingGroupQuery,
} from '@/services/landing/communityApi';
import { getQueryClient } from '@/utils/get-query-client';
import { HydrationBoundary, dehydrate } from '@tanstack/react-query';

import LandingPageClient from './LandingPageClient';

export const metadata: Metadata = landingMetadata;

// Give secondary sections a chance to render in HTML without making a ready
// lead wait on a slow sidebar. The browser can load missing sections normally.
const SUPPORTING_MS = 650;
// Preserve full SSR through the Gateway's 10s homepage deadline plus transit.
const FEED_MS = 11_000;

export default async function LandingPage() {
  const queryClient = getQueryClient();
  const limit = LANDING_POST_LIMIT;
  const prefetchEvents = (filters: ListFilters) =>
    queryClient.prefetchQuery({
      queryKey: queryKeys.events.list(filters),
      retry: false,
      queryFn: async ({ signal }) => {
        const response = await listEvents(filters, signal);
        return { ...response, events: response.events?.map(publicEvent) };
      },
    });
  const started = Date.now();
  const latest = queryClient.prefetchQuery(homepageBlogQuery({ limit }));
  // This client belongs to this request. Removing unfinished queries aborts
  // their transports and keeps pending promises out of the hydration payload.
  const stopPending = () =>
    queryClient.removeQueries({ fetchStatus: 'fetching' });
  const supporting = setTimeout(
    () => void latest.then(stopPending),
    SUPPORTING_MS
  );
  const deadline = setTimeout(stopPending, FEED_MS);
  try {
    await Promise.all([
      latest,
      queryClient.prefetchQuery(landingDiscussionQuery),
      queryClient.prefetchQuery(landingGroupQuery),
      queryClient.prefetchQuery(homepageBlogQuery({ limit, sort: 'trending' })),
      prefetchEvents(LANDING_EVENT_FILTERS),
      prefetchEvents(LANDING_THIS_WEEK_EVENT_FILTERS),
    ]);
  } finally {
    clearTimeout(supporting);
    clearTimeout(deadline);
  }
  const posts = [
    ...(queryClient.getQueryData<HomepageBlogsResponse>(
      homepageBlogQuery({ limit }).queryKey
    )?.blogs || []),
    ...(queryClient.getQueryData<HomepageBlogsResponse>(
      homepageBlogQuery({ limit, sort: 'trending' }).queryKey
    )?.blogs || []),
  ];
  const events =
    queryClient.getQueryData<ListEventsResp>(
      queryKeys.events.list(LANDING_EVENT_FILTERS)
    )?.events || [];
  await prefetchPublicPageMetadata(queryClient, {
    authorIds: [
      ...posts.map((post) => post.owner_account_id),
      ...events.map((event) => event.organizer_account_id || ''),
    ],
    activeUsers: true,
    // Even on a slow feed, allow a small window for already cached cards.
    timeoutMs: Math.max(75, SUPPORTING_MS - (Date.now() - started)),
  });
  return (
    <>
      <JsonLd data={landingEntityGraph} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <LandingClock at={Date.now()}>
          <LandingPageClient />
        </LandingClock>
      </HydrationBoundary>
    </>
  );
}
