import axiosInstance from '@/services/api/axiosInstance';
import axiosInstanceNoAuthV2 from '@/services/api/axiosInstanceNoAuthV2';
import axiosInstanceV2 from '@/services/api/axiosInstanceV2';
import { BlogPublicationScope } from '@/services/blog/blogPublication';
import { Blog } from '@/services/blog/blogTypes';

export type PublishBlogBody = BlogPublicationScope & {
  tags: string[];
  slug?: string;
};

export type ScheduleBlogBody = PublishBlogBody & {
  schedule_time: string;
  timezone: string;
};

export const publishBlog = (blogId: string, body: PublishBlogBody) =>
  axiosInstance
    .post(`/blog/publish/${encodeURIComponent(blogId)}`, body)
    .then((response) => response.data);

export const scheduleBlog = (blogId: string, body: ScheduleBlogBody) =>
  axiosInstanceV2
    .post(`/blog/${encodeURIComponent(blogId)}/schedule_blog`, body)
    .then((response) => response.data);

export const getPublishedBlog = (blogId: string) =>
  axiosInstanceNoAuthV2
    .get<Blog>(`/blog/${encodeURIComponent(blogId)}`)
    .then((response) => response.data);

/** Wait for the asynchronously created Publish grant, after content is saved. */
export async function waitForDraftPublication(blogId: string): Promise<void> {
  const deadline = Date.now() + 10000;
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      const response = await axiosInstanceV2.get(
        `/blog/${encodeURIComponent(blogId)}/publication-readiness`,
        { timeout: Math.max(1, Math.min(5000, deadline - Date.now())) }
      );
      if (response.status === 200 && response.data?.ready === true) return;
      if (response.status !== 202 || response.data?.ready !== false)
        throw new Error(
          'Could not confirm publishing access. Please try again.'
        );
    } catch (error) {
      // Backward compatibility: old gateways retain their existing publish checks.
      if (
        (error as { response?: { status?: number } })?.response?.status === 404
      )
        return;
      throw error;
    }
    if (attempt === 19 || Date.now() >= deadline)
      throw new Error(
        'Your draft is saved, but publishing access is still being prepared. Please try again shortly.'
      );
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
