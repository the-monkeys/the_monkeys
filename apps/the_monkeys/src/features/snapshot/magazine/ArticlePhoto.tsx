import { useState } from 'react';

import useGetPublishedBlogByUsername from '@/hooks/blog/useGetPublishedBlogByUsername';
import useGetPublishedBlogDetailByBlogId from '@/hooks/blog/useGetPublishedBlogDetailByBlogId';
import { isPublicContentSafe } from '@/lib/publicContentSafety';

import { extractBlogImages } from '../adapters/fromBlog';

export function ArticlePhoto({
  username,
  owner,
  select,
}: {
  username: string;
  owner: string;
  select: (url: string) => void;
}) {
  const [id, setId] = useState('');
  const { blogs, isLoading, isError } = useGetPublishedBlogByUsername({
    username,
    limit: 30,
    offset: 0,
  });
  const choices = (blogs?.blogs ?? []).filter(
    (post) => post.owner_account_id === owner && isPublicContentSafe(post)
  );
  const selected = choices.find((post) => post.blog_id === id);
  const detail = useGetPublishedBlogDetailByBlogId(selected?.blog_id);
  const blog = detail.blog;
  const photos =
    selected &&
    detail.isFresh &&
    !detail.isError &&
    blog?.blog_id === id &&
    !blog.is_draft &&
    blog.owner_account_id === owner
      ? extractBlogImages(blog)
      : [];
  if (isLoading) return <p role='status'>Loading articles…</p>;
  if (isError) return <p role='alert'>Your articles could not be loaded.</p>;
  if (!choices.length) return <p>No available published articles.</p>;
  return (
    <div className='mt-3 space-y-3'>
      <select
        aria-label='Your articles'
        className='w-full rounded-lg border bg-transparent p-2 dark:[&>option]:bg-black'
        value={id}
        onChange={(e) => setId(e.target.value)}
      >
        <option value=''>Choose a published article</option>
        {choices.map((item) => (
          <option key={item.blog_id} value={item.blog_id}>
            {item.title}
          </option>
        ))}
      </select>
      {selected && !photos.length && (
        <p>
          {detail.isLoading
            ? 'Loading photos…'
            : 'No available images in this article.'}
        </p>
      )}
      <div className='flex flex-wrap gap-2'>
        {photos.map((url, i) => (
          <button key={url} onClick={() => select(url)} className='text-xs'>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt=''
              loading='lazy'
              className='mb-1 h-16 w-16 rounded-md object-cover'
            />
            Photo {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
