import ExploreTopicsPage, { generateMetadata } from '@/app/topics/explore/page';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

const viewer = vi.hoisted(() => ({ value: undefined as unknown }));

vi.mock('@/constants/api', () => ({
  LIVE_URL: 'https://monkeys.com.co',
  API_URL: 'http://127.0.0.1:9/api/v1',
  API_URL_V2: 'http://127.0.0.1:9/api/v2',
}));
vi.mock('@/lib/topicCatalog', async (original) => ({
  ...(await original<typeof import('@/lib/topicCatalog')>()),
  fetchTopicCatalog: async () => ({
    category: { General: { Topics: ['Go'] } },
  }),
}));
vi.mock('@/lib/seoCatalog', () => ({
  fetchPublicPosts: () => {
    throw new Error('Unbounded catalogue scan');
  },
}));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ isSuccess: false }),
}));
vi.mock('@/hooks/user/useUser', () => ({
  default: () => ({ user: viewer.value }),
}));
vi.mock('@/hooks/user/usetGetAllCategories', () => ({
  default: () => ({
    categories: { category: { General: { Topics: ['Go'] } } },
  }),
}));
vi.mock('@/app/topics/explore/components/AddTopicDialog', () => ({
  AddTopicForm: () => null,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  redirect: (path: string) => {
    throw new Error('REDIRECT:' + path);
  },
  permanentRedirect: (path: string) => {
    throw new Error('PERMANENT:' + path);
  },
}));
afterEach(() => {
  cleanup();
  viewer.value = undefined;
  vi.unstubAllGlobals();
});

it('requests one bounded anonymous catalogue page and exposes crawlable continuation without article cards', async () => {
  const fetcher = vi.fn(
    async (_url: string, _options?: RequestInit) =>
      new Response(
        JSON.stringify({
          topic_page_version: '2',
          next_cursor: 'older-page',
          blogs: [{ blog_id: 'go', title: 'Go article', tags: ['Go'] }],
        })
      )
  );
  vi.stubGlobal('fetch', fetcher);
  const html = renderToStaticMarkup(
    await ExploreTopicsPage({ searchParams: {} })
  );
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(String(fetcher.mock.calls[0][0])).toBe(
    'http://127.0.0.1:9/api/v2/blog/topic-feed'
  );
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
    tags: [],
    catalog: true,
    limit: 24,
  });
  expect(html).toContain('href="/topics/go"');
  expect(html).toContain('href="/topics/explore?cursor=older-page"');
  expect(html).not.toContain('All articles');
});

it('keeps older unregistered topic links searchable after the current registry hydrates', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            topic_page_version: '2',
            blogs: [
              {
                blog_id: 'legacy',
                title: 'Older writing',
                tags: ['Legacy tag'],
              },
            ],
          })
        )
    )
  );
  const props = { searchParams: { cursor: 'current-page' } };
  const view = render(await ExploreTopicsPage(props));
  expect(
    view.getByRole('link', { name: 'Legacy tag' }).getAttribute('href')
  ).toBe('/topics/legacy-tag');
  expect(
    view.getByRole('link', { name: 'First page' }).getAttribute('href')
  ).toBe('/topics/explore');
  fireEvent.change(view.getByRole('searchbox'), {
    target: { value: 'Legacy' },
  });
  expect(view.getByRole('link', { name: 'Legacy tag' })).toBeTruthy();
  expect((await generateMetadata(props)).alternates?.canonical).toBe(
    'https://monkeys.com.co/topics/explore?cursor=current-page'
  );
});

it('resets malformed or rejected cursors without collecting preceding pages', async () => {
  const fetcher = vi.fn(async () => new Response('', { status: 400 }));
  vi.stubGlobal('fetch', fetcher);
  await expect(
    ExploreTopicsPage({ searchParams: { cursor: ['one', 'two'] } })
  ).rejects.toThrow('REDIRECT:/topics/explore');
  expect(fetcher).not.toHaveBeenCalled();
  await expect(
    ExploreTopicsPage({ searchParams: { cursor: 'stale-page' } })
  ).rejects.toThrow('REDIRECT:/topics/explore');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('keeps the directory cursor when expanding or collapsing a category', async () => {
  const { TopicsList } = await import(
    '@/app/topics/explore/components/TopicsList'
  );
  const topics = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
  const collapsed = renderToStaticMarkup(
    <TopicsList
      topics={topics.slice(0, 6)}
      topicCount={7}
      category='General'
      directoryCursor='older-page'
    />
  );
  expect(collapsed).toContain(
    'href="/topics/explore?expanded=General&amp;cursor=older-page#topic-category-General"'
  );
  const expanded = renderToStaticMarkup(
    <TopicsList
      topics={topics}
      category='General'
      directoryCursor='older-page'
      initiallyExpanded
    />
  );
  expect(expanded).toContain(
    'href="/topics/explore?cursor=older-page#topic-category-General"'
  );
});

it('keeps traversal available through a page without tagged writing', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            topic_page_version: '2',
            next_cursor: 'older-page',
            blogs: [
              { blog_id: 'untagged', title: 'Untagged writing', tags: [] },
            ],
          })
        )
    )
  );
  const html = renderToStaticMarkup(
    await ExploreTopicsPage({ searchParams: {} })
  );
  expect(html).toContain('href="/topics/explore?cursor=older-page"');
  expect(html).not.toContain('Untagged writing');
});

it('keeps legacy topic discovery without offering unregistered follow actions', async () => {
  viewer.value = { username: 'reader', topics: [] };
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            topic_page_version: '2',
            blogs: [
              { blog_id: 'registered', title: 'Registered', tags: ['Go'] },
              { blog_id: 'legacy', title: 'Legacy', tags: ['Legacy tag'] },
            ],
          })
        )
    )
  );
  const page = await ExploreTopicsPage({ searchParams: {} });
  const view = render(
    <QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>
  );
  expect(
    view
      .getByRole('link', { name: 'Legacy tag' })
      .closest('li')
      ?.querySelector('button')
  ).toBeNull();
  expect(
    view
      .getByRole('link', { name: 'Go' })
      .closest('li')
      ?.querySelector('button')
  ).toBeTruthy();
});

it('accepts bounded encrypted continuation tokens and rejects oversize values', async () => {
  const cursor = 'tp1_' + 'a'.repeat(3000);
  const next = 'tp1_' + 'b'.repeat(3000);
  const fetcher = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          topic_page_version: '2',
          blogs: [],
          next_cursor: next,
        })
      )
  );
  vi.stubGlobal('fetch', fetcher);
  const html = renderToStaticMarkup(
    await ExploreTopicsPage({ searchParams: { cursor } })
  );
  expect(html).toContain('href="/topics/explore?cursor=' + next + '"');
  await expect(
    ExploreTopicsPage({ searchParams: { cursor: 'a'.repeat(4097) } })
  ).rejects.toThrow('REDIRECT:/topics/explore');
  expect(fetcher).toHaveBeenCalledTimes(1);
});
