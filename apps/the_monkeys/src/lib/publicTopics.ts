import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import type { MetaBlog } from '@/services/blog/blogTypes';
import { topicToSlug } from '@/utils/topicUtils';

export type PublicTopic = { name: string; posts: MetaBlog[] };

// Only spelling variants (case, spaces and hyphens) are interchangeable.
// The URL slugger also removes symbols: C++, C# and C must not be merged.
const spelling = (name: string) =>
  name.trim().toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ');

/** One resolver for existing topic URLs and their public article membership. */
export function publicTopicIndex(topics: string[], posts: MetaBlog[]) {
  const index = new Map<string, PublicTopic>();
  for (const name of topics) {
    const slug = topicToSlug(name);
    if (slug && !index.has(slug)) index.set(slug, { name, posts: [] });
  }
  for (const post of normalizePublicPosts({ blogs: posts })) {
    for (const tag of post.tags) {
      const slug = topicToSlug(tag);
      if (!slug) continue;
      let topic = index.get(slug);
      if (!topic) {
        topic = { name: tag.trim(), posts: [] };
        index.set(slug, topic);
      }
      if (spelling(topic.name) !== spelling(tag)) continue;
      if (!topic.posts.some((entry) => entry.blog_id === post.blog_id)) {
        topic.posts.push(post);
      }
    }
  }
  return index;
}
