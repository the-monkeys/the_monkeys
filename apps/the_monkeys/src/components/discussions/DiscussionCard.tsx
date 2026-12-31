'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';

import { BlogAudienceBadge } from '@/components/blog/BlogAudienceBadge';
import { DiscussionAvatar } from '@/components/discussions/DiscussionAvatar';
import { DiscussionBody } from '@/components/discussions/DiscussionBody';
import { DiscussionCardMenu } from '@/components/discussions/DiscussionCardMenu';
import { DiscussionGroupLine } from '@/components/discussions/DiscussionGroupLine';
import { DiscussionLinkPreview } from '@/components/discussions/DiscussionLinkPreview';
import { DiscussionPoll } from '@/components/discussions/DiscussionPoll';
import {
  DiscussionIdentity,
  DiscussionStats,
  discussionHandle,
} from '@/components/discussions/discussionChrome';
import { ContentGate } from '@/components/moderation/ContentGate';
import { useLandingContentAccess } from '@/components/moderation/LandingContentAccess';
import useAuth from '@/hooks/auth/useAuth';
import { firstInternalLink } from '@/lib/discussionLinks';
import { discussionHeadline, discussionPath } from '@/lib/discussionSeo';
import { discussionTimeLabel } from '@/lib/discussionTime';
import { cn } from '@/lib/utils';
import { getDiscussion } from '@/services/discussions/discussionsApi';
import type { Discussion } from '@/services/discussions/discussionsTypes';
import { isSensitive } from '@/services/moderation/moderationTypes';
import { RiBarChartFill } from '@remixicon/react';
import { useQuery } from '@tanstack/react-query';

const bodyClass =
  'mt-1 block whitespace-pre-wrap break-words font-inter text-[15px] leading-relaxed';

function PollLabel() {
  return (
    <span className='mt-1 flex items-center gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-300'>
      <RiBarChartFill aria-hidden size={16} className='text-brand-orange' />{' '}
      Poll
    </span>
  );
}

function DiscussionCardContent({
  post,
  linked,
  footer,
  embedded = false,
  participation,
  onVote,
  compact = false,
  canVote = !post.group_slug,
}: {
  post: Discussion;
  linked: boolean;
  canVote?: boolean;
  footer?: ReactNode;
  /** Sit inside a parent feed row instead of drawing its own divider. */
  embedded?: boolean;
  participation?: 'profile' | 'search';
  onVote?: () => void;
  /** Short landing preview; full feeds and threads keep their existing layout. */
  compact?: boolean;
}) {
  const profile = participation === 'profile';
  const preview = compact ? undefined : firstInternalLink(post.body);
  const poll =
    post.status === 'visible' && post.poll?.length ? post.poll : null;
  const textClass = cn(
    bodyClass,
    !linked && 'mt-3 text-base leading-7',
    embedded && 'text-base',
    (poll || compact) &&
      'font-dm_sans text-lg font-bold leading-snug tracking-tight [overflow-wrap:anywhere]',
    compact && 'line-clamp-2 text-base sm:text-lg'
  );
  return (
    <article
      className={cn(
        'relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3',
        embedded
          ? 'py-0'
          : 'rounded-2xl border border-border-light bg-white p-4 dark:border-border-dark/60 dark:bg-[#18191c] sm:p-5'
      )}
    >
      {linked ? (
        <Link
          aria-label={discussionHeadline(post.body)}
          className='absolute inset-0 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-orange'
          href={discussionPath(post.public_id)}
        />
      ) : null}
      {profile ? (
        <div className='col-span-2 flex items-center gap-2 pr-9 text-xs text-gray-500 dark:text-gray-400'>
          {poll && <PollLabel />}
          {discussionTimeLabel(post.created_at)}
        </div>
      ) : (
        <>
          <DiscussionAvatar small={compact} username={discussionHandle(post)} />
          <div className={cn('min-w-0 pr-9', !compact && 'self-center')}>
            <DiscussionIdentity
              author={post}
              createdAt={post.created_at}
              compact={compact}
            />
          </div>
        </>
      )}
      <div
        className={cn(
          'col-span-2 min-w-0',
          compact ? 'min-[375px]:col-span-1 min-[375px]:col-start-2' : 'mt-2'
        )}
      >
        {embedded && !participation ? (
          post.audience === 'group_only' ? (
            <div className='mt-1'>
              <BlogAudienceBadge />
            </div>
          ) : null
        ) : (
          <DiscussionGroupLine post={post} slugOnly={!!participation} />
        )}
        {poll && !compact && !profile && <PollLabel />}
        {compact ? (
          <p className={textClass}>{post.body.replace(/\s+/g, ' ').trim()}</p>
        ) : (
          <DiscussionBody body={post.body} className={textClass} />
        )}
        {poll && compact && <PollLabel />}
        {poll &&
          !compact &&
          (linked && post.group_slug ? (
            <p className='mt-1 text-xs font-medium text-brand-orange'>
              View poll
            </p>
          ) : (
            <DiscussionPoll
              key={post.public_id}
              id={post.public_id}
              options={poll}
              onVote={onVote}
              multiple={post.poll_multiple}
              voters={post.poll_voters}
              canVote={canVote}
            />
          ))}
        {preview && !compact ? (
          <DiscussionLinkPreview href={preview.href} target={preview.target} />
        ) : null}
        {!footer ? (
          <DiscussionStats
            action={
              compact && linked
                ? { href: discussionPath(post.public_id), poll: !!poll }
                : undefined
            }
            likes={post.like_count ?? 0}
            replies={post.reply_count ?? 0}
          />
        ) : null}
      </div>
      {footer ? <div className='relative z-10 col-span-2'>{footer}</div> : null}
    </article>
  );
}

function DiscussionCardLayout(
  props: Parameters<typeof DiscussionCardContent>[0] & { showMenu?: boolean }
) {
  const { post, embedded, compact, showMenu = true } = props;
  return (
    <div className='relative min-w-0'>
      {showMenu ? (
        <div
          className={cn(
            'absolute right-4 top-3 z-20 sm:right-5 sm:top-4',
            embedded && '-right-3 -top-3 sm:-right-3 sm:-top-3'
          )}
        >
          <DiscussionCardMenu post={post} />
        </div>
      ) : null}
      <ContentGate
        content={post}
        target={{ kind: 'discussion', id: post.public_id }}
        compact={compact || props.linked}
        layout={compact ? 'discussion' : undefined}
        href={discussionPath(post.public_id)}
      >
        <DiscussionCardContent {...props} />
      </ContentGate>
    </div>
  );
}

type DiscussionCardProps = Parameters<typeof DiscussionCardLayout>[0];

/** Local/paginated feeds keep their row order; only this authorised row reloads. */
function SensitiveDiscussionCard(props: DiscussionCardProps) {
  const { data: session } = useAuth();
  const viewer = session?.account_id || session?.username || null;
  const source = useQuery({
    queryKey: [
      'discussions',
      'revealed-card',
      props.post.public_id,
      { viewer },
    ],
    queryFn: () => getDiscussion(props.post.public_id),
    enabled: !!viewer,
    staleTime: 0,
    retry: false,
  });
  const incomingRevision = props.post.content_rating?.revision ?? 0;
  const sourceRevision = source.data?.content_rating?.revision ?? 0;
  // A cached or failed read cannot weaken a newer incoming restriction.
  const authoritative =
    !!viewer &&
    !props.post.content_unavailable &&
    source.isSuccess &&
    source.isFetchedAfterMount &&
    source.data.public_id === props.post.public_id &&
    (source.data.content_unavailable ||
      (sourceRevision >= incomingRevision &&
        (sourceRevision > incomingRevision || isSensitive(source.data))));
  const post = authoritative ? source.data : props.post;
  return <DiscussionCardLayout {...props} post={post} />;
}

export function DiscussionCard(props: DiscussionCardProps) {
  const managed = useLandingContentAccess(props.post, {
    kind: 'discussion',
    id: props.post.public_id,
  });
  return isSensitive(props.post) && !managed ? (
    <SensitiveDiscussionCard {...props} />
  ) : (
    <DiscussionCardLayout {...props} />
  );
}
