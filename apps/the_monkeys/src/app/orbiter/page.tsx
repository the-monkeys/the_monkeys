import { cache } from 'react';

import Link from 'next/link';

import Icon from '@/components/icon';
import { HomeTabs } from '@/components/landing/HomeTabs';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  fetchOrbiterHeadlines,
  isArticle,
  isIndexableStory,
  storyPath,
} from '@/lib/orbiterHeadlines';
import { canonicalPostTitleSlug } from '@/lib/postUrl';
import {
  SITE_URL,
  noIndexFollowRobots,
  normalizeSeoText,
  pageMetadata,
} from '@/lib/seo';
import { fetchOrbiterPosts } from '@/lib/seoCatalog';

import { OrbiterFeed } from './OrbiterFeed';
import { currentEditor } from './editor';

const url = SITE_URL + '/orbiter';
const stories = cache(() => fetchOrbiterPosts().catch(() => null));
const news = cache((q: string) =>
  fetchOrbiterHeadlines(q).catch(() => undefined)
);

type PageProps = { searchParams?: { q?: string | string[] } };

export async function generateMetadata({ searchParams }: PageProps) {
  const [posts, feed] = await Promise.all([
    stories(),
    searchParams?.q ? undefined : news(''),
  ]);
  const metadata = pageMetadata({
    title: 'Orbiter | Latest news and research briefs | Monkeys',
    description:
      'Follow world news, markets, technology and science on Orbiter. Read Monkeys briefs and browse recent headlines by topic or publisher.',
    path: '/orbiter',
  });
  // Headlines can push all the indexable briefs below the visible window.
  let hasBrief = Boolean(posts?.length || feed?.headlines.some(isArticle));
  if (!hasBrief && feed && feed.total > feed.headlines.length) {
    hasBrief = await fetchOrbiterHeadlines('', 1, undefined, '', '', true)
      .then((page) => page.headlines.some(isArticle))
      .catch(() => false);
  }
  if (searchParams?.q || !hasBrief) metadata.robots = noIndexFollowRobots;
  return metadata;
}

export default async function OrbiterPage({ searchParams }: PageProps) {
  const query =
    typeof searchParams?.q === 'string'
      ? searchParams.q.trim().slice(0, 120)
      : '';
  const [catalog, editor, headlines] = await Promise.all([
    stories(),
    currentEditor(),
    news(query),
  ]);
  const posts = query
    ? catalog?.filter((post) =>
        [
          post.title,
          post.seo_description,
          post.first_paragraph,
          ...post.tags,
        ].some(
          (field) =>
            field &&
            normalizeSeoText(field, 500)
              .toLowerCase()
              .includes(query.toLowerCase())
        )
      )
    : catalog;
  const links = [
    ...(headlines?.headlines
      .filter(isIndexableStory)
      .map((story) => SITE_URL + storyPath(story)) ?? []),
    ...(posts?.map(
      (p) =>
        `${SITE_URL}/blog/${canonicalPostTitleSlug(p.title, p.canonical_slug, p.blog_id)}-${p.blog_id}`
    ) ?? []),
  ];
  return (
    <>
      <HomeTabs current='Orbiter'>
        {editor && (
          <Link
            href='/orbiter/inbox'
            prefetch={false}
            className='mb-2 inline-flex items-center gap-2 py-1 text-sm font-medium text-gray-600 hover:underline dark:text-gray-300'
            aria-label='Editor inbox'
          >
            <Icon name='RiLock' size={14} />
            <span className='max-sm:sr-only'>Editor inbox</span>
            <Icon name='RiArrowRightUp' size={16} className='hidden sm:block' />
          </Link>
        )}
      </HomeTabs>
      {!query && (links.length || headlines?.headlines.length) ? (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Orbiter',
            url,
            mainEntity: links.length
              ? {
                  '@type': 'ItemList',
                  itemListElement: links.map((link, i) => ({
                    '@type': 'ListItem',
                    position: i + 1,
                    url: link,
                  })),
                }
              : undefined,
          }}
        />
      ) : null}
      <OrbiterFeed
        key={query}
        posts={posts ?? []}
        headlines={headlines}
        query={query}
        unavailable={!catalog}
      />
    </>
  );
}
