import type { MetadataRoute } from 'next';

import { publicTopicIndex, sameTopicSpelling } from '@/lib/publicTopics';
import { SITE_URL } from '@/lib/seo';
import { fetchPublicPosts } from '@/lib/seoCatalog';
import { fetchTopicCatalogStrict } from '@/lib/topicCatalog';
import { disambiguatingTopicSenses } from '@/lib/topicSenses';
import type { MetaBlog } from '@/services/blog/blogTypes';
import type { GetAllCategoriesAPIResponse } from '@/services/category/categoryTypes';
import { topicToSlug } from '@/utils/topicUtils';

export const revalidate = 300;

export function buildTopicSitemap(
  topics: string[],
  posts: MetaBlog[],
  categories?: GetAllCategoriesAPIResponse['category']
): MetadataRoute.Sitemap {
  const paths = Array.from(publicTopicIndex(topics, posts))
    .filter(([, topic]) => topic.posts.length > 0)
    .flatMap(([slug, topic]) => [
      `/topics/${slug}`,
      ...disambiguatingTopicSenses(topic.name, topic.posts).map(
        (sense) => `/topics/${slug}?sense=${sense.slug}`
      ),
    ]);
  if (categories) {
    const index = publicTopicIndex(topics, posts, categories);
    for (const name of Object.keys(categories)) {
      const slug = topicToSlug(name);
      const topic = index.get(slug);
      const matches = Object.keys(categories).filter(
        (label) => topicToSlug(label) === slug
      );
      if (
        matches.length === 1 &&
        topic?.posts.length &&
        sameTopicSpelling(topic.name, name)
      )
        paths.push(`/topics/${slug}?view=category`);
    }
  }
  return paths.map((path) => ({
    url: SITE_URL + path,
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [catalog, posts] = await Promise.all([
    fetchTopicCatalogStrict(),
    fetchPublicPosts(),
  ]);
  const labels = Object.values(catalog.category).flatMap(
    (category) => category.Topics
  );
  return buildTopicSitemap(labels, posts, catalog.category);
}
