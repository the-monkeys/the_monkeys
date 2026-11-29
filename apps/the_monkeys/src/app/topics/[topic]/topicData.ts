import { publicTopicIndex } from '@/lib/publicTopics';
import { requestCache } from '@/lib/requestCache';
import { fetchPublicPosts } from '@/lib/seoCatalog';
import { fetchTopicCatalogStrict } from '@/lib/topicCatalog';

// Request-scoped sharing keeps metadata, body, count and JSON-LD on one result.
// The public catalogue already traverses all pages and fails on incomplete reads.
export const fetchTopicPage = requestCache(async (slug: string) => {
  const [catalog, posts] = await Promise.all([
    fetchTopicCatalogStrict(),
    fetchPublicPosts(),
  ]);
  const labels = Object.values(catalog.category).flatMap(
    (value) => value.Topics
  );
  const topic = publicTopicIndex(labels, posts).get(slug);
  const followTopic = labels.find((label) => label === topic?.name) ?? null;
  return {
    catalog,
    topic: topic?.name ?? null,
    blogs: topic?.posts ?? [],
    followTopic,
  };
});
