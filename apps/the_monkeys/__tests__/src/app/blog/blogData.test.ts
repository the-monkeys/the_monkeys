import { cookies } from 'next/headers';

import {
  loadBlogForViewer,
  loadPublicAuthorForSeo,
  loadPublicBlogForSeo,
} from '@/app/blog/[slug]/blogData';
import { Blog } from '@/services/blog/blogTypes';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/constants/api', () => ({
  API_URL: 'https://api.example.test',
  API_URL_V2: 'https://api.example.test/v2',
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(),
}));

const blog: Blog = {
  blog_id: '123',
  owner_account_id: 'author-1',
  blog: { time: 1, blocks: [] },
  is_draft: false,
  published_time: '2026-09-19T10:00:00.000Z',
  tags: [],
  LikeCount: 0,
  like_count: 0,
  BookmarkCount: 0,
  bookmark_count: 0,
};

const mockedCookies = vi.mocked(cookies);

describe('public post SEO loaders', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedCookies.mockReturnValue({ get: vi.fn(() => undefined) } as never);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['post', loadPublicBlogForSeo],
    ['author', loadPublicAuthorForSeo],
  ] as const)(
    'distinguishes missing %s data from upstream failure',
    async (_, loader) => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
      if (_ === 'post') {
        await expect(loader('id')).rejects.toThrow('temporarily unavailable');
      } else {
        await expect(loader('id')).resolves.toBeUndefined();
      }

      fetchMock.mockResolvedValueOnce({ ok: false, status: 404 });
      await expect(loader('missing')).resolves.toBeNull();
    }
  );

  it('forwards the member cookie without shared caching', async () => {
    mockedCookies.mockReturnValue({
      get: vi.fn().mockReturnValue({ value: 'member-token' }),
    } as never);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => blog,
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(loadBlogForViewer('123')).resolves.toEqual(blog);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.test/v2/blog/123',
      {
        cache: 'no-store',
        signal: expect.any(AbortSignal),
        headers: {
          Authorization: 'Bearer member-token',
          'Content-Type': 'application/json',
        },
      }
    );
  });

  it('supports anonymous reads without an Authorization header', async () => {
    mockedCookies.mockReturnValue({
      get: vi.fn().mockReturnValue(undefined),
    } as never);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ...blog, blog_id: 'anonymous' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await loadBlogForViewer('anonymous');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.test/v2/blog/anonymous',
      {
        cache: 'no-store',
        signal: expect.any(AbortSignal),
        headers: { 'Content-Type': 'application/json' },
      }
    );
  });

  it('distinguishes a denied or missing article from upstream failure', async () => {
    mockedCookies.mockReturnValue({
      get: vi.fn().mockReturnValue(undefined),
    } as never);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 });
    await expect(loadBlogForViewer('hidden')).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(loadBlogForViewer('failed')).rejects.toThrow(
      'temporarily unavailable'
    );
  });
});

describe('article source failure classification', () => {
  beforeEach(() => {
    mockedCookies.mockReturnValue({ get: vi.fn(() => undefined) } as never);
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['anonymous', loadPublicBlogForSeo],
    ['viewer', loadBlogForViewer],
  ] as const)(
    'makes service failures retryable for %s reads',
    async (_, loader) => {
      for (const status of [429, 500, 502, 503, 504]) {
        vi.stubGlobal(
          'fetch',
          vi.fn().mockResolvedValue(new Response('', { status }))
        );
        await expect(loader('123')).rejects.toThrow('temporarily unavailable');
      }
      vi.stubGlobal(
        'fetch',
        vi.fn().mockRejectedValue(new Error('private network details'))
      );
      await expect(loader('123')).rejects.toThrow('temporarily unavailable');
    }
  );

  it.each([
    ['anonymous', loadPublicBlogForSeo],
    ['viewer', loadBlogForViewer],
  ] as const)(
    'rejects malformed or wrong-identity %s data instead of a successful empty page',
    async (_, loader) => {
      for (const body of [
        '{',
        'null',
        '{}',
        JSON.stringify({ ...blog, blog_id: 'other' }),
        JSON.stringify({ ...blog, blog: { blocks: {} } }),
      ]) {
        vi.stubGlobal(
          'fetch',
          vi.fn().mockResolvedValue(new Response(body, { status: 200 }))
        );
        await expect(loader('123')).rejects.toThrow('temporarily unavailable');
      }
    }
  );

  it.each([401, 403])(
    'preserves the client authentication refresh path for HTTP %i',
    async (status) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('', { status }))
      );
      await expect(loadBlogForViewer('123')).resolves.toBeUndefined();
      await expect(loadPublicBlogForSeo('123')).resolves.toBeUndefined();
    }
  );

  it('retains unavailable placeholders without making their private body public', async () => {
    const protectedPost = { ...blog, content_unavailable: true, is_nsfw: true };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify(protectedPost)))
    );
    await expect(loadPublicBlogForSeo('123')).resolves.toEqual(protectedPost);
  });

  it('retains authorized members-only viewer reads without using anonymous data', async () => {
    mockedCookies.mockReturnValue({
      get: vi.fn(() => ({ value: 'member-token' })),
    } as never);
    const memberPost = { ...blog, audience: 'group_only' };
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation(async (_, options) =>
          options.headers.Authorization === 'Bearer member-token'
            ? new Response(JSON.stringify(memberPost))
            : new Response('', { status: 404 })
        )
    );
    await expect(loadBlogForViewer('123')).resolves.toEqual(memberPost);
    await expect(loadPublicBlogForSeo('123')).resolves.toBeNull();
  });
});
