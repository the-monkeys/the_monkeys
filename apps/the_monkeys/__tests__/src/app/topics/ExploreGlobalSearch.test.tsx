import TopicsExplorerClient from '@/app/topics/explore/TopicsExplorerClient';
import { TopicsList } from '@/app/topics/explore/components/TopicsList';
import ExploreTopicsPage, { generateMetadata } from '@/app/topics/explore/page';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

const { replace, catalog } = vi.hoisted(() => ({
  replace: vi.fn(),
  catalog: {
    category: {
      Technology: { Topics: ['Go', 'Rust'] },
      General: { Topics: ['model'] },
    },
  },
}));
vi.mock('@/constants/api', () => ({
  LIVE_URL: 'https://monkeys.com.co',
  API_URL_V2: 'http://127.0.0.1:9/api/v2',
}));
vi.mock('@/lib/topicCatalog', async (original) => ({
  ...(await original<typeof import('@/lib/topicCatalog')>()),
  fetchTopicCatalog: async () => catalog,
}));
vi.mock('@/lib/seoCatalog', () => ({
  fetchPublicPosts: () => {
    throw new Error('Unbounded catalogue scan');
  },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  redirect: (path: string) => {
    throw new Error('REDIRECT:' + path);
  },
  permanentRedirect: (path: string) => {
    throw new Error('PERMANENT:' + path);
  },
}));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ isSuccess: false }),
}));
vi.mock('@/hooks/user/useUser', () => ({ default: () => ({}) }));
vi.mock('@/hooks/user/usetGetAllCategories', () => ({
  default: () => ({ categories: catalog }),
}));
vi.mock('@/app/topics/explore/components/AddTopicDialog', () => ({
  AddTopicForm: () => null,
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  replace.mockReset();
});

function topicFeed() {
  const fetcher = vi.fn(async (_url: string, options?: RequestInit) => {
    const body = JSON.parse(String(options?.body));
    return new Response(
      JSON.stringify({
        topic_page_version: '2',
        next_cursor: 'next-page',
        blogs:
          body.search === 'Rust'
            ? [
                {
                  blog_id: 'older-rust',
                  tags: ['Rust'],
                  title: 'Older Rust writing',
                },
              ]
            : body.search === 'tech'
              ? [{ blog_id: 'go', tags: ['Go'], title: 'Go' }]
              : [
                  {
                    blog_id: 'recent',
                    tags: ['Go'],
                    title: 'Recent Go writing',
                  },
                ],
      })
    );
  });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

it('finds a public topic outside the initial page with one bounded global search request', async () => {
  const fetcher = topicFeed();
  const first = renderToStaticMarkup(
    await ExploreTopicsPage({ searchParams: {} })
  );
  expect(first).not.toContain('href="/topics/rust"');
  fetcher.mockClear();
  const searched = renderToStaticMarkup(
    await ExploreTopicsPage({ searchParams: { q: 'Rust' } })
  );
  expect(searched).toContain('href="/topics/rust"');
  expect(searched).not.toContain('href="/topics/go"');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
    tags: [],
    catalog: true,
    search: 'Rust',
    limit: 24,
  });
});

it('derives category search labels only from declared category names and keeps topic links', async () => {
  const fetcher = topicFeed();
  const html = renderToStaticMarkup(
    await ExploreTopicsPage({ searchParams: { q: 'tech' } })
  );
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
    tags: ['Go', 'Rust'],
    catalog: true,
    search: 'tech',
    limit: 24,
  });
  expect(html).toContain('href="/topics/go"');
});

it('retains q in first, next and expansion links and excludes search URLs from indexing', async () => {
  topicFeed();
  const props = { searchParams: { q: 'Rust', cursor: 'older-page' } };
  const html = renderToStaticMarkup(await ExploreTopicsPage(props));
  expect(html).toContain('href="/topics/explore?q=Rust"');
  expect(html).toContain('href="/topics/explore?cursor=next-page&amp;q=Rust"');
  const metadata = await generateMetadata(props);
  expect(metadata.robots).toMatchObject({ index: false, follow: true });
  expect(metadata.alternates?.canonical).toBe(
    'https://monkeys.com.co/topics/explore?cursor=older-page&q=Rust'
  );
  const expanded = renderToStaticMarkup(
    <TopicsList
      topics={['a', 'b', 'c', 'd', 'e', 'f', 'g']}
      category='General'
      directoryCursor='older-page'
      directorySearch='Rust'
    />
  );
  expect(expanded).toContain(
    'expanded=General&amp;cursor=older-page&amp;q=Rust#topic-category-General'
  );
});

it.each(
  [['one', 'two'], 'a'.repeat(101), 'a\nb', 'bad\u007fquery'].map((q) => [q])
)('rejects invalid q before metadata or article fetch: %j', async (q) => {
  const fetcher = topicFeed();
  await expect(ExploreTopicsPage({ searchParams: { q } })).rejects.toThrow(
    'REDIRECT:/topics/explore'
  );
  await expect(generateMetadata({ searchParams: { q } })).rejects.toThrow(
    'REDIRECT:/topics/explore'
  );
  expect(fetcher).not.toHaveBeenCalled();
});

it('accepts a 100-character Unicode search and retains it when a cursor is rejected', async () => {
  const fetcher = vi.fn(
    async (_url: string, _options?: RequestInit) =>
      new Response('', { status: 400 })
  );
  vi.stubGlobal('fetch', fetcher);
  const q = '😀'.repeat(100);
  await expect(
    ExploreTopicsPage({ searchParams: { q, cursor: 'old' } })
  ).rejects.toThrow('REDIRECT:/topics/explore?q=');
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body)).search).toBe(q);
});

it('debounces global typing, resets the cursor, keeps focus and synchronizes back and clear', async () => {
  vi.useFakeTimers();
  const props = {
    initialCategories: catalog,
    authorCategories: catalog,
    directoryCategories: catalog,
    publicTopicLabels: ['Go', 'Rust'],
    initialSearch: '',
    directoryCursor: 'older-page',
  };
  const view = render(<TopicsExplorerClient {...props} />);
  const input = view.getByRole('searchbox') as HTMLInputElement;
  input.focus();
  fireEvent.change(input, { target: { value: 'Ru' } });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  fireEvent.change(input, { target: { value: 'Rust' } });
  act(() => {
    vi.advanceTimersByTime(349);
  });
  expect(replace).not.toHaveBeenCalled();
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(replace).toHaveBeenCalledTimes(1);
  expect(replace).toHaveBeenCalledWith('/topics/explore?q=Rust', {
    scroll: false,
  });
  expect(document.activeElement).toBe(input);
  expect(view.queryByRole('link', { name: 'Go' })).toBeNull();
  view.rerender(
    <TopicsExplorerClient
      {...props}
      initialSearch='Rust'
      directoryCursor={undefined}
    />
  );
  view.rerender(
    <TopicsExplorerClient
      {...props}
      initialSearch='Go'
      directoryCursor={undefined}
    />
  );
  expect(input.value).toBe('Go');
  fireEvent.click(view.getByRole('button', { name: 'Clear topic search' }));
  act(() => {
    vi.advanceTimersByTime(350);
  });
  expect(replace).toHaveBeenLastCalledWith('/topics/explore', {
    scroll: false,
  });
  expect(input.value).toBe('');
  expect(document.activeElement).toBe(input);
});
