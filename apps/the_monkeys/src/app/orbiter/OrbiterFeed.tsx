'use client';

import { useState } from 'react';

import Link from 'next/link';

import { BlogImage } from '@/components/blog/getBlogContent';
import { Orbit } from '@/components/landing/HomeTabs';
import { canonicalPostTitleSlug } from '@/lib/postUrl';
import { normalizeSeoText } from '@/lib/seo';
import { getRelativeTime } from '@/lib/utils';
import type { MetaBlog } from '@/services/blog/blogTypes';
import { isNonValidBannerImage } from '@/utils/imageUtils';

function href(post: MetaBlog) {
  return `/blog/${canonicalPostTitleSlug(post.title, post.canonical_slug, post.blog_id)}-${post.blog_id}`;
}

function Timestamp({ post }: { post: MetaBlog }) {
  return post.published_time ? (
    <time
      dateTime={post.published_time}
      suppressHydrationWarning
      className='text-xs text-gray-500 dark:text-gray-400'
    >
      {getRelativeTime(post.published_time)}
    </time>
  ) : null;
}

export function OrbiterFeed({
  posts,
  unavailable = false,
}: {
  posts: MetaBlog[];
  unavailable?: boolean;
}) {
  const [selected, setSelected] = useState('');
  const topics = Array.from(new Set(posts.flatMap((p) => p.tags)))
    .filter((t) => t.trim() && t.toLowerCase() !== 'latest' && t.length <= 28)
    .slice(0, 4);
  const shown =
    selected && topics.includes(selected)
      ? posts.filter((p) => p.tags.includes(selected))
      : posts;
  return (
    <>
      <div className='flex flex-wrap items-center justify-between gap-4 pb-6 pt-2'>
        <div>
          <h1 className='flex items-center gap-3 font-dm_sans text-3xl font-bold tracking-tight sm:text-4xl'>
            <Orbit size={38} />
            Orbiter
          </h1>
          <p className='mt-2 text-sm text-gray-600 dark:text-gray-400'>
            The latest from the Monkeys research desk.
          </p>
        </div>
        {topics.length > 0 && (
          <div
            role='group'
            aria-label='Filter stories'
            className='flex min-w-0 flex-wrap gap-2'
          >
            {['', ...topics].map((t) => (
              <button
                key={t}
                type='button'
                aria-pressed={t === selected}
                onClick={() => setSelected(t)}
                className='min-w-0 max-w-full grow max-sm:basis-1/4 max-sm:px-1 max-sm:text-xs [overflow-wrap:anywhere] rounded-full border border-gray-200 bg-white px-3 py-2 text-sm font-medium hover:border-brand-orange aria-pressed:border-transparent aria-pressed:bg-[#191b20] aria-pressed:text-white dark:border-border-dark dark:bg-background-dark dark:aria-pressed:bg-white dark:aria-pressed:text-black'
              >
                {t || 'Latest'}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className='grid items-start gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]'>
        <section aria-label='Latest briefs' className='min-w-0'>
          {!shown.length && (
            <div
              role='status'
              className='rounded-2xl border border-border-light bg-white p-6 dark:border-border-dark dark:bg-background-dark'
            >
              <h2 className='text-xl font-bold'>
                {unavailable
                  ? 'Briefs are temporarily unavailable'
                  : 'No briefs published yet'}
              </h2>
              <Link
                href='/'
                className='mt-3 inline-block font-medium underline underline-offset-4'
              >
                Explore posts and discussions
              </Link>
            </div>
          )}
          {shown.map((p, i) => {
            const title = normalizeSeoText(p.title, 240);
            const summary = normalizeSeoText(
              p.seo_description || p.first_paragraph,
              300
            );
            return (
              <article key={p.blog_id}>
                <Link
                  href={href(p)}
                  prefetch={false}
                  className={
                    i === 0
                      ? 'group block overflow-hidden rounded-[18px] border border-gray-200 bg-white dark:border-border-dark dark:bg-background-dark'
                      : 'group flex items-center gap-4 border-b border-gray-200 py-5 dark:border-border-dark'
                  }
                >
                  {!isNonValidBannerImage(p.first_image) && (
                    <div
                      className={
                        i === 0
                          ? 'relative aspect-[2.3] overflow-hidden'
                          : 'relative aspect-[4/3] w-[28%] shrink-0 overflow-hidden rounded-xl'
                      }
                    >
                      <BlogImage
                        content={p}
                        image={p.first_image}
                        priority={i === 0}
                        title={title}
                        sizes={
                          i === 0 ? '(min-width:768px) 680px, 95vw' : '185px'
                        }
                        className='absolute inset-0 object-cover'
                      />
                    </div>
                  )}
                  <div className={i === 0 ? 'p-5 sm:p-6' : 'min-w-0'}>
                    <div className='flex flex-wrap items-center gap-x-3 text-xs font-semibold text-[#c73824] dark:text-orange-300'>
                      {p.tags[0]}
                      <Timestamp post={p} />
                    </div>
                    <h2
                      className={`mt-2 font-dm_sans font-bold leading-tight tracking-tight group-hover:underline [overflow-wrap:anywhere] ${i === 0 ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl'}`}
                    >
                      {title}
                    </h2>
                    {i === 0 && summary && (
                      <p className='mt-3 line-clamp-3 leading-6 text-gray-600 dark:text-gray-300'>
                        {summary}
                      </p>
                    )}
                  </div>
                </Link>
              </article>
            );
          })}
        </section>
        <aside className='min-w-0'>
          {shown.length > 1 && (
            <>
              <h2 className='font-dm_sans text-lg font-bold'>In brief</h2>
              <ol className='mb-6 ml-1 mt-4 space-y-5 border-l border-gray-300 pl-5 dark:border-gray-600'>
                {shown.slice(1, 5).map((p) => (
                  <li
                    key={p.blog_id}
                    className='relative before:absolute before:-left-[25px] before:top-2 before:h-2 before:w-2 before:rounded-full before:bg-gray-400 first:before:bg-brand-orange'
                  >
                    <Timestamp post={p} />
                    <Link
                      href={href(p)}
                      prefetch={false}
                      className='block font-semibold leading-snug hover:underline [overflow-wrap:anywhere]'
                    >
                      {normalizeSeoText(p.title, 120)}
                    </Link>
                  </li>
                ))}
              </ol>
            </>
          )}
          <h2 className='flex items-center gap-2 border-t border-gray-200 pt-5 font-dm_sans font-bold dark:border-border-dark'>
            <Orbit />
            About Orbiter
          </h2>
          <p className='mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300'>
            Monkeys editors select public stories that explain what changed and
            trace the evidence back to its sources.
          </p>
        </aside>
      </div>
    </>
  );
}
