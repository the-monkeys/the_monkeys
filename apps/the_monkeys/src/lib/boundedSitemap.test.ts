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

it.each([
  ['/sitemap.xml', 'posts'],
  ['/sitemap.xml?static=1', 'posts'],
  ['/sitemap.xml?partition=10000', 'posts'],
  ['/sitemap.xml?after_partition=10000', 'posts'],
  ['/topics/sitemap.xml', 'topics'],
  ['/topics/sitemap.xml?partition=10000', 'topics'],
] as const)(
  'varies the CDN cache by the full query for %s',
  async (path, kind) => {
    catalog();
    const response = await publicSitemapResponse(
      new Request(`https://monkeys.com.co${path}`),
      kind
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('Netlify-Vary')).toBe('query');
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=300');
  }
);

it('keeps a cached manifest separate from its static and article leaves', async () => {
  catalog();
  const cache = new Map<string, Response>();
  let vary = '';
  async function throughCdn(path: string) {
    const url = new URL(path, 'https://monkeys.com.co');
    const key = url.pathname + (vary === 'query' ? url.search : '');
    if (!cache.has(key)) {
      const response = await publicSitemapResponse(new Request(url), 'posts');
      vary = response.headers.get('Netlify-Vary') ?? '';
      cache.set(key, response);
    }
    return cache.get(key)!.clone();
  }
  expect(await (await throughCdn('/sitemap.xml')).text()).toContain(
    '<sitemapindex'
  );
  expect(await (await throughCdn('/sitemap.xml?static=1')).text()).toContain(
    '<urlset'
  );
  expect(
    await (await throughCdn('/sitemap.xml?partition=10000')).text()
  ).toContain('/blog/ai-learning-a');
});

it('does not cache rejected selectors', async () => {
  const calls = catalog();
  const response = await publicSitemapResponse(
    new Request('https://monkeys.com.co/sitemap.xml?unexpected=1'),
    'posts'
  );
  expect(response.status).toBe(400);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(calls).toHaveLength(0);
});
