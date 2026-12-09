import type { MetadataRoute } from 'next';

import { publicTopicIndex, sameTopicSpelling } from '@/lib/publicTopics';
import { SITE_URL } from '@/lib/seo';
import {
  disambiguatingTopicSenses,
  topicSenseCandidates,
} from '@/lib/topicSenses';
import type { MetaBlog } from '@/services/blog/blogTypes';
import type { GetAllCategoriesAPIResponse } from '@/services/category/categoryTypes';
import { topicToSlug } from '@/utils/topicUtils';

export function buildTopicSitemap(
  topics: string[],
  posts: MetaBlog[],
  categories?: GetAllCategoriesAPIResponse['category'],
  partitioned = false
): MetadataRoute.Sitemap {
  const paths = Array.from(publicTopicIndex(topics, posts))
    .filter(([, topic]) => topic.posts.length > 0)
    .flatMap(([slug, topic]) => [
      `/topics/${slug}`,
      ...(partitioned ? topicSenseCandidates : disambiguatingTopicSenses)(
        topic.name,
        topic.posts
      ).map((sense) => `/topics/${slug}?sense=${sense.slug}`),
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
