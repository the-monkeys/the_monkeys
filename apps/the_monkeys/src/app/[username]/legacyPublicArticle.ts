import { canonicalPostTitleSlug } from '@/lib/postUrl';
import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import { requestCache } from '@/lib/requestCache';
import { fetchPublicPostById } from '@/lib/seoCatalog';

/** Called only after the profile service has definitively returned missing.
 * Resolve the historical root article ID against current anonymous eligibility;
 * never fetch a denied body, invent a new article URL, or displace a real profile.
 */
export const legacyPublicArticlePath = requestCache(
  async (root: string): Promise<string | null> => {
    const id = /^[^/\\?#]+-([a-z0-9]{1,64})$/i.exec(root)?.[1];
    if (!id) return null;
    const candidate = await fetchPublicPostById(id);
    const post = normalizePublicPosts({
      blogs: candidate ? [candidate] : [],
    }).find((post) => post.blog_id === id);
    return post
      ? `/blog/${canonicalPostTitleSlug(post.title, post.canonical_slug, post.blog_id)}-${post.blog_id}`
      : null;
  }
);
