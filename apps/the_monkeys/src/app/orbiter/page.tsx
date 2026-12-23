import { cache } from 'react';

import Link from 'next/link';

import { HomeTabs } from '@/components/landing/HomeTabs';
import { JsonLd } from '@/components/seo/JsonLd';
import { canonicalPostTitleSlug } from '@/lib/postUrl';
import { SITE_URL } from '@/lib/seo';
import { fetchOrbiterPosts } from '@/lib/seoCatalog';

import { OrbiterFeed } from './OrbiterFeed';
import { currentEditor } from './editor';

const url = SITE_URL + '/orbiter';
const stories = cache(() => fetchOrbiterPosts().catch(() => null));

export async function generateMetadata() {
  const posts = await stories();
  return {
    title: 'Orbiter research desk',
    description:
      'Explore the latest research, news and analysis selected by Monkeys editors.',
    alternates: { canonical: url },
    robots: { index: Boolean(posts?.length), follow: true },
  };
}

export default async function OrbiterPage() {
  const [posts, editor] = await Promise.all([stories(), currentEditor()]);
  return (
    <>
      <HomeTabs current='Orbiter'>
        {editor && (
          <Link
            href='/orbiter/inbox'
            prefetch={false}
            className='pb-2 text-sm font-medium hover:underline'
          >
            Editor inbox ↗
          </Link>
        )}
      </HomeTabs>
      {posts?.length ? (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Orbiter',
            url,
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: posts.map((p, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: `${SITE_URL}/blog/${canonicalPostTitleSlug(p.title, p.canonical_slug, p.blog_id)}-${p.blog_id}`,
              })),
            },
          }}
        />
      ) : null}
      <OrbiterFeed posts={posts ?? []} unavailable={!posts} />
    </>
  );
}
