import { afterEach, expect, it, vi } from 'vitest';

import { fetchOrbiterHeadlines, fetchOrbiterStory } from './orbiterHeadlines';
import { fetchOrbiterPosts } from './seoCatalog';
import { publicSitemapResponse } from './sitemapXml';

afterEach(() => vi.unstubAllGlobals());
const request = new Request('https://monkeys.com.co/sitemap.xml?static=1');

it('lets a cold gateway finish before server rendering gives up', async () => {
  vi.stubGlobal('window', undefined);
  const id = 'b'.repeat(24);
  // Simulate a response just inside the gateway's deadline without a real timer.
  vi.stubGlobal('AbortSignal', {
    timeout: (ms: number) => ({ aborted: ms <= 9000 }),
  });
  vi.stubGlobal('fetch', async (_url: string, { signal }: RequestInit) => {
    expect(signal?.aborted).toBe(false);
    return Response.json({
      story: { story_id: id, source_url: 'https://example.org/news' },
      headlines: [],
    });
  });
  const [story, feed] = await Promise.all([
    fetchOrbiterStory(id),
    fetchOrbiterHeadlines(),
  ]);
  expect(story?.story.story_id).toBe(id);
  expect(feed.total).toBe(0);
});

it('retries a timed-out story once and never retries a withdrawal', async () => {
  const id = 'c'.repeat(24);
  const timeout = new DOMException('deadline', 'TimeoutError');
  const get = vi
    .fn()
    .mockRejectedValueOnce(timeout)
    .mockResolvedValueOnce(
      Response.json({
        story: { story_id: id, source_url: 'https://example.org/news' },
      })
    )
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockResolvedValueOnce(new Response(null, { status: 410 }))
    .mockRejectedValue(timeout);
  vi.stubGlobal('fetch', get);
  expect((await fetchOrbiterStory(id))?.story.story_id).toBe(id);
  expect(get.mock.calls[1][1].signal).not.toBe(get.mock.calls[0][1].signal);
  expect(await fetchOrbiterStory(id)).toBeNull();
  expect(await fetchOrbiterStory(id)).toBeNull();
  expect(get).toHaveBeenCalledTimes(4);
  await expect(fetchOrbiterStory(id)).rejects.toBe(timeout);
  expect(get).toHaveBeenCalledTimes(6);
});

it('uses only the public headlines route and tolerates an older gateway', async () => {
  const h = {
    headline: 'Public headline',
    source_name: 'Publisher',
    source_url: 'https://example.org/news',
    source_published_at: '2026-12-23T01:30:00Z',
  };
  const get = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, status: 404 })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        headlines: [
          null,
          h,
          { ...h, source_url: 'javascript:alert(1)' },
          { ...h, source_published_at: 'invalid' },
        ],
      }),
    });
  vi.stubGlobal('fetch', get);
  expect(await fetchOrbiterHeadlines()).toEqual({ headlines: [], total: 0 });
  expect(await fetchOrbiterHeadlines()).toEqual({ headlines: [h], total: 1 });
  expect(
    get.mock.calls.every(
      ([url, opts]) =>
        url.endsWith('/orbiter/headlines?limit=12') &&
        opts.credentials === 'omit'
    )
  ).toBe(true);
});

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
it('includes substantive stories without indexing wire headlines or remote URLs', async () => {
  const story = {
    headline: 'Oil field',
    source_name: 'Daily',
    source_url: 'https://example.org/energy',
    source_published_at: '2026-12-24T05:00:00Z',
    reviewed_at: '2026-12-24T06:00:00Z',
    intro: 'A brief',
    is_substantive: true,
    seo_eligible: true,
    story_id: 'f'.repeat(24),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => ({
      ok: true,
      json: async () =>
        url.includes('index=1')
          ? {
              headlines: [
                story,
                { ...story, story_id: 'a'.repeat(24), is_substantive: false },
                { ...story, story_id: 'b'.repeat(24), seo_eligible: false },
                { ...story, story_id: 'c'.repeat(24), seo_eligible: undefined },
              ],
            }
          : { catalog_version: '1', blogs: [] },
    }))
  );
  const xml = await (await publicSitemapResponse(request, 'posts')).text();
  expect(xml).toContain(
    'https://monkeys.com.co/orbiter/oil-field-' + story.story_id
  );
  expect(xml).not.toContain('a'.repeat(24));
  expect(xml).not.toContain('b'.repeat(24));
  expect(xml).not.toContain('c'.repeat(24));
  expect(xml).not.toContain('example.org');
});
it('keeps existing static entries available if the selector is unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400 }));
  await expect(fetchOrbiterPosts()).rejects.toThrow();
  const result = await publicSitemapResponse(request, 'posts');
  expect(result.status).toBe(200);
  expect(await result.text()).toContain('/discussions</loc>');
});
