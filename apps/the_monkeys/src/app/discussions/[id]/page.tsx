import { cache } from 'react';

import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';

import { DiscussionThread } from '@/components/discussions/DiscussionThread';
import { JsonLd } from '@/components/seo/JsonLd';
import { loadDiscussion } from '@/lib/discussionPageData';
import {
  buildDiscussionJsonLd,
  buildDiscussionMetadata,
  discussionHeadline,
} from '@/lib/discussionSeo';
import { noIndexPage } from '@/lib/seo';

interface Props {
  params: { id: string };
  searchParams?: { reply_id?: string };
}

// Dedupe the no-store fetch between generateMetadata and the page per request.
const loadDiscussionForRequest = cache(loadDiscussion);

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const found = await loadDiscussionForRequest(
    params.id,
    cookies().toString(),
    searchParams?.reply_id
  );
  if (found.state === 'missing') {
    return noIndexPage('Discussion not found | Monkeys');
  }
  if (found.state === 'unavailable') {
    return noIndexPage('Discussion temporarily unavailable | Monkeys');
  }
  return buildDiscussionMetadata(
    found.publicDiscussion ?? found.discussion,
    found.indexable
  );
}

export default async function DiscussionPage({ params, searchParams }: Props) {
  const found = await loadDiscussionForRequest(
    params.id,
    cookies().toString(),
    searchParams?.reply_id
  );
  if (found.state === 'missing') notFound();

  if (found.state === 'unavailable') {
    return (
      <div className='mx-auto w-full min-w-0 max-w-2xl pb-24 lg:pb-0'>
        <p className='font-inter text-sm text-gray-500'>
          This discussion is temporarily unavailable.
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 className='sr-only'>{discussionHeadline(found.discussion.body)}</h1>
      {found.indexable && found.publicDiscussion ? (
        <JsonLd data={buildDiscussionJsonLd(found.publicDiscussion)} />
      ) : null}
      <DiscussionThread post={found.discussion} />
    </>
  );
}
