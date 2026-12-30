import { useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BlogAudienceBadge } from '@/components/blog/BlogAudienceBadge';
import { PostCardGate } from '@/components/blog/PostCardGate';
import { BlogShareDialog } from '@/components/blog/actions/BlogShareDialog';
import { DeleteBlogDialog } from '@/components/blog/actions/DeleteBlogDialog';
import { EditBlogDialog } from '@/components/blog/actions/EditBlogDialog';
import {
  BlogDescription,
  BlogImage,
  BlogPlaceholderImage,
  BlogTitle,
} from '@/components/blog/getBlogContent';
import Icon from '@/components/icon';
import { UserInfoCardShowcase } from '@/components/user/userInfo';
import { LIVE_URL } from '@/constants/api';
import {
  BLOG_ROUTE,
  GROUPS_ROUTE,
  TOPIC_ROUTE,
} from '@/constants/routeConstants';
import { getRelativeTime } from '@/lib/utils';
import { MetaBlog } from '@/services/blog/blogTypes';
import { fromMetaBlog } from '@/utils/blogCardAdapters';
import { isNonValidBannerImage } from '@/utils/imageUtils';
import { purifyHTMLString } from '@/utils/purifyHTML';
import { topicToSlug } from '@/utils/topicUtils';

export const ProfileBlogCard = ({
  blog,
  isAuthenticated,
  modificationEnable = false,
  isDraft = false,
}: {
  blog: MetaBlog;
  isAuthenticated: boolean;
  modificationEnable: boolean;
  isDraft?: boolean;
}) => {
  const router = useRouter();

  const authorId = blog?.owner_account_id;
  const blogId = blog?.blog_id;
  const date = blog?.published_time ? getRelativeTime(blog.published_time) : '';
  const titleContent = purifyHTMLString(blog?.title);
  const descriptionContent = purifyHTMLString(blog?.first_paragraph);
  const imageContent = blog?.first_image;
  const [failedImage, setFailedImage] = useState<string>();

  const blogSlug = fromMetaBlog(blog).slug;
  const blogURL = `${BLOG_ROUTE}/${blogSlug}-${blogId}`;

  const showModificationOptions = isAuthenticated && modificationEnable;

  const handleEdit = (blogId: string) => {
    router.push(`/edit/${blogId}`);
  };

  return (
    <PostCardGate
      content={blog}
      target={{ kind: 'blog', id: blog.blog_id }}
      compact
      href={blogURL}
    >
      <div className='pb-4 border-b-1 border-border-light/60 dark:border-border-dark/60'>
        <article className='flex min-w-0 flex-col gap-3 min-[320px]:flex-row sm:gap-5'>
          <div className='relative aspect-[2/1] w-full shrink-0 self-start overflow-hidden rounded-lg bg-foreground-light/60 dark:bg-foreground-dark/60 min-[320px]:aspect-square min-[320px]:w-[26%] sm:aspect-[1.8] sm:w-[32%] lg:aspect-[2.2] lg:max-w-[300px]'>
            <Link href={blogURL} className='absolute inset-0'>
              {isNonValidBannerImage(imageContent) ||
              imageContent === failedImage ? (
                <BlogPlaceholderImage
                  title={titleContent}
                  className='h-full w-full object-cover object-center'
                />
              ) : (
                <BlogImage
                  content={blog}
                  title={titleContent}
                  image={imageContent}
                  onError={() => setFailedImage(imageContent)}
                  className='h-full w-full object-cover object-center'
                />
              )}
            </Link>
          </div>

          <div className='flex min-w-0 flex-1 flex-col gap-2 [overflow-wrap:anywhere]'>
            <div className='min-[320px]:pr-11'>
              {isDraft ? (
                <UserInfoCardShowcase authorID={authorId} date={date} isDraft />
              ) : (
                <div className='flex flex-wrap items-center gap-x-2 text-xs text-gray-600 dark:text-gray-400 sm:text-sm'>
                  {blog.tags?.[0] && (
                    <>
                      <Link
                        className='hover:underline'
                        href={`${TOPIC_ROUTE}/${topicToSlug(blog.tags[0])}`}
                      >
                        {blog.tags[0]}
                      </Link>
                      <span aria-hidden>·</span>
                    </>
                  )}
                  <span>{date}</span>
                </div>
              )}

              {(blog.group_slug || blog.audience === 'group_only') && (
                <div className='min-w-0 pt-2 flex flex-wrap items-center gap-2'>
                  {blog.group_slug && (
                    <Link
                      href={`${GROUPS_ROUTE}/${blog.group_slug}`}
                      className='max-w-full truncate rounded-full border border-border-light px-2.5 py-1 font-inter text-xs font-semibold capitalize transition-colors hover:border-brand-orange/40 hover:text-brand-orange dark:border-border-dark'
                    >
                      {blog.group_slug.replace(/-/g, ' ')}
                    </Link>
                  )}
                  {blog.audience === 'group_only' && <BlogAudienceBadge />}
                </div>
              )}

              {isDraft ? (
                <div className='w-full'>
                  <BlogTitle
                    className='pt-2 font-semibold text-[1.12rem] leading-[1.4] line-clamp-2'
                    title={titleContent || 'Untitled Post'}
                  />
                </div>
              ) : (
                <Link href={blogURL} className='w-full'>
                  <BlogTitle
                    className='pt-1 font-semibold text-[1.1rem] sm:text-2xl leading-tight hover:underline underline-offset-2 line-clamp-3 sm:line-clamp-2'
                    title={titleContent || 'Untitled Post'}
                  />
                </Link>
              )}

              {descriptionContent !== '' && (
                <BlogDescription
                  description={descriptionContent}
                  className='hidden pt-1 text-[0.94rem] sm:line-clamp-2 opacity-80'
                />
              )}
            </div>

            <div className='flex flex-wrap items-center gap-2'>
              {!isDraft && blog.audience !== 'group_only' && (
                <BlogShareDialog blogURL={`${LIVE_URL}${blogURL}`} size={16} />
              )}
              <div className='flex items-center gap-2'>
                {showModificationOptions && !isDraft && (
                  <EditBlogDialog blogId={blogId} />
                )}

                {showModificationOptions && isDraft && (
                  <button
                    onClick={() => handleEdit(blogId)}
                    className='p-1 flex items-center justify-center cursor-pointer opacity-80 hover:opacity-100'
                    title='Edit Draft'
                  >
                    <Icon name='RiEdit2' size={18} />
                  </button>
                )}

                {showModificationOptions && (
                  <DeleteBlogDialog blogId={blogId} isDraft={isDraft} />
                )}
              </div>
            </div>
          </div>
        </article>
      </div>
    </PostCardGate>
  );
};
