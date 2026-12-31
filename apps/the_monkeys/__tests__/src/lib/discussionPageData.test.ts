import {
  loadDiscussion,
  loadPublicDiscussionIds,
  loadSiteDiscussions,
} from '@/lib/discussionPageData';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ url: 'http://api.test' }));

vi.mock('@/constants/api', () => ({
  get API_URL() {
    return api.url;
  },
  get API_URL_V2() {
    return api.url;
  },
  WSS_URL: '',
  WSS_URL_V2: '',
  LIVE_URL: '',
  FRN_URL: '',
}));

const publicPost = {
  public_id: 'abc',
  body: 'Hello',
  status: 'visible',
  author_username: 'dave',
  author_gone: false,
  group_slug: '',
  reply_count: 0,
  like_count: 0,
  liked: false,
};

describe('discussionPageData', () => {
  beforeEach(() => {
    api.url = 'http://api.test';
    vi.stubGlobal('fetch', vi.fn());
  });

  it('requests a later reply only on its own discussion and ignores invalid targets', async () => {
    vi.mocked(fetch).mockImplementation(
      async () => new Response(JSON.stringify(publicPost))
    );
    await loadDiscussion('abc', 'session=1', 'r101');
    await loadDiscussion('abc', '', 'r101&other=1');
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([
      'http://api.test/discussions/abc?reply_id=r101',
      'http://api.test/discussions/abc?reply_id=r101',
      'http://api.test/discussions/abc',
    ]);
  });

  it('refuses reads when the API URL is unset', async () => {
    api.url = '';
    expect(await loadDiscussion('abc', 'session=1')).toEqual({
      state: 'unavailable',
    });
    expect(await loadSiteDiscussions()).toBeNull();
    expect(await loadPublicDiscussionIds(20)).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends no Cookie header on the first request', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify(publicPost), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...publicPost, liked: true }), {
          status: 200,
        })
      );
    expect(await loadDiscussion('abc', 'session=1')).toMatchObject({
      state: 'ok',
      indexable: true,
      discussion: { liked: true },
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('http://api.test/discussions/abc');
    expect(new Headers(init?.headers).has('Cookie')).toBe(false);
    expect(
      new Headers(vi.mocked(fetch).mock.calls[1][1]?.headers).get('Cookie')
    ).toBe('session=1');
  });

  it('renders the author view of a hidden public thread without indexing it', async () => {
    const hidden = { ...publicPost, status: 'hidden', body: '' };
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify(hidden), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...hidden, body: 'Author evidence' }), {
          status: 200,
        })
      );
    expect(await loadDiscussion('abc', 'session=1')).toMatchObject({
      state: 'ok',
      indexable: false,
      discussion: { body: 'Author evidence' },
    });
  });

  it('keeps authenticated-only content out of the public SEO payload', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify(publicPost), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ...publicPost,
            body: 'Personalized body',
            liked: true,
          }),
          { status: 200 }
        )
      );
    expect(await loadDiscussion('abc', 'session=1')).toMatchObject({
      state: 'ok',
      indexable: true,
      discussion: { body: 'Personalized body', liked: true },
      publicDiscussion: { body: 'Hello', liked: false },
    });
  });

  it('stops indexing if the authenticated read reports members-only content', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify(publicPost), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ...publicPost, audience: 'group_only' }),
          { status: 200 }
        )
      );
    const loaded = await loadDiscussion('abc', 'session=1');
    expect(loaded).toMatchObject({ state: 'ok', indexable: false });
    expect(loaded).not.toHaveProperty('publicDiscussion');
  });

  it('does not reuse a public snapshot after the authorized read becomes private or missing', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify(publicPost), { status: 200 })
      )
      .mockResolvedValueOnce(new Response('', { status: 404 }));
    expect(await loadDiscussion('abc', 'session=1')).toEqual({
      state: 'missing',
    });
  });

  it('retries a 404 with the member cookie header', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(publicPost), { status: 200 })
      );
    await loadDiscussion('abc', 'session=1');
    expect(fetch).toHaveBeenCalledTimes(2);
    const retry = vi.mocked(fetch).mock.calls[1][1];
    expect(new Headers(retry?.headers).get('Cookie')).toBe('session=1');
  });

  it('returns missing when the member retry is also 404', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('', { status: 404 }));
    expect(await loadDiscussion('abc', 'session=1')).toEqual({
      state: 'missing',
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('marks a public post indexable', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          public_id: 'abc',
          body: 'Hello',
          status: 'visible',
          author_username: 'dave',
          author_gone: false,
          group_slug: '',
          reply_count: 0,
          like_count: 0,
          liked: false,
        }),
        { status: 200 }
      )
    );
    const loaded = await loadDiscussion('abc', '');
    expect(loaded).toMatchObject({ state: 'ok', indexable: true });
  });

  it('hides a post that only the member cookie can read', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            public_id: 'abc',
            body: 'Secret',
            status: 'visible',
            author_username: 'dave',
            author_gone: false,
            group_slug: 'tea',
            reply_count: 0,
            like_count: 0,
            liked: false,
          }),
          { status: 200 }
        )
      );
    const loaded = await loadDiscussion('abc', 'session=1');
    expect(loaded).toMatchObject({ state: 'ok', indexable: false });
  });

  it('returns missing when nobody can read it', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('', { status: 404 }));
    expect(await loadDiscussion('abc', '')).toEqual({ state: 'missing' });
  });

  it('loads the site feed with the reader cookie and preserves the paging cursor', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({ discussions: [{ ...publicPost, liked: true }] }),
        { status: 200 }
      )
    );
    expect(
      await loadSiteDiscussions('older/id', 'session=reader')
    ).toMatchObject({ discussions: [{ liked: true }] });
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('http://api.test/discussions?before_id=older%2Fid');
    expect(new Headers(init?.headers).get('Cookie')).toBe('session=reader');
    expect(init?.cache).toBe('no-store');
  });

  it('supports an older backend without the additive ID export', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            discussions: [
              { public_id: 's1', status: 'visible' },
              {
                public_id: 'private',
                status: 'visible',
                audience: 'group_only',
              },
            ],
          }),
          { status: 200 }
        )
      );
    await expect(loadPublicDiscussionIds(20)).resolves.toEqual(['s1']);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(
      vi
        .mocked(fetch)
        .mock.calls.some(([url]) => String(url).includes('/groups'))
    ).toBe(false);
  });
});

describe('complete anonymous discussion discovery on older backends', () => {
  const page = (prefix: string) =>
    Array.from({ length: 20 }, (_, i) => ({
      public_id: `${prefix}${i}`,
      status: 'visible',
    }));
  const response = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status });
  beforeEach(() => {
    api.url = 'http://api.test';
    vi.stubGlobal('fetch', vi.fn());
  });

  it('follows the site cursor for standalone and public-group posts without a redundant group scan', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === '/discussions/public-catalog')
        return response({}, 404);
      if (url.pathname !== '/discussions') return response({}, 500);
      return response({
        discussions: url.searchParams.has('before_id')
          ? [
              { public_id: 'older-site', status: 'visible' },
              {
                public_id: 'older-group',
                status: 'visible',
                group_slug: 'research',
                audience: 'public',
              },
              {
                public_id: 'secret',
                status: 'visible',
                audience: 'group_only',
              },
              {
                public_id: 'unknown-audience',
                status: 'visible',
                audience: 'members',
              },
            ]
          : page('site'),
      });
    });
    const ids = await loadPublicDiscussionIds(100);
    expect(ids).toContain('older-site');
    expect(ids).toContain('older-group');
    expect(ids).not.toContain('secret');
    expect(ids).not.toContain('unknown-audience');
    expect(ids).toHaveLength(22);
    expect(
      vi
        .mocked(fetch)
        .mock.calls.some(([url]) => String(url).includes('before_id=site19'))
    ).toBe(true);
    expect(
      vi
        .mocked(fetch)
        .mock.calls.some(([url]) => String(url).includes('/groups'))
    ).toBe(false);
    for (const [, init] of vi.mocked(fetch).mock.calls)
      expect(new Headers(init?.headers).has('Cookie')).toBe(false);
  });

  it('rejects repeated cursor pages rather than publishing a partial sitemap', async () => {
    vi.mocked(fetch).mockImplementation(async (input) =>
      response(
        String(input).includes('public-catalog')
          ? {}
          : { discussions: page('site') },
        String(input).includes('public-catalog') ? 404 : 200
      )
    );
    await expect(loadPublicDiscussionIds(100)).rejects.toThrow(
      /repeated|cursor|incomplete/i
    );
  });

  it('rejects service outages after a successful first page', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(response({}, 404))
      .mockResolvedValueOnce(response({ discussions: page('site') }))
      .mockResolvedValueOnce(response({}, 503));
    await expect(loadPublicDiscussionIds(100)).rejects.toThrow(
      /unavailable|failed/i
    );
  });

  it('does not silently truncate when the sitemap capacity is exceeded', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(response({}, 404))
      .mockResolvedValueOnce(response({ discussions: page('site') }));
    await expect(loadPublicDiscussionIds(10)).rejects.toThrow(
      /capacity|limit/i
    );
  });
});

it('accepts an omitted empty discussion list from an older protobuf backend', async () => {
  api.url = 'http://api.test';
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }))
  );
  expect(await loadPublicDiscussionIds()).toEqual([]);
});
