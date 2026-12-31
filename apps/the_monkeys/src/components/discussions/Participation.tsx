'use client';

import Link from 'next/link';

import { DiscussionAvatar } from '@/components/discussions/DiscussionAvatar';
import { DiscussionBody } from '@/components/discussions/DiscussionBody';
import { DiscussionCard } from '@/components/discussions/DiscussionCard';
import { DiscussionFeedActions } from '@/components/discussions/DiscussionFeedActions';
import { discussionHandle } from '@/components/discussions/discussionChrome';
import { ContentGate } from '@/components/moderation/ContentGate';
import useAuth from '@/hooks/auth/useAuth';
import { accountIdentity, hasKnownViewer } from '@/lib/authQuerySession';
import { discussionPath } from '@/lib/discussionSeo';
import { discussionTimeLabel } from '@/lib/discussionTime';
import { queryKeys } from '@/lib/queryKeys';
import { listParticipation } from '@/services/discussions/discussionsApi';
import type { Discussion } from '@/services/discussions/discussionsTypes';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@the-monkeys/ui/atoms/button';

function ReplyThread({ post }: { post: Discussion }) {
  const reply = post.replies?.[0];
  const href = discussionPath(post.public_id, reply?.public_id);
  return (
    <ContentGate
      content={post}
      target={{ kind: 'discussion', id: post.public_id }}
      compact
      href={href}
    >
      {reply && (
        <article className='min-w-0'>
          {[post, reply].map((row, index) => {
            const handle = discussionHandle(row);
            return (
              <div
                key={row.public_id}
                className='relative flex min-w-0 items-start gap-3 pb-3 first:before:absolute first:before:bottom-0 first:before:left-4 first:before:top-9 first:before:border-l first:before:border-gray-500/40'
              >
                <DiscussionAvatar small username={handle} />
                <div className='min-w-0'>
                  <div className='flex flex-wrap items-center gap-x-2 text-sm'>
                    {handle ? (
                      <Link
                        prefetch={false}
                        href={`/${encodeURIComponent(handle)}`}
                        className='truncate font-semibold hover:underline'
                      >
                        @{handle}
                      </Link>
                    ) : (
                      'Deleted user'
                    )}
                    <span className='text-xs text-gray-500 dark:text-gray-400'>
                      {discussionTimeLabel(row.created_at)}
                    </span>
                  </div>
                  <DiscussionBody
                    body={row.body || ''}
                    className={`mt-1 whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere] ${index === 0 ? 'line-clamp-3 text-sm opacity-80' : ''}`}
                  />
                  {index === 1 && (
                    <Link
                      prefetch={false}
                      href={href}
                      className='mt-2 inline-flex min-h-9 items-center text-sm font-semibold text-brand-orange hover:underline'
                    >
                      View thread ↗
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </article>
      )}
    </ContentGate>
  );
}

export default function Participation({
  username,
  search,
  tab,
}: (
  | { username: string; search?: never }
  | { username?: never; search: string }
) & {
  tab: 'discussions' | 'replies';
}) {
  const auth = useAuth();
  const viewer = accountIdentity(auth.data);
  const ready = hasKnownViewer(auth);
  const client = useQueryClient();
  const scope = queryKeys.discussions.participation(viewer);
  const queryKey = [
    ...scope,
    tab,
    search === undefined ? 'profile' : 'search',
    search ?? username,
  ];
  // Likes and polls update in place. Refresh this viewer's copy on return.
  const onChange = () =>
    void client.invalidateQueries({ queryKey: scope, refetchType: 'none' });
  const feed = useInfiniteQuery({
    queryKey,
    enabled: ready,
    initialPageParam: '',
    queryFn: ({ pageParam, signal }) =>
      listParticipation(
        search === undefined ? { username } : { search },
        tab,
        pageParam,
        signal
      ),
    getNextPageParam: (page) => page.next_cursor || undefined,
    staleTime: 60_000,
    retry: false,
  });
  function updateLike(id: string, liked: boolean, count: number) {
    client.setQueriesData<NonNullable<typeof feed.data>>(
      { queryKey: [...scope, 'discussions'] },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            discussions: page.discussions?.map((post) =>
              post.public_id === id
                ? { ...post, liked, like_count: count }
                : post
            ),
          })),
        }
    );
    onChange();
  }
  const items =
    feed.data?.pages.flatMap((page) => page.discussions ?? []) ?? [];
  if (auth.isPending || (ready && feed.isPending))
    return <p role='status'>Loading {tab}…</p>;
  return (
    <div key={viewer ?? 'guest'}>
      <ul className='divide-y divide-border-light dark:divide-border-dark'>
        {items.map((post, i) => (
          <li
            key={
              post.replies?.[0]?.public_id ??
              (tab === 'discussions' ? post.public_id : `hidden-${i}`)
            }
            className='min-w-0 py-4 first:pt-0'
          >
            {tab === 'replies' ? (
              <ReplyThread post={post} />
            ) : (
              <DiscussionCard
                post={post}
                linked
                embedded
                participation={search === undefined ? 'profile' : 'search'}
                onVote={onChange}
                footer={
                  <DiscussionFeedActions
                    post={post}
                    onLikeChange={(liked, count) =>
                      updateLike(post.public_id, liked, count)
                    }
                  />
                }
              />
            )}
          </li>
        ))}
      </ul>
      {feed.isError || !ready ? (
        <div role='alert'>
          Could not load {tab}.{' '}
          <Button
            variant='outline'
            onClick={() =>
              !ready
                ? auth.refetch()
                : feed.isFetchNextPageError
                  ? feed.fetchNextPage()
                  : feed.refetch()
            }
          >
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className='py-10 text-center text-sm opacity-75'>
          {search ? `No matching ${tab}.` : `No public ${tab} yet.`}
        </p>
      ) : (
        feed.hasNextPage && (
          <Button
            variant='outline'
            disabled={feed.isFetching}
            onClick={() => feed.fetchNextPage()}
          >
            Load more {tab}
          </Button>
        )
      )}
    </div>
  );
}
