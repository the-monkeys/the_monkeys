import Link from 'next/link';

import { DiscussionAuthorLink } from '@/components/discussions/DiscussionAuthorLink';
import Icon from '@/components/icon';
import { discussionAuthorName } from '@/lib/discussionSeo';
import {
  type DiscussionInstant,
  discussionIsoTime,
  discussionTimeLabel,
} from '@/lib/discussionTime';
import { formatCount } from '@/lib/utils';
import type { DiscussionAuthor } from '@/services/discussions/discussionsTypes';

export const discussionRowClass =
  'border-b border-border-light/60 dark:border-border-dark/40';

export const discussionActionClass =
  'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 font-inter text-sm font-medium text-gray-600 transition-colors hover:bg-brand-orange/5 hover:text-brand-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange disabled:opacity-50 dark:text-gray-400';

export function discussionCountLabel(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export function discussionHandle(author: DiscussionAuthor) {
  return author.author_gone ? '' : (author.author_username ?? '').trim();
}

export function DiscussionIdentity({
  author,
  createdAt,
  compact = false,
}: {
  author: DiscussionAuthor;
  createdAt?: DiscussionInstant;
  compact?: boolean;
}) {
  const handle = discussionHandle(author);
  const timeLabel = discussionTimeLabel(createdAt);

  return (
    <div
      className={`flex min-w-0 items-center gap-x-1.5 gap-y-0.5 font-inter ${compact ? 'h-6 flex-nowrap overflow-hidden' : 'flex-wrap'}`}
    >
      {handle ? (
        <DiscussionAuthorLink handle={handle} compact={compact} />
      ) : (
        <span className='text-sm font-medium text-gray-500'>
          {discussionAuthorName(undefined, true)}
        </span>
      )}
      {timeLabel ? (
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 text-xs text-gray-500 ${compact ? 'max-[374px]:sr-only' : ''}`}
        >
          <span aria-hidden>·</span>
          <time dateTime={discussionIsoTime(createdAt)}>{timeLabel}</time>
        </span>
      ) : null}
    </div>
  );
}

export function DiscussionStats({
  likes,
  replies,
  action,
}: {
  action?: { href: string; poll: boolean };
  likes: number;
  replies: number;
}) {
  const likeLabel = discussionCountLabel(likes, 'like', 'likes');
  const replyLabel = discussionCountLabel(replies, 'reply', 'replies');
  return (
    <div className='mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-inter text-sm text-gray-600 dark:text-gray-300 sm:gap-x-5'>
      <span aria-label={likeLabel} className='inline-flex items-center gap-1'>
        <Icon name='RiHeart3' size={18} />
        <span aria-hidden className='tabular-nums'>
          {formatCount(likes)}
        </span>
      </span>
      <span aria-label={replyLabel} className='inline-flex items-center gap-1'>
        <Icon name='RiChat1' size={17} />
        <span aria-hidden className='tabular-nums'>
          {formatCount(replies)}
        </span>
      </span>
      {action && (
        <Link
          href={action.poll ? action.href : action.href + '#replies'}
          className='relative z-10 ml-auto inline-flex min-h-8 items-center gap-1 whitespace-nowrap text-xs font-semibold text-brand-orange hover:underline focus-visible:outline-brand-orange sm:text-sm'
        >
          {action.poll ? 'View poll' : 'Reply'}
          <Icon name='RiArrowRight' size={16} />
        </Link>
      )}
    </div>
  );
}
