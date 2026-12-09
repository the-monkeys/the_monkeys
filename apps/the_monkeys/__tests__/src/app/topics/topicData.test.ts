import { fetchTopicPage } from '@/app/topics/[topic]/topicData';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/constants/api', () => ({
  API_URL_V2: 'http://127.0.0.1:9/api/v2',
  API_URL: 'http://127.0.0.1:9/api/v1',
  LIVE_URL: 'https://monkeys.com.co',
}));
vi.mock('@/lib/topicCatalog', () => ({
  fetchTopicCatalogStrict: async () => ({
    category: { Tech: { Topics: ['Go', 'Empty'] } },
  }),
}));

describe('public topic post loading', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('preserves an outage instead of reporting an empty topic', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 503 }))
    );
    await expect(fetchTopicPage('go')).rejects.toThrow('503');
  });

  it('preserves network errors instead of changing indexing policy', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Local test network failure'))
    );
    await expect(fetchTopicPage('go')).rejects.toThrow(
      'Local test network failure'
    );
  });

  it('keeps old public records and removes restricted and blank records', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            blogs: [
              { blog_id: 'old', title: 'Legacy post', tags: ['Go'] },
              { blog_id: 'private', title: 'Private', audience: 'group_only' },
              { blog_id: 'draft', title: 'Draft', is_draft: true },
              { blog_id: 'blank', title: '   ' },
            ],
            total_blogs: 4,
            topic_page_version: '2',
          }),
          { status: 200 }
        )
      )
    );
    expect(
      (await fetchTopicPage('go')).blogs.map((post) => post.blog_id)
    ).toEqual(['old']);
  });

  it('accepts a successful empty page as a genuinely empty topic', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            blogs: [],
            total_blogs: 0,
            topic_page_version: '2',
          }),
          {
            status: 200,
          }
        )
      )
    );
    expect(await fetchTopicPage('empty')).toEqual({
      blogs: [],
      topic: 'Empty',
      followTopic: 'Empty',
      catalog: { category: { Tech: { Topics: ['Go', 'Empty'] } } },
    });
  });
});

it('keeps spelling variants from one bounded response without collecting other pages', async () => {
  const fetcher = vi.fn(
    async (_url: string, _options?: RequestInit) =>
      new Response(
        JSON.stringify({
          blogs: [
            { blog_id: 'a', title: 'A', tags: ['work life balance'] },
            { blog_id: 'b', title: 'B', tags: ['work-life balance'] },
          ],
          topic_page_version: '2',
        })
      )
  );
  vi.stubGlobal('fetch', fetcher);
  const result = await fetchTopicPage('work-life-balance');
  expect(result.blogs.map((post) => post.blog_id)).toEqual(['a', 'b']);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body)).limit).toBe(24);
  vi.unstubAllGlobals();
});
it('does not offer following for a public tag absent from registered topics', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          blogs: [
            {
              blog_id: 'new',
              title: 'Workplace culture',
              tags: ['Workplace Culture'],
            },
          ],
          total_blogs: 1,
          topic_page_version: '2',
        }),
        { status: 200 }
      )
    )
  );
  const result = await fetchTopicPage('workplace-culture');
  expect(result.topic).toBe('Workplace Culture');
  expect(result.followTopic).toBeNull();
  vi.unstubAllGlobals();
});

it('loads the declared broad category through its existing topic URL, without changing follow identity', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(
      () =>
        new Response(
          JSON.stringify({
            blogs: [
              { blog_id: 'go', title: 'Go systems', tags: ['Go'] },
              {
                blog_id: 'hidden',
                title: 'Hidden',
                tags: ['Go'],
                audience: 'group_only',
              },
              { blog_id: 'other', title: 'Other', tags: ['Books'] },
            ],
            total_blogs: 3,
            topic_page_version: '2',
          }),
          { status: 200 }
        )
    )
  );
  const result = await fetchTopicPage('tech', true);
  expect((await fetchTopicPage('tech')).topic).toBeNull();
  expect(result.topic).toBe('Tech');
  expect(result.blogs.map((post) => post.blog_id)).toEqual(['go']);
  expect(result.followTopic).toBeNull();
  vi.unstubAllGlobals();
});
