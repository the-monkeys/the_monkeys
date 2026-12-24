import Link from 'next/link';

import { UserInfoCardBlogPage } from '@/components/user/userInfo';
import { normalizeSeoText } from '@/lib/seo';
import type { Blog } from '@/services/blog/blogTypes';
import { RiArrowRightUpLine } from 'react-icons/ri';

import { BlogScopeLine } from './BlogScopeLine';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

function DateLabel({ value }: { value: string | null }) {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  return <time dateTime={value}>{dateFormat.format(new Date(value))}</time>;
}

export function OrbiterHeader({
  blog,
  source,
}: {
  blog: Blog;
  source: NonNullable<Blog['orbiter_source']>;
}) {
  return (
    <header className='mx-auto max-w-3xl px-1 pt-5 font-dm_sans'>
      <div className='flex items-center gap-3'>
        <Link
          href='/orbiter'
          className='text-2xl font-bold tracking-tight hover:underline'
        >
          Orbiter
        </Link>
        <span className='h-px flex-1 bg-border-light dark:bg-border-dark' />
        <span className='text-xs font-semibold uppercase tracking-[.14em] text-[#bc3928] dark:text-[#ff8d7e]'>
          Research brief
        </span>
      </div>
      <BlogScopeLine groupSlug={blog.group_slug} audience={blog.audience} />
      <h1 className='my-6 text-balance break-words font-newsreader text-[34px] font-semibold leading-[1.08] tracking-tight sm:text-5xl md:text-[54px]'>
        {normalizeSeoText(blog.blog.blocks[0]?.data?.text || '', 500) ||
          'Untitled Post'}
      </h1>
      <div className='flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-y border-border-light py-4 dark:border-border-dark'>
        <div className='min-w-0 border-l-[3px] border-brand-orange pl-3 [overflow-wrap:anywhere]'>
          <div className='text-xs font-semibold uppercase tracking-widest opacity-70'>
            Original source
          </div>
          <div className='my-0.5 text-lg font-bold'>
            {source.url ? (
              <a
                className='underline-offset-4 hover:underline'
                href={source.url}
                target='_blank'
                rel='noopener noreferrer'
              >
                {source.publisher}
                <RiArrowRightUpLine className='ml-1 inline' aria-hidden />
              </a>
            ) : (
              source.publisher
            )}
          </div>
          <div className='flex flex-wrap gap-x-3 text-sm opacity-80'>
            {source.author && <span>By {source.author}</span>}
            <DateLabel value={source.published_at} />
          </div>
        </div>
        <div className='min-w-0 text-sm'>
          <div className='mb-1 flex flex-wrap items-center gap-x-1'>
            Brief <UserInfoCardBlogPage id={blog.owner_account_id} />
          </div>
          <span className='opacity-75'>
            <DateLabel value={blog.published_time} />
          </span>
        </div>
      </div>
    </header>
  );
}
