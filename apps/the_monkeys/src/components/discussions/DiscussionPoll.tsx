'use client';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import useAuth from '@/hooks/auth/useAuth';
import {
  discussionError,
  voteDiscussion,
} from '@/services/discussions/discussionsApi';
import type { PollOption } from '@/services/discussions/discussionsTypes';
import { RiCheckboxCircleLine } from '@remixicon/react';

import { DiscussionLoginPrompt } from './DiscussionLoginPrompt';

type Props = {
  id: string;
  options: PollOption[];
  canVote: boolean;
  multiple?: boolean;
  voters?: number;
  onVote?: () => void;
};

export function DiscussionPoll(props: Props) {
  const { data } = useAuth();
  const viewer = data?.account_id || data?.username;
  return <Ballot key={viewer ?? 'guest'} {...props} signed={!!viewer} />;
}

function Ballot({
  id,
  options,
  canVote,
  signed,
  multiple = false,
  voters,
  onVote,
}: Props & { signed: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [choices, setChoices] = useState<number[]>([]);
  const [saved, setSaved] =
    useState<Awaited<ReturnType<typeof voteDiscussion>>>();
  const [error, setError] = useState('');
  const result = options.some((o) => o.selected) ? undefined : saved;
  const rows = result?.poll ?? options;
  const voted = signed && rows.some((o) => o.selected);
  const total =
    result?.poll_voters ??
    voters ??
    rows.reduce((sum, o) => sum + (o.votes ?? 0), 0);
  const editable = signed && canVote && !voted;

  async function vote(selection: number | number[]) {
    if (!editable || pending) return;
    setPending(true);
    setError('');
    try {
      setSaved(await voteDiscussion(id, selection));
      onVote?.();
      router.refresh();
    } catch (err) {
      setError(discussionError(err));
    } finally {
      setPending(false);
    }
  }

  function choose(position: number) {
    if (!multiple) return void vote(position);
    setChoices((prev) =>
      prev.includes(position)
        ? prev.filter((n) => n !== position)
        : [...prev, position]
    );
  }

  const Row = editable ? 'button' : 'div';
  return (
    <fieldset
      className='relative z-10 mt-3 min-w-0 space-y-2'
      disabled={pending}
    >
      <legend className='sr-only'>Poll</legend>
      {rows.map((option) => {
        const count = option.votes ?? 0;
        const percent = voted && total ? Math.round((100 * count) / total) : 0;
        const selected = voted
          ? option.selected
          : editable && choices.includes(option.position);
        return (
          <Row
            key={option.position}
            {...(editable && {
              type: 'button' as const,
              onClick: () => choose(option.position),
              'aria-label': multiple
                ? option.label
                : 'Vote for ' + option.label,
              'aria-pressed': multiple ? !!selected : undefined,
            })}
            className={`relative flex w-full text-left min-h-11 items-center gap-2 overflow-hidden rounded-lg border bg-gray-50 px-3 py-2 text-sm font-medium dark:bg-white/[0.05] ${selected ? 'border-brand-orange' : 'border-border-light dark:border-white/10'} ${editable ? 'cursor-pointer hover:border-brand-orange focus-visible:outline-brand-orange disabled:cursor-wait' : ''}`}
          >
            {voted && (
              <span
                aria-hidden
                className={`absolute inset-y-0 left-0 rounded-r-md ${selected ? 'bg-brand-orange/25 dark:bg-brand-orange/40' : 'bg-black/[0.07] dark:bg-white/15'}`}
                style={{ width: percent + '%' }}
              />
            )}
            {multiple && editable && (
              <span
                aria-hidden
                className={`grid size-5 shrink-0 place-items-center rounded border ${selected ? 'border-brand-orange bg-brand-orange text-white' : 'border-gray-400'}`}
              >
                {selected && '✓'}
              </span>
            )}
            <span className='relative min-w-0 flex-1 [overflow-wrap:anywhere]'>
              {option.label}
              {voted && selected && (
                <>
                  <RiCheckboxCircleLine
                    className='ml-1.5 inline-block align-text-bottom'
                    size={17}
                    aria-hidden
                  />
                  <span className='sr-only'>Your vote</span>
                </>
              )}
            </span>
            {voted && (
              <span className='relative shrink-0 tabular-nums'>
                <span className='sr-only'>
                  {count} {count === 1 ? 'vote' : 'votes'} ·{' '}
                </span>
                {percent}%
              </span>
            )}
          </Row>
        );
      })}
      <div className='flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-gray-600 dark:text-gray-400'>
        {voted ? (
          <span aria-live='polite'>
            {multiple
              ? `${total} ${total === 1 ? 'voter' : 'voters'} · % of voters`
              : `${total} ${total === 1 ? 'vote' : 'votes'}`}
          </span>
        ) : !signed ? (
          <DiscussionLoginPrompt action='to vote.' />
        ) : !editable ? (
          <span>Join the group to vote.</span>
        ) : (
          <>
            <span role='status'>
              {pending
                ? 'Saving vote…'
                : multiple
                  ? 'Choose one or more. Votes are final.'
                  : 'Choose once. Votes are final.'}
            </span>
            {multiple && (
              <button
                type='button'
                disabled={!choices.length || pending}
                onClick={() => vote(choices)}
                className='min-h-10 rounded-lg bg-brand-orange px-4 text-sm font-semibold text-white disabled:opacity-50'
              >
                Submit vote
              </button>
            )}
          </>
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
