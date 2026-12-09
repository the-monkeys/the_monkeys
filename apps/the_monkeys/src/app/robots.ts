import { MetadataRoute } from 'next';

import { baseUrl } from '@/constants/baseUrl';
import { fetchPublicCatalogPartitions } from '@/lib/seoCatalog';

const AI_BOTS = [
  'OAI-SearchBot',
  'GPTBot',
  'ChatGPT-User',
  'ClaudeBot',
  'PerplexityBot',
  'Google-Extended',
];

const PRIVATE_PATHS = [
  '/auth/',
  '/settings',
  '/notifications',
  '/library',
  '/activity',
  '/edit/',
  '/create',
  '/events/new',
  '/groups/new',
  '/*/edit',
  '/*/manage',
  '/groups/*/members',
  '/groups/*/requests',
  '/groups/invite/',
  '/cards/',
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const extraIndexes: string[] = [];
  const deadline = Date.now() + 30000;
  let after: string | undefined;
  do {
    if (Date.now() >= deadline)
      throw new Error('Sitemap manifest discovery timed out');
    const page = await fetchPublicCatalogPartitions(
      after,
      Math.max(1, deadline - Date.now())
    );
    if (Date.now() >= deadline)
      throw new Error('Sitemap manifest discovery timed out');
    if (after !== undefined) {
      extraIndexes.push(`${baseUrl}/sitemap.xml?after_partition=${after}`);
      extraIndexes.push(
        `${baseUrl}/topics/sitemap.xml?after_partition=${after}`
      );
    }
    after = page.nextPartition;
  } while (after !== undefined);
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: PRIVATE_PATHS,
      },
      ...AI_BOTS.map((userAgent) => ({
        userAgent,
        allow: '/',
        disallow: PRIVATE_PATHS,
      })),
    ],
    sitemap: [
      `${baseUrl}/sitemap.xml`,
      `${baseUrl}/topics/sitemap.xml`,
      `${baseUrl}/events/sitemap.xml`,
      `${baseUrl}/groups/sitemap.xml`,
      `${baseUrl}/discussions/sitemap.xml`,
      ...extraIndexes,
    ],
  };
}
