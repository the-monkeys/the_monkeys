import { notFound } from 'next/navigation';

import { publicTopicIndex, sameTopicSpelling } from '@/lib/publicTopics';
import { requestCache } from '@/lib/requestCache';
import { fetchPublicPosts } from '@/lib/seoCatalog';
import { fetchTopicCatalogStrict } from '@/lib/topicCatalog';
import { isTopicSenseSlug } from '@/lib/topicSenseMetadata';
import { type PublicTopicSense, topicSenseCandidates } from '@/lib/topicSenses';
import type { MetaBlog } from '@/services/blog/blogTypes';
import { topicToSlug } from '@/utils/topicUtils';

interface TopicPageData {
  catalog: Awaited<ReturnType<typeof fetchTopicCatalogStrict>>;
  topic: string | null;
  blogs: MetaBlog[];
  followTopic: string | null;
  senses?: PublicTopicSense[];
  sense?: PublicTopicSense;
}

// Metadata and body share one complete, anonymous catalogue result per request.
export const fetchTopicPage = requestCache(
  async (
    slug: string,
    categoryView = false,
    senseSlug: unknown = undefined
  ): Promise<TopicPageData> => {
    if (
      senseSlug !== undefined &&
      (categoryView || !isTopicSenseSlug(senseSlug))
    )
      notFound();
    const [catalog, posts] = await Promise.all([
      fetchTopicCatalogStrict(),
      fetchPublicPosts(),
    ]);
    const labels = Object.values(catalog.category).flatMap(
      (value) => value.Topics
    );
    let topic = publicTopicIndex(labels, posts).get(slug);
    if (categoryView) {
      const names = Object.keys(catalog.category).filter(
        (name) => topicToSlug(name) === slug
      );
      const name = names.length === 1 ? names[0] : null;
      const expanded = name
        ? publicTopicIndex(labels, posts, {
            [name]: catalog.category[name],
          }).get(slug)
        : undefined;
      topic =
        name && expanded && sameTopicSpelling(expanded.name, name)
          ? expanded
          : undefined;
    }
    const followTopic = categoryView
      ? null
      : labels.find((label) => label === topic?.name) ?? null;
    const senses =
      !categoryView && topic
        ? topicSenseCandidates(topic.name, topic.posts)
        : [];
    const sense = senses.find((candidate) => candidate.slug === senseSlug);
    if (senseSlug !== undefined && !sense) notFound();
    return {
      ...(senses.length ? { senses } : {}),
      ...(sense ? { sense } : {}),
      catalog,
      topic: topic?.name ?? null,
      blogs: sense?.posts ?? topic?.posts ?? [],
      followTopic,
    };
  }
);
