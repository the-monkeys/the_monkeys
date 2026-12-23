import { ReactNode } from 'react';

import Link from 'next/link';

import { PostCardGate } from '@/components/blog/PostCardGate';
import {
  BlogImage,
  BlogPlaceholderImage,
} from '@/components/blog/getBlogContent';
import BlogActionBar from '@/components/editorial/BlogActionBar';
import FeaturedAuthorsStrip from '@/components/editorial/FeaturedAuthorsStrip';
import Icon from '@/components/icon';
import { UserInfoCardShowcase } from '@/components/user/userInfo';
import { BLOG_ROUTE } from '@/constants/routeConstants';
import { getRelativeTime } from '@/lib/utils';
import { MetaBlog } from '@/services/blog/blogTypes';
import { EventItem } from '@/services/events/eventTypes';
import { fromMetaBlog } from '@/utils/blogCardAdapters';
import { isNonValidBannerImage } from '@/utils/imageUtils';
import { purifyHTMLString } from '@/utils/purifyHTML';

import { Orbit } from './HomeTabs';
import { LandingFeaturedEvent } from './LandingFeaturedEvent';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange focus-visible:ring-offset-2 dark:focus-visible:ring-offset-background-dark';

export function LandingHero({
  lead,
  controls,
  leadFallback,
  featuredEvent,
  primaryContent,
  secondaryContent,
  communityContent,
  groupsContent,
}: {
  lead?: MetaBlog;
  controls?: ReactNode;
  leadFallback?: ReactNode;
  featuredEvent?: EventItem;
  primaryContent?: ReactNode;
  secondaryContent?: ReactNode;
  communityContent?: ReactNode;
  groupsContent?: ReactNode;
}) {
  const title = lead ? purifyHTMLString(lead.title) : '';
  const description = lead ? purifyHTMLString(lead.first_paragraph) : '';
  const postHref = lead
    ? `${BLOG_ROUTE}/${fromMetaBlog(lead).slug}-${lead.blog_id}`
    : '';
  const topic = lead?.tags?.[0];
  const published = lead?.published_time
    ? getRelativeTime(lead.published_time)
    : '';
  const hasLandingContent =
    lead ||
    leadFallback ||
    featuredEvent ||
    primaryContent ||
    secondaryContent ||
    communityContent ||
    groupsContent;

  return (
    <section>
      {!lead ? <h1 className='sr-only'>Monkeys</h1> : null}

      {hasLandingContent && (
        <div className='grid min-w-0 grid-cols-1 items-start gap-6 pb-6 xl:grid-cols-[minmax(0,1.95fr)_minmax(19rem,1fr)] xl:gap-8'>
          <section aria-label='Featured posts and feed' className='min-w-0'>
            {controls}
            <div className='min-w-0 space-y-5'>
              {!lead && leadFallback ? (
                <div className='min-w-0'>{leadFallback}</div>
              ) : null}
              {lead && (
                <PostCardGate
                  layout='lead'
                  imageMenu='mobile'
                  content={lead}
                  target={{ kind: 'blog', id: lead.blog_id }}
                  href={postHref}
                >
                  <article
                    aria-label='Featured post'
                    className='group flex min-w-0 flex-col overflow-hidden rounded-[18px] border border-border-light/70 bg-background-light shadow-sm dark:border-border-dark/40 dark:bg-background-dark'
                  >
                    <Link
                      href={postHref}
                      aria-labelledby={`landing-lead-${lead.blog_id}`}
                      className={`relative isolate flex min-h-[380px] min-[375px]:min-h-[320px] flex-1 flex-col justify-end gap-3 overflow-hidden bg-[#10151b] p-5 text-white sm:min-h-[400px] sm:p-7 ${focusRing}`}
                    >
                      <div className='mb-auto flex flex-wrap items-center gap-2 pr-10 text-[11px] font-bold uppercase tracking-[0.14em]'>
                        <Orbit size={24} /> In focus{' '}
                        {topic && (
                          <span className='ml-2 max-w-full truncate text-white/80'>
                            {topic}
                          </span>
                        )}
                      </div>
                      <h1
                        id={`landing-lead-${lead.blog_id}`}
                        className='line-clamp-4 max-w-[27ch] font-dm_sans text-3xl font-bold leading-[1.07] tracking-[-0.035em] [overflow-wrap:anywhere] sm:text-[2.5rem]'
                        dangerouslySetInnerHTML={{ __html: title }}
                      />
                      <div className='absolute inset-0 -z-10 after:absolute after:inset-0 after:bg-[linear-gradient(180deg,rgba(0,0,0,0.60),transparent_32%,rgba(0,0,0,0.90))]'>
                        {isNonValidBannerImage(lead.first_image) ? (
                          <BlogPlaceholderImage
                            title={title}
                            className='absolute inset-0 object-cover object-[center_65%] transition-transform duration-700 ease-out group-hover:scale-[1.025]'
                            sizes='(min-width: 1280px) 680px, 95vw'
                          />
                        ) : (
                          <BlogImage
                            content={lead}
                            title={title}
                            image={lead.first_image}
                            className='absolute inset-0 object-cover object-[center_65%] transition-transform duration-700 ease-out group-hover:scale-[1.025]'
                            sizes='(min-width: 1280px) 680px, 95vw'
                          />
                        )}
                      </div>
                      {description && (
                        <p
                          className='line-clamp-2 max-w-prose text-sm leading-5 text-white/90'
                          dangerouslySetInnerHTML={{ __html: description }}
                        />
                      )}
                    </Link>
                    <div className='mt-auto p-3 sm:px-4'>
                      <div
                        role='group'
                        aria-label='Featured post byline and actions'
                        className='flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1'
                      >
                        <div className='min-w-0 text-gray-500 dark:text-gray-400'>
                          <UserInfoCardShowcase
                            authorID={lead.owner_account_id}
                            date={published}
                          />
                        </div>
                        <div className='flex shrink-0 items-center gap-3'>
                          <BlogActionBar
                            blogId={lead.blog_id}
                            blogURL={postHref}
                            size={17}
                            initialLikeCount={lead.like_count}
                          />
                          <Link
                            href={postHref}
                            className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 font-inter text-sm font-semibold text-brand-orange transition hover:opacity-80 ${focusRing}`}
                          >
                            Read post
                            <Icon name='RiArrowRight' size={16} />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                </PostCardGate>
              )}
              {communityContent}
              {primaryContent}
            </div>
          </section>
          <section
            aria-label='Featured events and discovery'
            className='min-w-0 space-y-5'
          >
            <Link
              href='/orbiter'
              prefetch={false}
              className='hidden items-center gap-2 rounded-[14px] bg-[#191b20] px-4 py-3.5 font-semibold text-white hover:bg-black dark:border dark:border-border-dark xl:flex'
            >
              <Orbit size={25} /> Orbiter{' '}
              <span className='ml-auto text-sm font-medium'>Latest briefs</span>
              <Icon name='RiArrowRight' size={18} />
            </Link>
            {featuredEvent && (
              <div data-layout='featured-event'>
                <LandingFeaturedEvent event={featuredEvent} />
              </div>
            )}
            {groupsContent}
            {secondaryContent}
          </section>
        </div>
      )}
      <FeaturedAuthorsStrip title='Live & hosts' variant='compact' />
    </section>
  );
}
