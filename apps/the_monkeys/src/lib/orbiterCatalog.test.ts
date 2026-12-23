import { afterEach, expect, it, vi } from 'vitest';

import { fetchOrbiterPosts } from './seoCatalog';
import { publicSitemapResponse } from './sitemapXml';

afterEach(() => vi.unstubAllGlobals());
const request = new Request('https://monkeys.com.co/sitemap.xml?static=1');

it('only lists the collection for approved public posts, never the inbox', async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      catalog_version: '1',
      blogs: [{ blog_id: 'private', title: 'Secret', audience: 'group_only' }],
    }),
  });
  vi.stubGlobal('fetch', fetchMock);
  expect(
    await (await publicSitemapResponse(request, 'posts')).text()
  ).not.toContain('/orbiter');
  expect(fetchMock.mock.calls[0][0]).toContain(
    '/blog/public-catalog?orbiter=1'
  );
  expect(fetchMock.mock.calls[0][1].cache).toBe('no-store');
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({
      catalog_version: '1',
      blogs: [{ blog_id: 'ok', title: 'Public' }],
    }),
  });
  const xml = await (await publicSitemapResponse(request, 'posts')).text();
  expect(xml).toContain('https://monkeys.com.co/orbiter</loc>');
  expect(xml).not.toContain('inbox');
});
it('keeps existing static entries available if the selector is unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400 }));
  await expect(fetchOrbiterPosts()).rejects.toThrow();
  const result = await publicSitemapResponse(request, 'posts');
  expect(result.status).toBe(200);
  expect(await result.text()).toContain('/discussions</loc>');
});
