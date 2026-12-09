import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import type { MetaBlog } from '@/services/blog/blogTypes';

export const PUBLIC_POSTS_PER_PAGE = 24;

export function publicPostPageNumber(value: unknown): number | null {
  if (value === undefined) return 1;
  return typeof value === 'string' && /^[1-9]\d{0,5}$/.test(value)
    ? Number(value)
    : null;
}

export function publicPostPagePath(
  page: number,
  basePath = '/topics/explore'
): string {
  return page === 1 ? basePath : `${basePath}?postsPage=${page}`;
}

/** No membership, tags or account are required for a public article's path. */
export function publicPostDirectory(
  posts: MetaBlog[],
  page: number,
  basePath = '/topics/explore'
) {
  const seen = new Set<string>();
  const eligible = normalizePublicPosts({ blogs: posts }).filter((post) => {
    if (seen.has(post.blog_id)) return false;
    seen.add(post.blog_id);
    return true;
  });
  const pageCount = Math.max(
    1,
    Math.ceil(eligible.length / PUBLIC_POSTS_PER_PAGE)
  );
  if (!Number.isSafeInteger(page) || page < 1 || page > pageCount) return null;
  const start = (page - 1) * PUBLIC_POSTS_PER_PAGE;
  // Current small catalogues expose every continuation directly. Keep navigation
  // bounded for larger catalogues; adjacent links still reach every page.
  const numbers =
    pageCount <= 20
      ? Array.from({ length: pageCount }, (_, index) => index + 1)
      : Array.from(
          new Set([1, pageCount, page - 2, page - 1, page, page + 1, page + 2])
        )
          .filter((number) => number >= 1 && number <= pageCount)
          .sort((a, b) => a - b);
  return {
    page,
    pageCount,
    total: eligible.length,
    start,
    posts: eligible.slice(start, start + PUBLIC_POSTS_PER_PAGE),
    path: publicPostPagePath(page, basePath),
    numbers,
  };
}

export type PublicPostDirectoryPage = NonNullable<
  ReturnType<typeof publicPostDirectory>
>;
