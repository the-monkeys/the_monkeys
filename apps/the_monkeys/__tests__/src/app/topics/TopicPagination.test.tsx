import TopicPage, { generateMetadata } from '@/app/topics/[topic]/page';
import { fetchTopicPage } from '@/app/topics/[topic]/topicData';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@/constants/api', () => ({
  LIVE_URL: 'https://monkeys.com.co',
  API_URL_V2: 'http://127.0.0.1:9/api/v2',
  API_URL: 'http://127.0.0.1:9/api/v1',
}));
vi.mock('@/lib/topicCatalog', () => ({
  fetchTopicCatalogStrict: async () => ({
    category: { Tech: { Topics: ['Go', 'C++', 'C#'] } },
  }),
}));
afterEach(() => vi.unstubAllGlobals());
it('requests one bounded topic page and preserves its continuation instead of collecting the catalogue', async () => {
  const fetcher = vi.fn(
    async (_url: string, _options?: RequestInit) =>
      new Response(
        JSON.stringify({
          blogs: [{ blog_id: 'go-1', title: 'Go article', tags: ['Go'] }],
          next_cursor: 'next-page',
          topic_page_version: '2',
        })
      )
  );
  vi.stubGlobal('fetch', fetcher);
  const page = await fetchTopicPage('go', false, undefined, 'current-page');
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url, options] = fetcher.mock.calls[0];
  expect(String(url)).toBe('http://127.0.0.1:9/api/v2/blog/topic-feed');
  expect(options?.method).toBe('POST');
  expect(JSON.parse(String(options?.body))).toEqual({
    tags: ['Go'],
    cursor: 'current-page',
    limit: 24,
  });
  expect(JSON.parse(String(options?.body)).limit).toBe(24);

  expect(page.nextCursor).toBe('next-page');
  expect(page.blogs.map((post) => post.blog_id)).toEqual(['go-1']);
});
vi.mock('@/app/topics/[topic]/components/TopicFollowButton', () => ({
  default: () => null,
}));
vi.mock('@/app/topics/[topic]/components/BlogsByTopic', () => ({
  BlogsByTopic: ({ blogs }: any) => (
    <ul>
      {blogs.map((post: any) => (
        <li key={post.blog_id}>{post.title}</li>
      ))}
    </ul>
  ),
}));
it('renders crawlable continuation links and self-canonical URLs while keeping the category filter', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            blogs: [{ blog_id: 'go-1', title: 'Go article', tags: ['Go'] }],
            next_cursor: 'next-page',
            topic_page_version: '2',
          })
        )
    )
  );
  const props = {
    params: { topic: 'tech' },
    searchParams: { view: 'category', cursor: 'current-page' },
  };
  const html = renderToStaticMarkup(await TopicPage(props));
  expect(html).toContain('aria-label="Article pagination"');
  expect(html).toContain(
    'href="/topics/tech?view=category&amp;cursor=next-page"'
  );
  expect(html).toContain('href="/topics/tech?view=category"');
  expect((await generateMetadata(props)).alternates?.canonical).toBe(
    'https://monkeys.com.co/topics/tech?view=category&cursor=current-page'
  );
});
it('requests legacy unregistered tags by their established URL without changing following identity', async () => {
  const fetcher = vi.fn(
    async (_url: string, _options?: RequestInit) =>
      new Response(
        JSON.stringify({
          blogs: [
            {
              blog_id: 'a',
              title: 'Authored article',
              tags: ["Children's Health"],
            },
          ],
          topic_label: "Children's Health",
          topic_page_version: '2',
        })
      )
  );
  vi.stubGlobal('fetch', fetcher);
  const page = await fetchTopicPage('childrens-health');
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body)).slug).toBe(
    'childrens-health'
  );
  expect(page.topic).toBe("Children's Health");
  expect(page.followTopic).toBeNull();
});
it('rejects oversized or repeated page envelopes rather than silently dropping articles', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            blogs: Array.from({ length: 25 }, (_, i) => ({
              blog_id: String(i),
              title: 'Article',
              tags: ['Go'],
            })),
            topic_page_version: '2',
          })
        )
    )
  );
  await expect(fetchTopicPage('go')).rejects.toThrow(
    'pagination is unavailable'
  );
});
it('sends large category memberships in a bounded POST body without omitting member tags', async () => {
  const { fetchPublicTopicPage } = await import('@/lib/publicTopicPage');
  const fetcher = vi.fn(
    async (_url: string, _options?: RequestInit) =>
      new Response(JSON.stringify({ blogs: [], topic_page_version: '2' }))
  );
  vi.stubGlobal('fetch', fetcher);
  const tags = Array.from({ length: 1145 }, (_, i) => 'Topic ' + i);
  await fetchPublicTopicPage(tags);
  const [url, options] = fetcher.mock.calls[0];
  expect(JSON.parse(String(options?.body)).limit).toBe(24);
  expect(String(url)).not.toContain('tag=');
  expect(options?.method).toBe('POST');
  expect(JSON.parse(String(options?.body)).tags).toEqual(tags);
});
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
  redirect: (path: string) => {
    throw new Error('REDIRECT:' + path);
  },
}));
it('restarts a stale category continuation at its first page instead of reporting an outage', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('', { status: 400 }))
  );
  await expect(
    fetchTopicPage('tech', true, undefined, 'stale-page')
  ).rejects.toThrow('REDIRECT:/topics/tech?view=category');
});

it.each([undefined, 'unapproved-meaning'])(
  'keeps a sparse legacy continuation reachable without asserting a hidden identity or meaning: %s',
  async (sense) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              topic_page_version: '2',
              blogs: [],
              next_cursor: 'next-page',
            })
          )
      )
    );
    const data = await fetchTopicPage('legacy-tag', false, sense);
    expect(data.topic).toBe('legacy tag');
    expect(data.followTopic).toBeNull();
    expect(data.sense).toBeUndefined();
    expect(data.blogs).toEqual([]);
    const html = renderToStaticMarkup(
      await TopicPage({
        params: { topic: 'legacy-tag' },
        searchParams: sense ? { sense } : {},
      })
    );
    expect(html).toContain('legacy tag');
    expect(html).toContain('cursor=next-page');
    expect(html).not.toContain('>unapproved-meaning<');
  }
);

it('keeps an unknown legacy route unavailable when no approved writing or continuation remains', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            topic_page_version: '2',
            blogs: [],
          })
        )
    )
  );
  await expect(TopicPage({ params: { topic: 'legacy-tag' } })).rejects.toThrow(
    'NOT_FOUND'
  );
});

it.each([undefined, 'current-page'])(
  'keeps a sparse category continuation with its validated name, view, and canonical: %s',
  async (cursor) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              topic_page_version: '2',
              blogs: [],
              next_cursor: 'next-page',
            })
          )
      )
    );
    const data = await fetchTopicPage('tech', true, undefined, cursor);
    expect(data.topic).toBe('Tech');
    expect(data.followTopic).toBeNull();
    expect(data.blogs).toEqual([]);
    expect(data.sense).toBeUndefined();
    const props = {
      params: { topic: 'tech' },
      searchParams: { view: 'category', ...(cursor ? { cursor } : {}) },
    };
    const html = renderToStaticMarkup(await TopicPage(props));
    expect(html).toContain(
      'href="/topics/tech?view=category&amp;cursor=next-page"'
    );
    expect((await generateMetadata(props)).alternates?.canonical).toBe(
      'https://monkeys.com.co/topics/tech?view=category' +
        (cursor ? '&cursor=current-page' : '')
    );
  }
);

it.each([
  { blogs: [] },
  { blogs: [{ blog_id: 'old', title: 'Old gateway page', tags: ['Go'] }] },
])(
  'rejects an old version-one gateway response even without continuation: %j',
  async ({ blogs }) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              topic_page_version: '1',
              blogs,
            })
          )
      )
    );
    await expect(fetchTopicPage('go')).rejects.toThrow(
      'Public topic pagination is unavailable'
    );
  }
);

it('preserves a first-page 400 as a request failure rather than a cursor reset', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('', { status: 400 }))
  );
  await expect(fetchTopicPage('tech', true)).rejects.toThrow(
    'Public topic page request failed with status 400'
  );
});
