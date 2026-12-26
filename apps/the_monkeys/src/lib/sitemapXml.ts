import type { MetadataRoute } from 'next';

import { buildMainSitemap } from '@/app/sitemap';
import { buildTopicSitemap } from '@/app/topics/sitemap';
import {
  briefDate,
  fetchOrbiterHeadlines,
  isIndexableStory,
  storyPath,
} from '@/lib/orbiterHeadlines';
import { nsfwSeoEnabled } from '@/lib/searchCrawler';
import { SITE_URL } from '@/lib/seo';
import {
  fetchOrbiterPosts,
  fetchPublicCatalogPartition,
  fetchPublicCatalogPartitions,
  isCatalogPartition,
} from '@/lib/seoCatalog';
import { fetchTopicCatalogStrict } from '@/lib/topicCatalog';
import { Buffer } from 'node:buffer';

const XML_NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const escapeXml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&apos;',
      })[character]!
  );

function xmlResponse(
  kind: 'sitemapindex' | 'urlset',
  items: string[]
): Response {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><${kind} xmlns="${XML_NS}">${items.join('')}</${kind}>`;
  if (items.length > 50000 || Buffer.byteLength(xml, 'utf8') > 50 * 1024 * 1024)
    throw new Error('Sitemap exceeds XML protocol bounds');
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'Netlify-Vary': 'query',
    },
  });
}

export function sitemapUrlsResponse(entries: MetadataRoute.Sitemap): Response {
  const unique = new Map(entries.map((entry) => [entry.url, entry]));
  return xmlResponse(
    'urlset',
    Array.from(unique.values(), (entry) => {
      const modified =
        entry.lastModified instanceof Date
          ? entry.lastModified.toISOString()
          : entry.lastModified;
      return `<url><loc>${escapeXml(entry.url)}</loc>${modified ? `<lastmod>${escapeXml(modified)}</lastmod>` : ''}${entry.changeFrequency ? `<changefreq>${entry.changeFrequency}</changefreq>` : ''}${entry.priority !== undefined ? `<priority>${entry.priority}</priority>` : ''}</url>`;
    })
  );
}

/** Each index reads one bounded manifest page; each leaf reads one partition. */
export async function publicSitemapResponse(
  request: Request,
  kind: 'posts' | 'topics'
): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const partition = query.get('partition');
  const after = query.get('after_partition');
  const staticPage = query.get('static');
  if (
    Array.from(query.keys()).some(
      (key) => !['partition', 'after_partition', 'static'].includes(key)
    ) ||
    Array.from(query.keys()).some((key) => query.getAll(key).length !== 1) ||
    (partition !== null && !isCatalogPartition(partition)) ||
    (after !== null && !isCatalogPartition(after)) ||
    (staticPage !== null && (kind !== 'posts' || staticPage !== '1')) ||
    [partition, after, staticPage].filter((value) => value !== null).length > 1
  )
    return new Response('Invalid sitemap selector', {
      status: 400,
      headers: { 'Cache-Control': 'no-store' },
    });
  try {
    if (staticPage) {
      const urls = buildMainSitemap([]);
      const [briefs, news] = await Promise.all([
        fetchOrbiterPosts().catch(() => []),
        fetchOrbiterHeadlines('', 0, undefined, '', '', true).catch(() => null),
      ]);
      const articles = news?.headlines.filter(isIndexableStory) ?? [];
      if (briefs.length || news?.headlines.length)
        urls.push({
          url: SITE_URL + '/orbiter',
          changeFrequency: 'hourly',
          priority: 0.8,
        });
      for (const story of articles) {
        urls.push({
          url: SITE_URL + storyPath(story),
          lastModified: briefDate(story),
        });
      }
      return sitemapUrlsResponse(urls);
    }
    if (partition !== null) {
      const { posts, restricted } = await fetchPublicCatalogPartition(
        partition,
        kind === 'posts' && nsfwSeoEnabled()
      );
      if (kind === 'posts') {
        const staticUrls = new Set(
          buildMainSitemap([]).map((entry) => entry.url)
        );
        return sitemapUrlsResponse(
          buildMainSitemap(posts, restricted).filter(
            (entry) => !staticUrls.has(entry.url)
          )
        );
      }
      const catalog = await fetchTopicCatalogStrict();
      const labels = Object.values(catalog.category).flatMap(
        (category) => category.Topics
      );
      return sitemapUrlsResponse(
        buildTopicSitemap(labels, posts, catalog.category, true)
      );
    }
    const { partitions } = await fetchPublicCatalogPartitions(
      after ?? undefined
    );
    const path = kind === 'posts' ? '/sitemap.xml' : '/topics/sitemap.xml';
    const urls = partitions.map(
      (value) => `${SITE_URL}${path}?partition=${value}`
    );
    if (kind === 'posts' && after === null)
      urls.unshift(`${SITE_URL}${path}?static=1`);
    return xmlResponse(
      'sitemapindex',
      urls.map((url) => `<sitemap><loc>${escapeXml(url)}</loc></sitemap>`)
    );
  } catch {
    return new Response('Public sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' },
    });
  }
}
