import { isPublicContentSafe } from '@/lib/publicContentSafety';
import type { Blog } from '@/services/blog/blogTypes';

// Gateway only supplies a URL for the exact citation already in the article.
// Move that paragraph into the byline in both SSR and the interactive reader.
export function orbiterBrief(blog: Blog) {
  const source = blog.orbiter_source;
  if (
    !source?.publisher ||
    blog.is_draft ||
    blog.audience !== 'public' ||
    !isPublicContentSafe(blog)
  )
    return;
  const { blocks } = blog.blog;
  const last = blocks.at(-1);
  const footer = last?.data?.text;
  const cited =
    source.url &&
    /^https?:\/\//i.test(source.url) &&
    last?.type === 'paragraph' &&
    typeof footer === 'string' &&
    footer.trim().startsWith('Source: ') &&
    footer.trim().endsWith(source.url);
  return {
    source: cited ? source : { ...source, url: undefined },
    document: cited ? { ...blog.blog, blocks: blocks.slice(0, -1) } : blog.blog,
  };
}
