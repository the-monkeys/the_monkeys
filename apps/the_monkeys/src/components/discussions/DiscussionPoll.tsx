'use client';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import useAuth from '@/hooks/auth/useAuth';
import {
  discussionError,
  voteDiscussion,
} from '@/services/discussions/discussionsApi';
import type { PollOption } from '@/services/discussions/discussionsTypes';

import { DiscussionLoginPrompt } from './DiscussionLoginPrompt';

type Props = { id: string; options: PollOption[]; canVote: boolean };

export function DiscussionPoll(props: Props) {
  const { data } = useAuth();
  const viewer = data?.account_id || data?.username;
  return <Ballot key={viewer ?? 'guest'} {...props} signed={!!viewer} />;
}

function Ballot({ id, options, canVote, signed }: Props & { signed: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState<number>();
  const [saved, setSaved] = useState<PollOption[]>();
  const [error, setError] = useState('');
  const rows = options.some((o) => o.selected) ? options : saved ?? options;
  const total = rows.reduce((sum, o) => sum + (o.votes ?? 0), 0);
  const voted = signed && rows.some((o) => o.selected);
  const editable = signed && canVote && !voted;

  async function vote(position: number) {
    if (!editable || pending !== undefined) return;
    setPending(position);
    setError('');
    try {
      setSaved(await voteDiscussion(id, position));
      router.refresh();
    } catch (err) {
      setError(discussionError(err));
    } finally {
      setPending(undefined);
    }
  }
  const Row = editable ? 'button' : 'div';
  return (
    <fieldset
      className='relative z-10 my-3 min-w-0 space-y-2'
      disabled={pending !== undefined}
    >
      <legend className='sr-only'>Poll</legend>
      {rows.map((option) => {
        const count = option.votes ?? 0;
        const percent = total ? Math.round((100 * count) / total) : 0;
        const selected = voted
          ? option.selected
          : editable && option.position === pending;
        return (
          <Row
            key={option.position}
            {...(editable && {
              type: 'button' as const,
              onClick: () => vote(option.position),
              'aria-label': 'Vote for ' + option.label,
            })}
            className={`relative flex w-full text-left min-h-11 items-center gap-2 overflow-hidden rounded-lg border px-3 py-2 text-sm ${selected ? 'border-brand-orange' : 'border-border-light dark:border-border-dark'} ${editable ? 'cursor-pointer hover:border-brand-orange focus-visible:outline-brand-orange disabled:cursor-wait' : ''}`}
          >
            <span
              aria-hidden
              className='absolute inset-y-0 left-0 bg-brand-orange/10'
              style={{ width: percent + '%' }}
            />
            <span className='relative min-w-0 flex-1 [overflow-wrap:anywhere]'>
              {option.label}
              {voted && selected && (
                <strong className='ml-2 text-xs'>Your vote</strong>
              )}
            </span>
            <span className='relative tabular-nums'>
              {count} · {percent}%
            </span>
          </Row>
        );
      })}
      <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
        <span aria-live='polite'>
          {total} {total === 1 ? 'vote' : 'votes'}
        </span>
        {!signed ? (
          <DiscussionLoginPrompt action='to vote.' />
        ) : editable ? (
          <span role='status'>
            {pending !== undefined
              ? 'Saving vote…'
              : 'Choose once. Votes are final.'}
          </span>
        ) : (
          !voted && <span>Join the group to vote.</span>
        )}
      </div>
      {error && (
        <p role='alert' className='text-sm text-alert-red'>
          {error}
        </p>
      )}
    </fieldset>
  );
}
