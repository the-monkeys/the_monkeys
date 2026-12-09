import { loadPublicDiscussionIds } from '@/lib/discussionPageData';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/constants/api', () => ({
  API_URL: 'http://api.test',
  API_URL_V2: 'http://api.test',
  LIVE_URL: 'https://monkeys.com.co',
}));
const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status });
beforeEach(() => vi.stubGlobal('fetch', vi.fn()));

describe('bounded public discussion ID export', () => {
  it('discovers fifty thousand IDs inside the existing anonymous request budget', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname !== '/discussions/public-catalog')
        return response({}, 500);
      const cursor = url.searchParams.get('before_id');
      const offset = cursor ? Number(cursor.slice(6)) + 1 : 0;
      const ids = Array.from(
        { length: Math.min(1000, 50000 - offset) },
        (_, i) => `thread${offset + i}`
      );
      return response({
        discussion_ids: ids,
        ...(offset + ids.length < 50000 ? { next_cursor: ids.at(-1) } : {}),
      });
    });
    const ids = await loadPublicDiscussionIds();
    expect(ids).toHaveLength(50000);
    expect(ids.at(-1)).toBe('thread49999');
    expect(vi.mocked(fetch).mock.calls.length).toBeLessThan(120);
    for (const [, init] of vi.mocked(fetch).mock.calls) {
      expect(new Headers(init?.headers).has('Cookie')).toBe(false);
      expect(init?.credentials).toBe('omit');
    }
  });

  it('rejects an impossible empty batch with a cursor instead of silently skipping content', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      response({ discussion_ids: [], next_cursor: 'masked-page' })
    );
    await expect(loadPublicDiscussionIds()).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    { discussion_ids: ['a', 42] },
    { discussion_ids: null },
    { discussion_ids: ['a'], next_cursor: 'unrelated' },
    { discussion_ids: ['a'], next_cursor: {} },
    { error: 'unavailable' },
    { discussion_ids: ['a', 'a'] },
  ])(
    'rejects a malformed export without publishing partial IDs: %j',
    async (data) => {
      vi.mocked(fetch).mockResolvedValueOnce(response(data));
      await expect(loadPublicDiscussionIds()).rejects.toThrow();
      expect(fetch).toHaveBeenCalledTimes(1);
    }
  );

  it('rejects a repeated cursor or an overlapping full batch', async () => {
    const ids = Array.from({ length: 1000 }, (_, i) => `thread${i}`);
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        response({ discussion_ids: ids, next_cursor: ids.at(-1) })
      )
      .mockResolvedValueOnce(
        response({ discussion_ids: ids, next_cursor: ids.at(-1) })
      );
    await expect(loadPublicDiscussionIds()).rejects.toThrow(
      /repeated|overlap|cursor/i
    );
  });

  it('does not disguise an export outage as an old server', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(response({}, 503));
    await expect(loadPublicDiscussionIds()).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

it('accepts the backend maximum public ID length and rejects longer IDs', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    response({ discussion_ids: ['x'.repeat(255)] })
  );
  expect(await loadPublicDiscussionIds()).toEqual(['x'.repeat(255)]);
  vi.mocked(fetch).mockResolvedValueOnce(
    response({ discussion_ids: ['x'.repeat(256)] })
  );
  await expect(loadPublicDiscussionIds()).rejects.toThrow();
});
