// @vitest-environment node
import type { NextRequest } from 'next/server';

import { GET } from '@/app/api/snapshot/tweet/[id]/route';
import { afterEach, describe, expect, it, vi } from 'vitest';

const id = '463440424141459456';
const url = 'https://x.com/Interior/status/' + id;
const embed = {
  url,
  author_name: 'Interior',
  author_url: 'https://x.com/Interior',
  html: `<blockquote class="twitter-tweet"><p lang="en">Sky &amp; earth<br><a href="https://t.co/xyz">#nature</a> 🌄<img src="x" onerror="bad()"></p>&mdash; Interior (@Interior) <a href="${url}?ref_src=twsrc%5Etfw">May 5, 2014</a></blockquote><script>bad()</script>`,
};
const get = (value = id) => GET({} as NextRequest, { params: { id: value } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('X screenshot lookup', () => {
  it('recovers from syndication 403 using the public X embed and returns only text data', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(Response.json(embed));
    vi.stubGlobal('fetch', fetch);
    const result = await get();
    expect(result.status).toBe(200);
    const target = new URL(fetch.mock.calls[1][0]);
    expect(target.origin + target.pathname).toBe(
      'https://publish.x.com/oembed'
    );
    expect(target.searchParams.get('url')).toBe('https://x.com/i/status/' + id);
    expect(target.searchParams.get('omit_script')).toBe('1');
    expect(result.headers.get('cache-control')).toContain('private');
    expect(await result.json()).toEqual({
      id_str: id,
      text: 'Sky & earth\n#nature 🌄',
      created_at: 'May 5, 2014',
      user: {
        name: 'Interior',
        screen_name: 'Interior',
        profile_image_url_https: '',
      },
      source: 'oembed',
    });
  });

  it('keeps full media, counts and avatars when available without another request', async () => {
    const post = {
      id_str: id,
      full_text: 'Earth',
      user: {
        name: 'Interior',
        screen_name: 'Interior',
        profile_image_url_https: 'https://pbs.twimg.com/a',
      },
      mediaDetails: [{ type: 'video' }],
      favorites_count: 0,
    };
    const fetch = vi.fn().mockResolvedValue(Response.json(post));
    vi.stubGlobal('fetch', fetch);
    expect(await (await get()).json()).toMatchObject({
      ...post,
      text: 'Earth',
      favorite_count: 0,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not try another source for a missing post or malformed ID', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetch);
    expect((await get('../12345')).status).toBe(400);
    expect((await get()).status).toBe(404);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    {},
    { ...embed, url: url + '0' },
    { ...embed, author_url: 'https://invalid.example/Interior' },
    { ...embed, html: '<script>wrong()</script>' },
  ])('fails closed when public embed data is unusable', async (data) => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 403 }))
        .mockResolvedValueOnce(Response.json(data))
    );
    const result = await get();
    expect(result.status).toBe(502);
    expect((await result.json()).error).toMatch(/public X post/i);
  });

  it('keeps restricted posts unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 403 }))
        .mockResolvedValueOnce(new Response(null, { status: 404 }))
    );
    expect((await get()).status).toBe(404);
  });
});
