import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';

import { DiscussionListClient } from '@/components/discussions/DiscussionListClient';
import { JsonLd } from '@/components/seo/JsonLd';
import { loadSiteDiscussions } from '@/lib/discussionPageData';
import { buildDiscussionFeedJsonLd } from '@/lib/discussionSeo';
import { noIndexFollowRobots, pageMetadata } from '@/lib/seo';

const baseMetadata: Metadata = pageMetadata({
  title: 'Community Discussions and Conversations | Monkeys',
  description:
    'Explore public community discussions on Monkeys. Ask questions, share perspectives, and join conversations across technology, business, culture and more.',
  path: '/discussions',
});

type PageProps = { searchParams?: { before_id?: string | string[] } };

function cursorFrom(props: PageProps): string | undefined {
  const value = props.searchParams?.before_id;
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,255}$/.test(value)
    ? value
    : undefined;
}

export function generateMetadata(props: PageProps): Metadata {
  const cursor = cursorFrom(props);
  if (!cursor) return baseMetadata;
  const path = `/discussions?before_id=${encodeURIComponent(cursor)}`;
  return {
    ...pageMetadata({
      title: 'Older community discussions | Monkeys',
      description: 'Browse earlier public community discussions on Monkeys.',
      path,
    }),
    robots: noIndexFollowRobots,
  };
}

export default async function DiscussionsPage(props: PageProps) {
  const cursor = cursorFrom(props);
  const list = await loadSiteDiscussions(cursor, cookies().toString());

  return (
    <div className='mx-auto w-full min-w-0 max-w-3xl'>
      <JsonLd data={buildDiscussionFeedJsonLd()} />
      <header className='mb-4'>
        <h1 className='font-dm_sans text-2xl font-bold tracking-tight sm:text-3xl'>
          Discussions
        </h1>
      </header>
      {cursor ? (
        <Link
          href='/discussions'
          className='mb-4 inline-block font-inter text-sm text-brand-orange'
        >
          Latest discussions
        </Link>
      ) : null}
      {list ? (
        <DiscussionListClient
          initial={list.discussions ?? []}
          initialCursor={cursor}
          key={list.discussions?.[0]?.public_id ?? 'empty'}
        />
      ) : (
        <p className='font-inter text-sm text-gray-500'>
          Discussions are temporarily unavailable.
        </p>
      )}
    </div>
  );
}
