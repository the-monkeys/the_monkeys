import { cache } from 'react';

import { HomeTabs } from '@/components/landing/HomeTabs';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  fetchOrbiterHeadlines,
  isArticle,
  isIndexableStory,
  storyPath,
} from '@/lib/orbiterHeadlines';
import { SITE_URL, noIndexFollowRobots, pageMetadata } from '@/lib/seo';

import { OrbiterFeed } from './OrbiterFeed';

const url = SITE_URL + '/orbiter';
const news = cache((q: string) =>
  fetchOrbiterHeadlines(q).catch(() => undefined)
);

type PageProps = { searchParams?: { q?: string | string[] } };

export async function generateMetadata({ searchParams }: PageProps) {
  const feed = searchParams?.q ? undefined : await news('');
  const metadata = pageMetadata({
    title: 'Orbiter | Latest news and research briefs | Monkeys',
    description:
      'Follow world news, markets, technology and science on Orbiter. Read Monkeys briefs and browse recent headlines by topic or publisher.',
    path: '/orbiter',
  });
  // Only older gateways need a second lookup beyond the visible window.
  let hasBrief = feed?.has_briefs ?? feed?.headlines.some(isArticle);
  if (
    feed &&
    feed.has_briefs === undefined &&
    !hasBrief &&
    feed.total > feed.headlines.length
  ) {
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
  const headlines = await news(query);
  const links =
    headlines?.headlines
      .filter(isIndexableStory)
      .map((story) => SITE_URL + storyPath(story)) ?? [];
  return (
    <>
      <HomeTabs current='Orbiter' />
      {!query && headlines?.headlines.length ? (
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
      <OrbiterFeed key={query} headlines={headlines} query={query} />
    </>
  );
}
