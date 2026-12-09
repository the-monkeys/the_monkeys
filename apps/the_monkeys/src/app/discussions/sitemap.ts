import type { MetadataRoute } from 'next';

import { loadPublicDiscussionIds } from '@/lib/discussionPageData';
import { discussionsSitemap } from '@/lib/discussionSeo';
import { SITE_URL } from '@/lib/seo';

export const revalidate = 0;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const ids = await loadPublicDiscussionIds();
  return discussionsSitemap(ids, SITE_URL);
}
