import { cache } from 'react';

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { JsonLd } from '@/components/seo/JsonLd';
import {
  briefDate,
  fetchOrbiterStory,
  isArticle,
  isIndexableStory,
  storyPath,
} from '@/lib/orbiterHeadlines';
import {
  SITE_URL,
  indexRobots,
  noIndexFollowRobots,
  normalizeSeoText,
} from '@/lib/seo';

import { StoryPhoto } from '../StoryPhoto';
import { photograph } from '../photography';

type Props = { params: { slug: string } };
const read = cache(async (slug: string) => {
  const id = slug.match(/-([a-f0-9]{24})$/)?.[1];
  const data = id && (await fetchOrbiterStory(id));
  if (!data) notFound();
  const { story } = data;
  const path = storyPath(story);
  if (!path) notFound();
  if (path !== '/orbiter/' + slug) redirect(path);
  const article = isArticle(story) && (story.paragraphs?.length ?? 0) > 1;
  return {
    ...data,
    article,
    indexable: article && isIndexableStory(story),
    url: SITE_URL + path,
    title: normalizeSeoText(story.headline, 320),
    image: new URL(photograph(story).src, SITE_URL).href,
  };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { story, title, article, indexable, url, image } = await read(
    params.slug
  );
  const description = normalizeSeoText((article && story.intro) || title, 180);
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: indexable ? indexRobots : noIndexFollowRobots,
    openGraph: {
      ...(indexable
        ? {
            type: 'article',
            publishedTime: briefDate(story),
            section: story.category,
          }
        : { type: 'website' }),
      siteName: 'Monkeys',
      title,
      description,
      url,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

const date = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
  timeZoneName: 'short',
});

export default async function StoryReader({ params }: Props) {
  const { story, related, title, url, image, article, indexable } = await read(
    params.slug
  );
  const photo = photograph(story);
  const automated = story.review_status === 'automated_brief';
  const published = briefDate(story);
  const publisher = { '@type': 'Organization', name: 'Monkeys', url: SITE_URL };
  return (
    <div className='min-w-0 pb-14 [overflow-wrap:anywhere]'>
      {indexable && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'NewsArticle',
            mainEntityOfPage: url,
            url,
            headline: title,
            image: [image],
            datePublished: published,
            dateModified: published,
            author: publisher,
            publisher,
            articleSection: story.category,
            description: story.intro,
            isBasedOn: story.source_url,
          }}
        />
      )}
      <Link
        href='/orbiter'
        prefetch={false}
        className='mb-5 flex w-fit items-center gap-2 font-dm_sans text-lg font-bold tracking-tight hover:underline'
      >
        Orbiter{' '}
        <span aria-hidden='true' className='font-normal text-gray-400'>
          /
        </span>
        <span className='text-sm font-medium tracking-normal'>Latest news</span>
      </Link>
      <div className='grid items-start gap-8 border-t border-gray-300 pt-6 dark:border-border-dark lg:grid-cols-[minmax(0,2.4fr)_minmax(210px,1fr)]'>
        <article>
          <div className='mb-3 flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[.1em]'>
            <span className='text-[#b33020] dark:text-[#ff8675]'>
              {story.category || 'News'}
            </span>
            <span aria-hidden='true'>/</span>
            {!article
              ? 'News wire'
              : automated
                ? 'Automated brief'
                : 'Monkeys brief'}
          </div>
          <h1 className='text-pretty font-newsreader text-[34px] font-semibold leading-[1.06] tracking-[-.035em] sm:text-[46px] xl:text-[52px]'>
            {title}
          </h1>
          <div className='mb-5 mt-3 space-y-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300'>
            <p>
              Original reporting
              {story.source_author && (
                <>
                  {' '}
                  by <strong>{story.source_author}</strong>
                </>
              )}{' '}
              at <strong>{story.source_name}</strong>
            </p>
            <p>
              Source published{' '}
              <time dateTime={story.source_published_at}>
                {date.format(new Date(story.source_published_at))}
              </time>
            </p>
          </div>
          <figure>
            <StoryPhoto
              story={story}
              priority
              className='aspect-[1.9] rounded-md'
            />
            <figcaption className='mt-2 text-xs leading-relaxed text-gray-600 dark:text-gray-400'>
              {photo.attribution ? (
                <>
                  Illustrative photo · {photo.alt} ·{' '}
                  <a
                    className='underline underline-offset-2'
                    href={photo.attribution}
                    rel='noreferrer'
                    target='_blank'
                  >
                    {photo.credit}
                  </a>
                </>
              ) : (
                photo.credit
              )}
            </figcaption>
          </figure>
          {article && (
            <div className='mt-6 space-y-5 text-[17px] leading-[1.7] sm:text-lg'>
              {story.paragraphs!.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
              <p className='text-xs text-gray-600 dark:text-gray-400'>
                {automated
                  ? 'Monkeys brief generated'
                  : 'Monkeys brief published'}{' '}
                <time dateTime={published}>
                  {date.format(new Date(published!))}
                </time>
              </p>
            </div>
          )}
          <div className='mt-6 border-t border-gray-300 pt-4 text-sm dark:border-border-dark'>
            <a
              href={story.source_url}
              target='_blank'
              rel='noopener noreferrer'
              className='font-semibold underline underline-offset-4'
            >
              Original reporting at {story.source_name} ↗
            </a>
          </div>
        </article>
        {related.length > 0 && (
          <aside
            aria-label='Related coverage'
            className='border-t-2 border-brand-orange'
          >
            <h2 className='mt-3 font-dm_sans text-xl font-bold tracking-tight'>
              More in {story.category || 'the news'}
            </h2>
            <ul className='divide-y divide-gray-300 dark:divide-border-dark'>
              {related.map((other) => {
                const href = storyPath(other);
                if (!href) return null;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={false}
                      className='block py-4 font-dm_sans font-bold leading-snug hover:underline'
                    >
                      <span className='mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400'>
                        {other.source_name}
                      </span>
                      {normalizeSeoText(other.headline, 320)}
                      {!article && other.intro && (
                        <span className='mt-2 block text-sm font-normal leading-relaxed text-gray-600 dark:text-gray-300'>
                          {other.intro}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}
