import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import { sameTopicSpelling } from '@/lib/publicTopics';
import { MAX_TOPIC_SENSES } from '@/lib/topicSenseMetadata';
import type { MetaBlog } from '@/services/blog/blogTypes';

export interface PublicTopicSense {
  slug: string;
  label: string;
  category: string;
  posts: MetaBlog[];
}

// Call on the literal topic's matched posts, never a category union. Author tags
// remain authoritative; an assignment for another tag cannot widen membership.
export function topicSenseCandidates(
  topic: string,
  posts: MetaBlog[]
): PublicTopicSense[] {
  const candidates = new Map<string, PublicTopicSense>();
  const slugIdentities = new Map<string, string>();
  const identities = new Map<string, { slug: string; signature: string }>();
  const conflicts = new Set<string>();
  for (const post of normalizePublicPosts({ blogs: posts })) {
    for (const sense of post.topic_senses ?? []) {
      if (
        !post.tags.includes(sense.topic_label) ||
        !sameTopicSpelling(topic, sense.topic_label)
      )
        continue;
      const identity = JSON.stringify([sense.topic_id, sense.id]);
      const signature = JSON.stringify(sense);
      const slugIdentity = slugIdentities.get(sense.slug);
      if (slugIdentity && slugIdentity !== identity) conflicts.add(sense.slug);
      slugIdentities.set(sense.slug, identity);
      const prior = identities.get(identity);
      if (prior && prior.signature !== signature) {
        conflicts.add(prior.slug);
        conflicts.add(sense.slug);
      }
      identities.set(identity, { slug: sense.slug, signature });
      let candidate = candidates.get(sense.slug);
      if (
        candidate &&
        (candidate.label !== sense.label ||
          candidate.category !== sense.category)
      )
        conflicts.add(sense.slug);
      if (!candidate) {
        candidate = {
          slug: sense.slug,
          label: sense.label,
          category: sense.category,
          posts: [],
        };
        candidates.set(sense.slug, candidate);
      }
      if (!candidate.posts.some((p) => p.blog_id === post.blog_id))
        candidate.posts.push(post);
      if (candidates.size > MAX_TOPIC_SENSES) return [];
    }
  }
  return Array.from(candidates.values()).filter(
    (sense) => !conflicts.has(sense.slug)
  );
}

// Emit no extra URLs for synonyms with identical memberships or a whole-topic
// view. Explicit populated views still work without being multiplied in XML.
export function disambiguatingTopicSenses(
  topic: string,
  posts: MetaBlog[]
): PublicTopicSense[] {
  const candidates = topicSenseCandidates(topic, posts);
  if (candidates.length < 2) return [];
  const membership = (rows: MetaBlog[]) =>
    JSON.stringify(rows.map((p) => p.blog_id).sort());
  const root = membership(posts);
  const keys = candidates.map((sense) => membership(sense.posts));
  if (new Set(keys).size < 2) return [];
  const variants = candidates.filter(
    (_, index) =>
      keys[index] !== root &&
      keys.filter((key) => key === keys[index]).length === 1
  );
  return variants.length > 1 ? variants : [];
}
