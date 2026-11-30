import type { Metadata } from 'next';

import { canonicalPostTitleSlug } from '@/lib/postUrl';
import { isPublicContentSafe } from '@/lib/publicContentSafety';
import { publicTopicIndex } from '@/lib/publicTopics';
import {
  LEGAL_PUBLISHER_ID,
  MONKEYS_WEBSITE_ID,
  absoluteUrl,
  noIndexFollowRobots,
  pageMetadata,
} from '@/lib/seo';
import { MetaBlog } from '@/services/blog/blogTypes';
import { GetAllCategoriesAPIResponse } from '@/services/category/categoryTypes';
import { topicToSlug } from '@/utils/topicUtils';

export function findCatalogTopic(
  slug: string,
  catalog: GetAllCategoriesAPIResponse,
  posts: MetaBlog[] = []
): string | null {
  const topics = Object.values(catalog.category).flatMap(
    (category) => category.Topics
  );
  return publicTopicIndex(topics, posts).get(slug)?.name ?? null;
}

export function relatedTopicLinks(
  topic: string,
  posts: MetaBlog[],
  catalog: GetAllCategoriesAPIResponse
): Array<{ name: string; href: string }> {
  const catalogTopics = Object.values(catalog.category).flatMap(
    (category) => category.Topics
  );
  const registered = new Set(catalogTopics.map(topicToSlug));
  const publicPosts = posts.filter(isPublicContentSafe);
  // Use the same symbol-preserving destination lookup as the topic page.
  // A last-wins slug map can label the C++ destination as C# (or vice versa).
  const destinations = publicTopicIndex(catalogTopics, publicPosts);
  const current = topicToSlug(topic);
  const slugs = new Set(
    publicPosts.flatMap((post) => post.tags.map(topicToSlug))
  );
  return Array.from(slugs)
    .filter(
      (slug) =>
        slug &&
        slug !== current &&
        registered.has(slug) &&
        !!destinations.get(slug)?.posts.length
    )
    .slice(0, 6)
    .map((slug) => ({
      name: destinations.get(slug)!.name,
      href: `/topics/${slug}`,
    }));
}

export function buildTopicMetadata(
  topic: string,
  slug: string,
  posts: MetaBlog[],
  path = `/topics/${slug}`
): Metadata {
  posts = posts.filter(isPublicContentSafe);
  const countText = posts.length
    ? `Explore ${posts.length} public post${posts.length === 1 ? '' : 's'} about ${topic}`
    : `Explore public posts and community conversations about ${topic}`;
  const metadata = pageMetadata({
    title: `${topic} Posts and Community | Monkeys`,
    description: `${countText} on Monkeys. Discover ideas, authors, and related communities.`,
    path,
    keywords: [topic, `${topic} posts`, `${topic} community`],
  });
  return posts.length ? metadata : { ...metadata, robots: noIndexFollowRobots };
}

export function buildTopicJsonLd(
  topic: string,
  slug: string,
  posts: MetaBlog[],
  path = `/topics/${slug}`
) {
  posts = posts.filter(isPublicContentSafe);
  const url = absoluteUrl(path);
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${url}#collection`,
    name: `${topic} Posts and Community`,
    description: `Public posts and community conversations about ${topic} on Monkeys.`,
    url,
    isPartOf: { '@id': MONKEYS_WEBSITE_ID },
    publisher: { '@id': LEGAL_PUBLISHER_ID },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: posts.length,
      itemListElement: posts.map((post, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: post.title,
        url: absoluteUrl(
          `/blog/${canonicalPostTitleSlug(post.title, post.canonical_slug, post.blog_id)}-${post.blog_id}`
        ),
      })),
    },
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: absoluteUrl('/'),
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Topics',
          item: absoluteUrl('/topics/explore'),
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: topic,
          item: url,
        },
      ],
    },
  };
}
