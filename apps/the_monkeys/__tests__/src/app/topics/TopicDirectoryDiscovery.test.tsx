import TopicsExplorerClient from '@/app/topics/explore/TopicsExplorerClient';
import ExploreTopicsPage from '@/app/topics/explore/page';
import { fetchPublicPosts } from '@/lib/seoCatalog';
import { buildTopicExplorerState } from '@/lib/topicCatalog';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { catalog, clientCatalog } = vi.hoisted(() => ({
  catalog: {
    category: {
      'Technology & engineering': {
        Topics: [
          'AI',
          'Go',
          'Docker',
          'Linux',
          'Java',
          'Python',
          'Kubernetes',
          'Databases',
        ],
      },
      Culture: {
        Topics: ['Art', 'Books', 'Film', 'Music', 'Dance', 'Poetry', 'History'],
      },
    },
  },
  clientCatalog: { value: undefined as unknown },
}));

vi.mock('@/lib/topicCatalog', async (original) => ({
  ...(await original<typeof import('@/lib/topicCatalog')>()),
  fetchTopicCatalog: vi.fn(async () => catalog),
}));
vi.mock('@/lib/seoCatalog', () => ({
  fetchPublicPosts: vi.fn(async () =>
    Object.values(catalog.category)
      .flatMap((value) => value.Topics)
      .map((tag, index) => ({
        blog_id: 'post' + index,
        title: tag,
        tags: [tag],
      }))
  ),
}));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ isSuccess: false }),
}));
vi.mock('@/hooks/user/useUser', () => ({ default: () => ({}) }));
vi.mock('@/hooks/user/usetGetAllCategories', () => ({
  default: () => ({
    categories: clientCatalog.value,
    isLoading: !clientCatalog.value,
  }),
}));
vi.mock('@/app/topics/explore/components/AddTopicDialog', () => ({
  AddTopicForm: () => null,
}));

afterEach(() => {
  cleanup();
  clientCatalog.value = undefined;
  vi.mocked(fetchPublicPosts).mockReset();
  vi.mocked(fetchPublicPosts).mockImplementation(
    async () =>
      Object.values(catalog.category)
        .flatMap((value) => value.Topics)
        .map((tag, index) => ({
          blog_id: 'post' + index,
          title: tag,
          tags: [tag],
        })) as never
  );
});

// Observe React's decision before preventing jsdom's unsupported real navigation.
function clickWithNavigationGuard(link: HTMLElement, options = {}) {
  let intercepted: boolean | undefined;
  document.addEventListener(
    'click',
    (event) => {
      intercepted = event.defaultPrevented;
      event.preventDefault();
    },
    { once: true }
  );
  fireEvent.click(link, options);
  return intercepted;
}

describe('topic directory crawlable continuation', () => {
  it('offers a real continuation before the client catalog loads, retaining six visible topics', async () => {
    const html = renderToStaticMarkup(
      await ExploreTopicsPage({ searchParams: {} })
    );
    expect(html).toContain('expanded=Technology');
    expect(html).toContain('Show All (8)');
    expect(html).not.toContain('href="/topics/kubernetes"');
  });

  it('follows the same-route continuation to server-render topics beyond the first six', async () => {
    const html = renderToStaticMarkup(
      await ExploreTopicsPage({
        searchParams: { expanded: 'Technology & engineering' },
      })
    );
    expect(html).toContain('href="/topics/kubernetes"');
    expect(html).toContain('href="/topics/databases"');
    expect(html).not.toContain('href="/topics/history"');
    expect(html).toContain('Show Less');
  });

  it.each([
    undefined,
    'Unknown',
    ['Culture', 'Technology & engineering'],
    '__proto__',
    '<script>',
  ])('keeps invalid or repeated expansion values collapsed: %s', (expanded) => {
    const state = buildTopicExplorerState(catalog, expanded);
    expect(state.expandedCategory).toBeUndefined();
    expect(
      state.initialCategories.category['Technology & engineering'].Topics
    ).toHaveLength(6);
  });

  it('copies only the selected full category, keeps counts and leaves the source untouched', () => {
    const before = JSON.stringify(catalog);
    const state = buildTopicExplorerState(catalog, 'Technology & engineering');
    expect(
      state.initialCategories.category['Technology & engineering'].Topics
    ).toHaveLength(8);
    expect(state.initialCategories.category.Culture.Topics).toHaveLength(6);
    expect(state.topicCounts.Culture).toBe(7);
    expect(JSON.stringify(catalog)).toBe(before);
  });

  it('keeps inline expand/collapse and control styling when the full client catalog is ready', () => {
    clientCatalog.value = catalog;
    const state = buildTopicExplorerState(catalog);
    const view = render(<TopicsExplorerClient {...state} />);
    const expand = view.getByRole('link', { name: 'Show All (8)' });
    expect(expand.getAttribute('href')).toContain('expanded=Technology');
    expect(view.queryByRole('link', { name: 'Kubernetes' })).toBeNull();
    const originalClass = expand.className;
    expect(fireEvent.click(expand)).toBe(false);
    expect(view.getByRole('link', { name: 'Kubernetes' })).toBeTruthy();
    const collapse = view.getByRole('link', { name: 'Show Less' });
    expect(collapse.className).toBe(originalClass);
    fireEvent.click(collapse);
    expect(view.queryByRole('link', { name: 'Kubernetes' })).toBeNull();
  });

  it('leaves normal navigation available while only the compact server catalog is loaded', () => {
    const view = render(
      <TopicsExplorerClient {...buildTopicExplorerState(catalog)} />
    );
    expect(
      clickWithNavigationGuard(view.getByRole('link', { name: 'Show All (8)' }))
    ).toBe(false);
    expect(view.queryByRole('link', { name: 'Kubernetes' })).toBeNull();
  });

  it.each([6, 7])(
    'retains the server continuation when stale client data has only %s topics',
    (count) => {
      clientCatalog.value = {
        category: {
          ...catalog.category,
          'Technology & engineering': {
            Topics: catalog.category['Technology & engineering'].Topics.slice(
              0,
              count
            ),
          },
        },
      };
      const view = render(
        <TopicsExplorerClient {...buildTopicExplorerState(catalog)} />
      );
      const expand = view.getByRole('link', { name: 'Show All (8)' });
      expect(clickWithNavigationGuard(expand)).toBe(false);
      expect(view.queryByRole('link', { name: 'Databases' })).toBeNull();
    }
  );

  it('does not intercept modified clicks to the expanded server view', () => {
    clientCatalog.value = catalog;
    const view = render(
      <TopicsExplorerClient {...buildTopicExplorerState(catalog)} />
    );
    expect(
      clickWithNavigationGuard(
        view.getByRole('link', { name: 'Show All (8)' }),
        {
          ctrlKey: true,
        }
      )
    ).toBe(false);
    expect(view.queryByRole('link', { name: 'Kubernetes' })).toBeNull();
  });
});

it('hides topics without eligible public posts in server HTML and after the full taxonomy hydrates', async () => {
  vi.mocked(fetchPublicPosts).mockResolvedValue([
    { blog_id: 'go', title: 'Go systems', tags: ['Go'] },
    {
      blog_id: 'hidden',
      title: 'Hidden',
      tags: ['AI'],
      audience: 'group_only',
    },
    { blog_id: 'draft', title: 'Draft', tags: ['Art'], is_draft: true },
  ] as never);
  const page = await ExploreTopicsPage({ searchParams: {} });
  const html = renderToStaticMarkup(page);
  expect(html).toContain('href="/topics/go"');
  expect(html).not.toContain('href="/topics/ai"');
  clientCatalog.value = catalog;
  const view = render(page);
  expect(view.queryByRole('link', { name: 'AI' })).toBeNull();
  expect(view.queryByRole('link', { name: 'Art' })).toBeNull();
  expect(
    view
      .getByRole('link', { name: 'Technology & engineering' })
      .getAttribute('href')
  ).toBe('/topics/technology-engineering?view=category');
  expect(view.queryByRole('heading', { name: 'Culture' })).toBeNull();
});
