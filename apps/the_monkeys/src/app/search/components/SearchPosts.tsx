'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import {
  PaginationNextButton,
  PaginationPrevButton,
} from '@/components/buttons/paginationButton';
import { SearchPostImage } from '@/components/search/SearchPostImage';
import { FeedBlogCardListSkeleton } from '@/components/skeletons/blogSkeleton';
import { SEARCH_POSTS_PER_PAGE } from '@/constants/posts';
import { BLOG_ROUTE } from '@/constants/routeConstants';
import { useSearchBlogsV2 } from '@/hooks/search/useSearchV2';
import { postLinkTitleSlug } from '@/lib/postUrl';
import { SearchBlogHit } from '@/services/search/searchTypes';
import { sanitizeHighlight } from '@/utils/searchHighlight';

const SearchHitCard = ({ hit }: { hit: SearchBlogHit }) => {
  const title = hit.title ?? '';
  const summary = hit.summary ?? '';
  const slug = postLinkTitleSlug(
    title,
    hit.blog_id,
    hit.slug,
    hit.canonical_slug
  );
  const safeTitle = sanitizeHighlight(hit.highlight?.title, title);
  const safeSummary = sanitizeHighlight(hit.highlight?.summary, summary);
  const author = hit.author_display_name || hit.author_username || '';
  const published = hit.published_time
    ? new Date(hit.published_time).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '';

  return (
    <article className='relative flex overflow-hidden rounded-lg border border-border-light dark:border-border-dark border-opacity-40 hover:border-opacity-100 transition'>
      <div className='min-w-0 flex-1 p-3 sm:p-4'>
        <Link
          prefetch={false}
          href={`${BLOG_ROUTE}/${slug}-${hit.blog_id}`}
          className='group block space-y-1.5 break-words after:absolute after:inset-0'
        >
          <h3
            className='text-lg sm:text-xl font-semibold leading-snug tracking-tight group-hover:underline line-clamp-2'
            dangerouslySetInnerHTML={{ __html: safeTitle }}
          />
          {summary && (
            <p
              className='text-[13px] sm:text-sm leading-5 font-normal opacity-75 line-clamp-3'
              dangerouslySetInnerHTML={{ __html: safeSummary }}
            />
          )}
        </Link>
        {(author || published) && (
          <div className='mt-2 flex items-center gap-2 text-xs'>
            {hit.author_username ? (
              <Link
                href={`/${hit.author_username}`}
                className='relative truncate hover:underline'
              >
                {author}
              </Link>
            ) : (
              <span className='truncate'>{author}</span>
            )}
            {author && published && <span aria-hidden>·</span>}
            {published && (
              <time
                className='shrink-0 opacity-70'
                dateTime={hit.published_time}
              >
                {published}
              </time>
            )}
          </div>
        )}
      </div>
      <SearchPostImage hit={hit} />
    </article>
  );
};

function SearchProgress() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 2500);
    return () => clearTimeout(timer);
  }, []);
  return slow ? (
    <p role='status' className='py-4 text-center text-sm opacity-80'>
      Post search is taking longer than usual. Still searching...
    </p>
  ) : null;
}

export const SearchPosts = ({ query }: { query: string }) => {
  const [cursors, setCursors] = useState<string[]>([]);
  const { hits, nextCursor, isLoading, isError, isFetching, refetch } =
    useSearchBlogsV2({
      query,
      submitted: true,
      cursor: cursors.at(-1),
      limit: SEARCH_POSTS_PER_PAGE,
    });

  return (
    <div className='flex flex-col gap-4'>
      {isFetching && <SearchProgress />}
      {isLoading ? (
        <FeedBlogCardListSkeleton count={SEARCH_POSTS_PER_PAGE} />
      ) : isError ? (
        <div role='alert' className='text-center text-sm'>
          Couldn&rsquo;t load posts.{' '}
          <button
            type='button'
            className='underline'
            onClick={() => void refetch()}
          >
            Try again
          </button>
        </div>
      ) : !hits.length ? (
        <p className='w-full text-center text-sm opacity-80'>
          No posts found for your search.
        </p>
      ) : (
        hits.map((hit) => <SearchHitCard hit={hit} key={hit.blog_id} />)
      )}
      <div className='flex justify-center gap-2 empty:hidden'>
        {cursors.length > 0 && (
          <PaginationPrevButton
            onClick={() => setCursors(cursors.slice(0, -1))}
            disable={isFetching}
          />
        )}
        {!isError && nextCursor && (
          <PaginationNextButton
            onClick={() => setCursors([...cursors, nextCursor])}
            disable={isFetching}
          />
        )}
      </div>
    </div>
  );
};
