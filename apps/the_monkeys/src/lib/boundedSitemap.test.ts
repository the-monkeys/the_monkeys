import robots from '@/app/robots';
import { afterEach, expect, it, vi } from 'vitest';

import { publicSitemapResponse, sitemapUrlsResponse } from './sitemapXml';

vi.mock('@/lib/topicCatalog', () => ({
  fetchTopicCatalogStrict: async () => ({
    category: { Technology: { Topics: ['Model'] } },
  }),
}));
const sense = {
  id: 'model-ai',
  topic_id: 1,
  topic_label: 'Model',
  slug: 'ai-model',
  label: 'AI models',
  category: 'Technology',
};
afterEach(() => vi.unstubAllGlobals());
function catalog() {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      calls.push(String(url));
      const params = new URL(url).searchParams;
      const body = params.has('partitions')
        ? params.has('after_partition')
          ? { catalog_version: '1', partitions: ['10001'] }
          : {
              catalog_version: '1',
              partitions: ['10000'],
              next_partition: '10000',
            }
        : {
            catalog_version: '1',
            blogs: [
              {
                blog_id: 'a',
                title: 'AI & learning',
                tags: ['Model'],
                topic_senses: [sense],
              },
            ],
          };
      return { ok: true, status: 200, json: async () => body };
    })
  );
  return calls;
}
it('keeps submitted sitemap paths as indexes and fetches no post rows for the index', async () => {
  const calls = catalog();
  const result = await publicSitemapResponse(
    new Request('https://monkeys.com.co/sitemap.xml'),
    'posts'
  );
  const xml = await result.text();
  expect(result.status).toBe(200);
  expect(xml).toContain('<sitemapindex');
  expect(xml).toContain('https://monkeys.com.co/sitemap.xml?partition=10000');
  expect(xml).toContain('https://monkeys.com.co/sitemap.xml?static=1');
  expect(xml).not.toContain('after_partition');
  expect(calls).toHaveLength(1);
  expect(calls[0]).toContain('partitions=1');
});
it('fetches only one leaf partition and emits escaped canonical post URLs', async () => {
  const calls = catalog();
  const result = await publicSitemapResponse(
    new Request('https://monkeys.com.co/sitemap.xml?partition=10000'),
    'posts'
  );
  expect(await result.text()).toContain(
    'https://monkeys.com.co/blog/ai-learning-a'
  );
  expect(calls).toHaveLength(1);
  expect(calls[0]).toContain('partition=10000');
  expect(calls[0]).not.toContain('partitions=1');
});
it('keeps populated verified meanings discoverable when their posts fall in different partitions', async () => {
  catalog();
  const result = await publicSitemapResponse(
    new Request('https://monkeys.com.co/topics/sitemap.xml?partition=10000'),
    'topics'
  );
  const xml = await result.text();
  expect(xml).toContain('/topics/model</loc>');
  expect(xml).toContain('/topics/model?sense=ai-model</loc>');
  expect(xml).toContain('/topics/technology?view=category</loc>');
});
it('advertises each independent index page through robots without nested sitemap indexes', async () => {
  const calls = catalog();
  const result = await robots();
  expect(result.sitemap).toContain(
    'https://monkeys.com.co/sitemap.xml?after_partition=10000'
  );
  expect(result.sitemap).toContain(
    'https://monkeys.com.co/topics/sitemap.xml?after_partition=10000'
  );
  expect(calls).toHaveLength(2);
  expect(calls.every((url) => url.includes('partitions=1'))).toBe(true);
});
it('fails visibly for unavailable catalogs instead of returning a successful partial sitemap', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
  expect(
    (
      await publicSitemapResponse(
        new Request('https://monkeys.com.co/sitemap.xml'),
        'posts'
      )
    ).status
  ).toBe(503);
});
it('rejects invalid partition selectors without fetching metadata', async () => {
  const calls = catalog();
  expect(
    (
      await publicSitemapResponse(
        new Request('https://monkeys.com.co/sitemap.xml?partition=../1'),
        'posts'
      )
    ).status
  ).toBe(400);
  expect(calls).toHaveLength(0);
});

it('escapes URL query separators and refuses excessive URL sets without truncation', async () => {
  const response = sitemapUrlsResponse([
    { url: 'https://monkeys.com.co/topics/model?sense=ai&view=all' },
  ]);
  expect(await response.text()).toContain('?sense=ai&amp;view=all</loc>');
  expect(() =>
    sitemapUrlsResponse(
      Array.from({ length: 50001 }, (_, i) => ({
        url: `https://monkeys.com.co/blog/post-${i}`,
      }))
    )
  ).toThrow(/bounds/);
});
