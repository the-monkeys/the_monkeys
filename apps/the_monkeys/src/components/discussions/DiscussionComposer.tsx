'use client';

import { FormEvent, useState } from 'react';

import { useRouter } from 'next/navigation';

import { DiscussionAvatar } from '@/components/discussions/DiscussionAvatar';
import { DiscussionLoginPrompt } from '@/components/discussions/DiscussionLoginPrompt';
import { MentionTextArea } from '@/components/discussions/MentionTextArea';
import { cn } from '@/lib/utils';
import {
  DISCUSSION_MAX_RUNES,
  discussionRuneCount,
  discussionTextError,
} from '@/services/discussions/discussionText';
import {
  createDiscussion,
  discussionError,
} from '@/services/discussions/discussionsApi';
import type {
  DiscussionAudience,
  DiscussionScope,
} from '@/services/discussions/discussionsTypes';
import { RiBarChartFill, RiCloseLine } from '@remixicon/react';
import { Button } from '@the-monkeys/ui/atoms/button';

export type DiscussionLock = 'login' | 'join' | null;

export function DiscussionComposer({
  scope,
  username,
  locked,
  chooseAudience = false,
  onPosted,
}: {
  scope: DiscussionScope;
  username?: string;
  locked: DiscussionLock;
  chooseAudience?: boolean;
  onPosted?: () => void;
}) {
  const router = useRouter();
  const [options, setOptions] = useState<string[]>([]);
  const [multiple, setMultiple] = useState(false);
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<DiscussionAudience>('group_only');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (locked === 'login') {
    return <DiscussionLoginPrompt action='to post a discussion.' />;
  }
  if (locked === 'join') {
    return (
      <p className='font-inter text-sm text-gray-500'>
        Join the group to post a discussion.
      </p>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const choices = options.map((option) => option.trim().replace(/\s+/g, ' '));
    const invalid =
      discussionTextError(body) ||
      (choices.some((choice) => !choice) &&
        'Fill in each option or remove unused options.') ||
      (new Set(choices.map((choice) => choice.toLowerCase())).size !==
        choices.length &&
        'Each option must be different.');
    if (invalid) {
      setError(invalid);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const visibility = scope.kind === 'group' ? audience : undefined;
      if (choices.length)
        await createDiscussion(
          scope,
          body.trim(),
          visibility,
          choices,
          multiple
        );
      else await createDiscussion(scope, body.trim(), visibility);
      setOptions([]);
      setMultiple(false);
      setBody('');
      router.refresh();
      onPosted?.();
    } catch (err) {
      setError(discussionError(err));
    } finally {
      setBusy(false);
    }
  }

  const count = discussionRuneCount(body);

  const audienceOption = (value: DiscussionAudience, label: string) => {
    const selected = audience === value;
    return (
      <label
        className={cn(
          'inline-flex min-h-8 cursor-pointer items-center rounded-full px-3 font-inter text-xs font-medium',
          selected
            ? 'bg-brand-orange text-white'
            : 'text-gray-600 hover:bg-foreground-light/60 dark:text-gray-300 dark:hover:bg-foreground-dark/60'
        )}
      >
        <input
          checked={selected}
          className='sr-only'
          name='discussion-audience'
          onChange={() => setAudience(value)}
          type='radio'
          value={value}
        />
        {label}
      </label>
    );
  };

  return (
    <form
      className='min-w-0 rounded-2xl border border-border-light bg-background-light p-3 focus-within:border-brand-orange/60 dark:border-border-dark/60 dark:bg-[#18191c] sm:p-4'
      onSubmit={onSubmit}
    >
      <div className='flex items-start gap-3'>
        {username && <DiscussionAvatar small username={username} />}
        <div className='min-w-0 flex-1'>
          <MentionTextArea
            aria-label='Discussion'
            className='block min-h-20 w-full resize-y rounded-xl border border-border-light bg-gray-50 px-4 py-3 text-base leading-6 placeholder:text-gray-500 focus-visible:border-brand-orange dark:border-white/10 dark:bg-black/20 dark:placeholder:text-gray-400'
            maxLength={2000}
            onValueChange={setBody}
            placeholder={
              options.length ? 'Ask a question' : 'Start a discussion'
            }
            value={body}
          />
        </div>
      </div>
      {options.length > 0 && (
        <fieldset
          disabled={busy}
          className='mt-4 min-w-0 space-y-2.5 pb-2 sm:ml-11'
        >
          <legend className='sr-only'>Poll settings</legend>
          <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1'>
            <span className='text-sm font-semibold'>Poll options</span>
            <label className='flex min-h-10 cursor-pointer items-center gap-2 text-sm'>
              Allow multiple choices
              <input
                type='checkbox'
                role='switch'
                checked={multiple}
                onChange={(e) => setMultiple(e.target.checked)}
                className='peer sr-only'
              />
              <span
                aria-hidden
                className='relative h-6 w-10 shrink-0 rounded-full bg-gray-400 transition-colors after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-brand-orange peer-checked:after:translate-x-4 peer-focus-visible:outline peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-orange dark:bg-gray-600 dark:peer-checked:bg-brand-orange'
              />
            </label>
          </div>
          {options.map((label, index) => (
            <div key={index} className='flex items-center gap-2'>
              <input
                className='min-h-11 min-w-0 flex-1 rounded-lg border border-border-light bg-transparent px-3 py-2 text-base focus:border-brand-orange dark:border-border-dark sm:text-sm'
                aria-label={'Option ' + (index + 1)}
                placeholder={'Option ' + (index + 1)}
                maxLength={100}
                value={label}
                onChange={(e) =>
                  setOptions(
                    options.map((v, i) => (i === index ? e.target.value : v))
                  )
                }
              />
              {options.length > 2 && (
                <button
                  type='button'
                  className='h-10 w-9 text-xl'
                  aria-label={'Remove option ' + (index + 1)}
                  onClick={() =>
                    setOptions(options.filter((_, i) => i !== index))
                  }
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button
              type='button'
              className='py-1 text-sm font-medium text-brand-orange'
              onClick={() => setOptions([...options, ''])}
            >
              + Add option
            </button>
          )}
          <p className='text-xs text-gray-600 dark:text-gray-400'>
            Results appear after voting. Polls can’t be edited once posted.
          </p>
        </fieldset>
      )}
      {error ? (
        <p className='pb-2 font-inter text-sm text-alert-red' role='alert'>
          {error}
        </p>
      ) : null}
      <div className='mt-2 flex flex-wrap items-center gap-2 border-t border-border-light pt-3 dark:border-border-dark/60'>
        <button
          disabled={busy}
          type='button'
          aria-label={options.length ? 'Remove poll' : 'Add poll'}
          aria-expanded={options.length > 0}
          className='inline-flex min-h-10 items-center gap-1.5 rounded-full border border-gray-300 px-3 text-sm font-semibold transition-colors hover:border-brand-orange focus-visible:outline-brand-orange aria-expanded:border-brand-orange aria-expanded:bg-brand-orange/10 dark:border-gray-600'
          onClick={() => {
            setOptions(options.length ? [] : ['', '']);
            setMultiple(false);
            setError(null);
          }}
        >
          <RiBarChartFill size={17} aria-hidden className='text-brand-orange' />
          Poll
          {options.length > 0 && <RiCloseLine size={16} aria-hidden />}
        </button>
        {chooseAudience ? (
          <fieldset className='inline-flex flex-wrap rounded-2xl border border-border-light p-0.5 dark:border-border-dark'>
            <legend className='sr-only'>Who can read this</legend>
            {audienceOption('public', 'Public')}
            {audienceOption('group_only', 'Members only')}
          </fieldset>
        ) : null}
        <div className='ml-auto flex items-center gap-2 sm:gap-4'>
          <span
            className={`font-inter text-xs tabular-nums ${
              count > DISCUSSION_MAX_RUNES
                ? 'text-alert-red'
                : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            {count}/{DISCUSSION_MAX_RUNES}
          </span>
          <Button
            aria-label='Post discussion'
            className='min-h-10 rounded-lg px-4 font-semibold sm:px-6'
            disabled={busy}
            size='sm'
            type='submit'
            variant='brand'
          >
            Post
          </Button>
        </div>
      </div>
    </form>
  );
}
