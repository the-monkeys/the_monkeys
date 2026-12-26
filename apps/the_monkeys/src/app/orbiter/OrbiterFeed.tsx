'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import Icon from '@/components/icon';
import {
  type Headline,
  type Headlines,
  fetchOrbiterHeadlines,
  firstHeadlines,
  isArticle,
  storyPath,
} from '@/lib/orbiterHeadlines';
import { normalizeSeoText } from '@/lib/seo';
import { getRelativeTime } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';

import { StoryPhoto } from './StoryPhoto';
import { photograph } from './photography';

function Timestamp({ date }: { date: string }) {
  return (
    <time
      dateTime={date}
      title={date}
      suppressHydrationWarning
      className='shrink-0 text-xs font-normal tabular-nums text-gray-600 dark:text-gray-400'
    >
      {getRelativeTime(date)}
    </time>
  );
}

const headlineStyle = {
  lead: 'pt-1 font-newsreader text-[27px] leading-[1.06] sm:text-[32px] xl:text-[37px]',
  feature: 'text-base/tight sm:text-lg/tight xl:text-xl/tight',
  stream: 'text-[15px]/tight xl:text-base/tight',
  row: 'text-[17px]/tight sm:text-xl/tight',
};

function NewsLink({
  story,
  layout,
  photo,
}: {
  story: Headline;
  layout: keyof typeof headlineStyle;
  photo: boolean;
}) {
  const lead = layout === 'lead';
  const feature = layout === 'feature';
  const stream = layout === 'stream';
  const href = storyPath(story);
  const brief = isArticle(story);
  const content = (
    <>
      {photo && (
        <StoryPhoto
          story={story}
          priority={lead}
          small={!lead}
          className={
            lead
              ? 'absolute inset-0 [&_img]:object-bottom'
              : feature
                ? 'order-last aspect-square rounded sm:order-first sm:mb-2.5 sm:aspect-[2.35]'
                : 'order-last aspect-[1.24] rounded sm:aspect-[1.6]'
          }
        />
      )}
      <div
        className={
          lead
            ? 'relative bg-gradient-to-t from-black/95 via-black/70 via-[calc(100%-4rem)] to-transparent px-4 pb-4 pt-20 sm:px-5 sm:pb-5 [&_time]:text-white'
            : 'min-w-0'
        }
      >
        <div className='mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold'>
          {!stream && story.category && (
            <span
              className={`text-[10px] font-bold uppercase tracking-[.08em] ${lead ? 'rounded-sm bg-[#c83623] px-1.5 py-0.5 text-white' : 'text-[#b33020] dark:text-[#ff8675]'}`}
            >
              {story.category}
            </span>
          )}
          <span
            className={
              stream ? 'text-[#b33020] dark:text-[#ff8675]' : undefined
            }
          >
            {story.source_name}
          </span>
          <Timestamp date={story.source_published_at} />
          <span className='font-normal'>
            {!brief
              ? 'Headline only'
              : story.review_status === 'automated_brief'
                ? 'Automated brief'
                : 'Monkeys brief'}
          </span>
        </div>
        <h3
          className={`text-pretty font-bold tracking-[-.02em] underline-offset-4 group-hover:underline ${headlineStyle[layout]}`}
        >
          {normalizeSeoText(story.headline, 320)}
        </h3>
        {!stream && brief && (
          <p
            className={
              'mt-1.5 line-clamp-2 text-pretty text-sm leading-snug ' +
              (lead
                ? 'text-gray-100 sm:text-[15px]'
                : 'text-gray-600 max-sm:hidden dark:text-gray-300')
            }
          >
            {story.intro}
          </p>
        )}
        {lead && story.source_author && (
          <div className='mt-2 text-xs text-gray-200'>
            Source reporting by {story.source_author}
          </div>
        )}
      </div>
    </>
  );
  const style =
    'group font-dm_sans [overflow-wrap:anywhere] ' +
    (lead
      ? 'relative flex min-h-[255px] min-w-0 flex-col justify-end overflow-hidden rounded-md bg-gray-900 text-white sm:min-h-[290px] xl:min-h-[330px]'
      : !photo
        ? 'block'
        : feature
          ? 'grid grid-cols-[1fr_28%] items-start gap-3 sm:block'
          : 'grid grid-cols-[1fr_28%] items-start gap-3 sm:gap-5');
  return href ? (
    <Link href={href} prefetch={false} className={style}>
      {content}
    </Link>
  ) : (
    <div className={style}>{content}</div>
  );
}

export function OrbiterFeed({
  headlines: initialHeadlines,
  query = '',
}: {
  headlines?: Headlines;
  query?: string;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [page, setPage] = useState({
    limit: firstHeadlines,
    publisher: '',
    category: '',
    seed: initialHeadlines,
    changed: false,
  });
  const { limit, publisher, category } = page;
  const briefs = category === 'briefs';
  // Replace the window together so new arrivals and withdrawals cannot split pages.
  const feed = useQuery({
    queryKey: ['orbiter-headlines', query, publisher, category, limit],
    queryFn: ({ signal }) =>
      fetchOrbiterHeadlines(
        query,
        limit,
        signal,
        publisher,
        briefs ? '' : category,
        briefs
      ),
    initialData: page.seed,
    initialDataUpdatedAt: page.changed ? 0 : undefined,
    // Preview only matches from the last visible window. React Query discards
    // the preview on success or failure and never stores it as a full result.
    placeholderData: (previous) => {
      if (!previous) return;
      const headlines = previous.headlines
        .filter(
          (story) =>
            (!publisher || story.source_name === publisher) &&
            (briefs
              ? isArticle(story)
              : !category || story.category === category)
        )
        .slice(0, limit);
      return { ...previous, headlines, total: headlines.length };
    },
    staleTime: 4000,
    refetchInterval: 5000,
    refetchOnWindowFocus: 'always',
    gcTime: 0,
    retry: (attempt, error) =>
      page.changed &&
      attempt === 0 &&
      (error.name === 'TimeoutError' || error instanceof TypeError),
    retryDelay: 250,
  });
  const {
    headlines: stories,
    total,
    publishers = {},
    categories = {},
  } = feed.data ?? { headlines: [], total: 0 };
  const more = Math.min(24, total - stories.length);
  const hasNews = stories.length > 0;
  const countLabel = feed.isPlaceholderData ? (
    <span role='status'>Updating headlines…</span>
  ) : (
    <>
      <span>{total}</span> {total === 1 ? 'headline' : 'headlines'}
    </>
  );
  // Only split into columns when the stream has at least four stories.
  const hasStream = stories.length >= 7;
  const frontCount = hasStream ? 8 : 3;
  const secondary = stories.length > frontCount || more > 0;
  const sections = Object.keys(categories).sort(
    (a, b) => categories[b] - categories[a] || a.localeCompare(b)
  );
  if (category && !briefs && !categories[category]) sections.push(category);
  const used = new Set<string>();
  const cards = stories.map((story, position) => {
    const layout =
      position === 0
        ? 'lead'
        : position < 3 && stories.length > 2
          ? 'feature'
          : hasStream && position < frontCount
            ? 'stream'
            : 'row';
    const src = layout === 'stream' ? '' : photograph(story).src;
    const photo = !!src && !used.has(src);
    if (photo) used.add(src);
    return (
      <NewsLink
        key={story.source_url}
        story={story}
        layout={layout}
        photo={photo}
      />
    );
  });
  function show(size: number, source = publisher, section = category) {
    const seed =
      source === publisher && section === category
        ? { headlines: stories.slice(0, size), total, publishers, categories }
        : undefined;
    setPage({
      limit: size,
      publisher: source,
      category: section,
      seed,
      changed: true,
    });
  }
  return (
    <div className='min-w-0 pb-16 lg:pb-0'>
      <fieldset
        aria-label='News filters'
        disabled={!ready}
        className='mb-4 flex min-w-0 items-center justify-between gap-2 rounded-md bg-[#18202c] px-2 py-1.5 text-white disabled:opacity-60 dark:bg-[#232731] lg:flex-wrap lg:px-3'
      >
        <h1 className='sr-only'>
          Orbiter · {query ? 'Search results' : 'Latest news'}
        </h1>
        <select
          aria-label='News section'
          className='min-w-0 max-w-[47%] bg-[#18202c] px-1 py-2 text-sm font-semibold dark:bg-[#232731] lg:hidden'
          value={category}
          onChange={(e) => show(firstHeadlines, '', e.target.value)}
        >
          <option value=''>Latest news</option>
          <option value='briefs'>Briefs only</option>
          {sections.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div
          role='group'
          aria-label='News sections'
          className='hidden max-w-full flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold lg:flex xl:gap-x-5'
        >
          {['', 'briefs', ...sections.slice(0, 3)].map((section) => (
            <button
              key={section}
              type='button'
              aria-pressed={category === section}
              onClick={() => show(firstHeadlines, '', section)}
              className='inline-flex items-center gap-2 py-1 text-gray-200 underline-offset-4 hover:underline aria-pressed:text-white aria-pressed:underline aria-pressed:decoration-brand-orange aria-pressed:decoration-2'
            >
              {!section && (
                <span className='size-2 rounded-full bg-brand-orange' />
              )}
              {section === 'briefs' ? 'Briefs only' : section || 'Latest news'}
            </button>
          ))}
          {sections.length > 3 && (
            <select
              aria-label='More sections'
              value={sections.slice(3).includes(category) ? category : ''}
              className={`bg-[#18202c] py-1 dark:bg-[#232731] ${sections.slice(3).includes(category) ? 'max-w-[9rem] text-[#ff998a]' : 'w-16'}`}
              onChange={(e) => show(firstHeadlines, '', e.target.value)}
            >
              <option value=''>More</option>
              {sections.slice(3).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>
        {(publisher || Object.keys(publishers).length > 1) && (
          <select
            aria-label='Filter by publisher'
            value={publisher}
            onChange={(e) => show(firstHeadlines, e.target.value)}
            className='min-w-0 max-w-[50%] rounded border border-gray-600 bg-[#252f3d] px-2 py-1.5 text-sm font-medium lg:max-w-[12rem]'
          >
            <option value=''>All publishers</option>
            {Object.keys(publishers)
              .sort()
              .map((p) => (
                <option key={p} value={p}>
                  {p} ({publishers[p]})
                </option>
              ))}
            {publisher && !publishers[publisher] && (
              <option value={publisher}>{publisher} (0)</option>
            )}
          </select>
        )}
      </fieldset>
      {query && (
        <div className='mb-4 flex justify-between gap-3 text-sm'>
          <span className='min-w-0 [overflow-wrap:anywhere]'>“{query}”</span>
          <Link href='/orbiter' className='shrink-0 underline'>
            Clear search
          </Link>
        </div>
      )}
      {feed.isError && !hasNews && (
        <p role='status' className='pb-5 text-sm'>
          Latest news is temporarily unavailable.{' '}
          <button
            type='button'
            className='underline'
            onClick={() => void feed.refetch()}
          >
            Try again
          </button>
        </p>
      )}
      {hasNews && (
        <section
          aria-label='Top headlines'
          className={`mb-5 grid gap-5 ${hasStream ? 'md:grid-cols-[minmax(0,1fr)_34%]' : 'max-w-3xl'}`}
        >
          <div className='grid min-w-0 grid-rows-[1fr_auto] gap-4'>
            {cards[0]}
            {cards.length > 1 && (
              <div
                className={`grid gap-4 ${cards.length > 2 ? 'sm:grid-cols-2' : ''}`}
              >
                {cards.slice(1, 3)}
              </div>
            )}
          </div>
          {hasStream && (
            <section
              aria-label='News stream'
              className='flex min-w-0 flex-col rounded-b-md border-t-[3px] border-brand-orange bg-white px-4 py-3 dark:bg-neutral-900'
            >
              <h2 className='flex items-center gap-2 font-dm_sans text-lg font-bold tracking-tight'>
                <Icon name='RiTime' size={20} className='text-brand-orange' />
                News stream
              </h2>
              <ol className='mt-2 flex grow flex-col divide-y divide-gray-200 border-t border-gray-200 dark:divide-border-dark dark:border-border-dark'>
                {cards.slice(3, frontCount).map((card) => (
                  <li
                    key={card.key}
                    className='flex grow flex-col justify-center py-2.5 last:pb-0'
                  >
                    {card}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </section>
      )}
      {hasNews && !secondary && (
        <p className='mb-3 text-sm text-gray-600 dark:text-gray-400'>
          {countLabel}
        </p>
      )}
      {!hasNews && !feed.isError && (
        <p role='status' className='pb-6 text-sm'>
          {feed.isFetching
            ? 'Loading headlines…'
            : query || publisher || category
              ? 'No matching headlines'
              : 'No headlines yet'}
        </p>
      )}
      {secondary && (
        <section aria-label='Publisher headlines' className='min-w-0'>
          <h2 className='border-t-2 border-current pt-3 font-dm_sans text-xl font-bold tracking-tight'>
            More news{' '}
            <span className='ml-2 text-xs font-normal tracking-normal text-gray-600 dark:text-gray-400'>
              {countLabel}
            </span>
          </h2>
          <ol className='divide-y divide-gray-200 dark:divide-border-dark'>
            {cards.slice(frontCount).map((card) => (
              <li key={card.key} className='py-4'>
                {card}
              </li>
            ))}
          </ol>
          <div className='flex flex-wrap gap-3 py-3 text-sm font-semibold'>
            {more > 0 && (
              <button
                type='button'
                disabled={feed.isFetching && stories.length < limit}
                onClick={() =>
                  feed.isError
                    ? void feed.refetch()
                    : show(stories.length + more)
                }
                className='flex flex-1 items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 hover:border-brand-orange disabled:opacity-60 dark:border-border-dark'
              >
                {feed.isError
                  ? 'Retry headlines'
                  : more + stories.length === total
                    ? `Show all ${total} headlines`
                    : `Show ${more} more headlines`}
                <Icon name='RiArrowDownS' size={18} />
              </button>
            )}
            {stories.length > firstHeadlines && (
              <button
                type='button'
                className='px-2 py-3 underline underline-offset-4'
                onClick={() => show(firstHeadlines)}
              >
                Show fewer headlines
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
