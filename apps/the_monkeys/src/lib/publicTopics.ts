import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import type { MetaBlog } from '@/services/blog/blogTypes';
import type { GetAllCategoriesAPIResponse } from '@/services/category/categoryTypes';
import { topicToSlug } from '@/utils/topicUtils';

export type PublicTopic = { name: string; posts: MetaBlog[] };

// Only spelling variants are interchangeable. Symbol-distinct identities and
// qualified meanings (AI Models / Fashion Models) must never be inferred away.
const spelling = (name: string) =>
  name.trim().toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ');
export const sameTopicSpelling = (left: string, right: string) =>
  spelling(left) === spelling(right);

/** Existing topic URLs; optional categories add only declared, one-level membership. */
export function publicTopicIndex(
  topics: string[],
  posts: MetaBlog[],
  categories?: GetAllCategoriesAPIResponse['category']
) {
  const eligible = normalizePublicPosts({ blogs: posts });
  const index = new Map<string, PublicTopic>();
  for (const name of topics) {
    const slug = topicToSlug(name);
    if (slug && !index.has(slug)) index.set(slug, { name, posts: [] });
  }
  for (const post of eligible) {
    for (const tag of post.tags) {
      const slug = topicToSlug(tag);
      if (!slug) continue;
      let topic = index.get(slug);
      if (!topic) {
        topic = { name: tag.trim(), posts: [] };
        index.set(slug, topic);
      }
      if (!sameTopicSpelling(topic.name, tag)) continue;
      if (!topic.posts.some((entry) => entry.blog_id === post.blog_id)) {
        topic.posts.push(post);
      }
    }
  }
  for (const [name, category] of Object.entries(categories ?? {})) {
    const slug = topicToSlug(name);
    const existing = index.get(slug);
    if (!slug || (existing && !sameTopicSpelling(existing.name, name)))
      continue;
    // Match original tags, not previously expanded categories: no recursion,
    // ontology guesses, author-tag rewriting or cross-sense synonym expansion.
    const members = new Set([name, ...category.Topics].map(spelling));
    const ids = new Set(existing?.posts.map((post) => post.blog_id));
    const added = new Set<string>();
    const selected = eligible.filter((post) => {
      if (added.has(post.blog_id)) return false;
      if (
        !ids.has(post.blog_id) &&
        !post.tags.some((tag) => members.has(spelling(tag)))
      )
        return false;
      added.add(post.blog_id);
      return true;
    });
    if (selected.length)
      index.set(slug, { name: existing?.name ?? name, posts: selected });
  }
  return index;
}

/** A public UI projection; the PostgreSQL taxonomy and follow labels are untouched. */
export function activePublicTopicCatalog(
  catalog: GetAllCategoriesAPIResponse,
  posts: MetaBlog[]
): GetAllCategoriesAPIResponse {
  const labels = Object.values(catalog.category).flatMap(
    (value) => value.Topics
  );
  const index = publicTopicIndex(labels, posts);
  return {
    category: Object.fromEntries(
      Object.entries(catalog.category).flatMap(([name, category]) => {
        const Topics = category.Topics.filter((label) => {
          const topic = index.get(topicToSlug(label));
          return !!topic?.posts.length && sameTopicSpelling(topic.name, label);
        });
        return Topics.length ? [[name, { Topics }]] : [];
      })
    ),
  };
}
