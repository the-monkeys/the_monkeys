import { publicTopicIndex, sameTopicSpelling } from '@/lib/publicTopics';
import { requestCache } from '@/lib/requestCache';
import { fetchPublicPosts } from '@/lib/seoCatalog';
import { fetchTopicCatalogStrict } from '@/lib/topicCatalog';
import { topicToSlug } from '@/utils/topicUtils';

// Metadata and body share one complete, anonymous catalogue result per request.
export const fetchTopicPage = requestCache(
  async (slug: string, categoryView = false) => {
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
    return {
      catalog,
      topic: topic?.name ?? null,
      blogs: topic?.posts ?? [],
      followTopic,
    };
  }
);
