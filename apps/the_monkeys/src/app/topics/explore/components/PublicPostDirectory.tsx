import Link from 'next/link';

import { JsonLd } from '@/components/seo/JsonLd';
import { canonicalPostTitleSlug } from '@/lib/postUrl';
import {
  type PublicPostDirectoryPage,
  publicPostPagePath,
} from '@/lib/publicPostDirectory';
import { absoluteUrl } from '@/lib/seo';
import { purifyHTMLString } from '@/utils/purifyHTML';
import { Button } from '@the-monkeys/ui/atoms/button';

// Keep the archive expanded when returning to its first page.
const archivePagePath = (page: number, pagePath: string) =>
  page === 1 && pagePath === '/topics/explore'
    ? `${pagePath}?postsPage=1`
    : publicPostPagePath(page, pagePath);

export function PublicPostDirectory({
  directory,
  pagePath = '/topics/explore',
}: {
  directory: PublicPostDirectoryPage;
  pagePath?: string;
}) {
  const links = directory.posts.map((post) => ({
    post,
    href: `/blog/${canonicalPostTitleSlug(post.title, post.canonical_slug, post.blog_id)}-${post.blog_id}`,
  }));
  return (
    <section
      className='space-y-4 pb-6 pt-3'
      aria-labelledby='public-posts-heading'
    >
      <div className='flex flex-wrap items-baseline justify-between gap-2'>
        <h2
          id='public-posts-heading'
          className='scroll-mt-24 font-newsreader text-3xl font-medium'
        >
          Public posts
        </h2>
        <p className='text-sm opacity-60'>{directory.total} public posts</p>
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          '@id': `${absoluteUrl(directory.path)}#public-posts`,
          numberOfItems: links.length,
          itemListElement: links.map(({ post, href }, index) => ({
            '@type': 'ListItem',
            position: directory.start + index + 1,
            name: post.title,
            url: absoluteUrl(href),
          })),
        }}
      />
      {links.length ? (
        <ol
          start={directory.start + 1}
          className='divide-y divide-border'
          aria-label='Public posts'
        >
          {links.map(({ post, href }) => (
            <li key={post.blog_id} className='min-w-0 py-3'>
              <Link
                href={href}
                prefetch={false}
                className='flex min-h-11 min-w-0 max-w-full items-center justify-between gap-5 font-newsreader text-xl leading-snug hover:text-brand-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/50'
              >
                <span
                  className='min-w-0 break-words'
                  dangerouslySetInnerHTML={{
                    __html: purifyHTMLString(post.title),
                  }}
                />
                <span
                  aria-hidden='true'
                  className='shrink-0 text-base opacity-40'
                >
                  ↗
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p>No public posts yet.</p>
      )}
      {directory.pageCount > 1 && (
        <nav
          className='flex flex-wrap items-center gap-2'
          aria-label='Public post pages'
        >
          {directory.page > 1 && (
            <Button
              asChild
              variant='outline'
              size='sm'
              className='min-h-11 min-w-11'
            >
              <Link
                prefetch={false}
                href={archivePagePath(directory.page - 1, pagePath)}
              >
                Previous
              </Link>
            </Button>
          )}
          {directory.numbers.map((number) =>
            number === directory.page ? (
              <span
                key={number}
                aria-current='page'
                className='inline-flex min-h-11 min-w-11 items-center justify-center font-medium'
              >
                {number}
              </span>
            ) : (
              <Button
                key={number}
                asChild
                variant='outline'
                size='sm'
                className='min-h-11 min-w-11'
              >
                <Link
                  prefetch={false}
                  href={archivePagePath(number, pagePath)}
                  aria-label={`Public posts page ${number}`}
                >
                  {number}
                </Link>
              </Button>
            )
          )}
          {directory.page < directory.pageCount && (
            <Button
              asChild
              variant='outline'
              size='sm'
              className='min-h-11 min-w-11'
            >
              <Link
                prefetch={false}
                href={archivePagePath(directory.page + 1, pagePath)}
              >
                Next
              </Link>
            </Button>
          )}
          <p className='w-full text-sm opacity-80'>
            Page {directory.page} of {directory.pageCount}
          </p>
        </nav>
      )}
    </section>
  );
}
