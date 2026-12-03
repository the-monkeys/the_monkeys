import { API_URL_V2 } from '@/constants/api';
import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import type { MetaBlog } from '@/services/blog/blogTypes';

export const TOPIC_PAGE_SIZE = 24;
export class InvalidTopicCursorError extends Error {}
export async function fetchPublicTopicPage(
  tags: string[],
  sense?: string,
  cursor?: string,
  slug?: string
): Promise<{ posts: MetaBlog[]; nextCursor?: string; topic?: string }> {
  const query = new URLSearchParams({ limit: String(TOPIC_PAGE_SIZE) });
  tags.forEach((tag) => query.append('tag', tag));
  if (sense) query.set('sense', sense);
  if (cursor) query.set('cursor', cursor);
  if (slug) query.set('slug', slug);
  const useBody = query.toString().length > 4096;
  if (useBody) query.delete('tag');
  const origin = (API_URL_V2 || 'https://monkeys.com.co/api/v2').replace(
    /\/$/,
    ''
  );
  const response = await fetch(`${origin}/blog/topic-feed?${query}`, {
    cache: 'no-store',
    ...(useBody ? { method: 'POST', body: JSON.stringify({ tags }) } : {}),
    headers: { 'Content-Type': 'application/json' },
  });
  if (response.status === 400 && cursor)
    throw new InvalidTopicCursorError('Invalid topic continuation');
  if (!response.ok)
    throw new Error(
      `Public topic page request failed with status ${response.status}`
    );
  const data = await response.json();
  if (
    !data ||
    data.topic_page_version !== '1' ||
    !Array.isArray(data.blogs) ||
    data.blogs.length > TOPIC_PAGE_SIZE ||
    (data.next_cursor !== undefined &&
      (typeof data.next_cursor !== 'string' ||
        !/^[A-Za-z0-9_-]{1,2048}$/.test(data.next_cursor) ||
        data.next_cursor === cursor))
  ) {
    throw new Error('Public topic pagination is unavailable');
  }
  const ids = new Set<string>();
  for (const post of data.blogs) {
    if (
      !post ||
      typeof post.blog_id !== 'string' ||
      !post.blog_id.trim() ||
      ids.has(post.blog_id)
    )
      throw new Error('Invalid public topic page');
    ids.add(post.blog_id);
  }
  return {
    posts: normalizePublicPosts(data),
    ...(typeof data.topic_label === 'string'
      ? { topic: data.topic_label }
      : {}),
    ...(data.next_cursor ? { nextCursor: data.next_cursor } : {}),
  };
}
