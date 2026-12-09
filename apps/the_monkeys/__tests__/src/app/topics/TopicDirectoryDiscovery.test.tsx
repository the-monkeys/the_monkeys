import TopicsExplorerClient from '@/app/topics/explore/TopicsExplorerClient';
import ExploreTopicsPage from '@/app/topics/explore/page';
import { fetchPublicTopicPage } from '@/lib/publicTopicPage';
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
vi.mock('@/lib/publicTopicPage', async (original) => ({
  ...(await original<typeof import('@/lib/publicTopicPage')>()),
  fetchPublicTopicPage: vi.fn(async () => ({
    posts: Object.values(catalog.category)
      .flatMap((value) => value.Topics)
      .map((tag, index) => ({
        blog_id: 'post' + index,
        title: tag,
        tags: [tag],
      })),
  })),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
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
  vi.mocked(fetchPublicTopicPage).mockReset();
  vi.mocked(fetchPublicTopicPage).mockImplementation(
    async () =>
      ({
        posts: Object.values(catalog.category)
          .flatMap((value) => value.Topics)
          .map((tag, index) => ({
            blog_id: 'post' + index,
            title: tag,
            tags: [tag],
          })),
      }) as never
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
  vi.mocked(fetchPublicTopicPage).mockResolvedValue({
    posts: [
      { blog_id: 'go', title: 'Go systems', tags: ['Go'] },
      {
        blog_id: 'hidden',
        title: 'Hidden',
        tags: ['AI'],
        audience: 'group_only',
      },
      { blog_id: 'draft', title: 'Draft', tags: ['Art'], is_draft: true },
    ],
  } as never);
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

describe('alphabet navigation only offers populated public categories', () => {
  it('only renders category initials that survive public visibility filtering', () => {
    clientCatalog.value = catalog;
    const view = render(
      <TopicsExplorerClient
        {...buildTopicExplorerState(catalog)}
        publicTopicLabels={['Go']}
      />
    );
    expect(view.getByRole('button', { name: 'All' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'T' })).toBeTruthy();
    expect(view.queryByRole('button', { name: 'C' })).toBeNull();
    expect(view.queryByRole('button', { name: 'B' })).toBeNull();
    fireEvent.click(view.getByRole('button', { name: 'T' }));
    expect(view.getByRole('link', { name: 'Go' })).toBeTruthy();
    fireEvent.click(view.getByRole('button', { name: 'All' }));
    expect(view.getByRole('link', { name: 'Go' })).toBeTruthy();
  });
  it('hides the complete alphabet when there are no eligible public topics', () => {
    clientCatalog.value = catalog;
    const view = render(
      <TopicsExplorerClient
        initialCategories={{ category: {} }}
        publicTopicLabels={[]}
      />
    );
    expect(view.queryByRole('button', { name: 'All' })).toBeNull();
    expect(view.queryByRole('button', { name: 'T' })).toBeNull();
    expect(view.getByText('No topics available at this moment.')).toBeTruthy();
  });
  it('does not expose letters for empty categories before client hydration', () => {
    const view = render(
      <TopicsExplorerClient
        initialCategories={{
          category: { Business: { Topics: [] }, Tech: { Topics: ['Go'] } },
        }}
      />
    );
    expect(view.queryByRole('button', { name: 'B' })).toBeNull();
    expect(view.getByRole('button', { name: 'T' })).toBeTruthy();
    expect(view.queryByRole('heading', { name: 'Business' })).toBeNull();
  });
  it('matches category initials without depending on letter case or edge spaces', () => {
    const view = render(
      <TopicsExplorerClient
        initialCategories={{ category: { ' technology ': { Topics: ['Go'] } } }}
      />
    );
    fireEvent.click(view.getByRole('button', { name: 'T' }));
    expect(view.getByRole('link', { name: 'Go' })).toBeTruthy();
  });
  it('returns to all available categories if the selected letter disappears', () => {
    clientCatalog.value = catalog;
    const props = buildTopicExplorerState(catalog);
    const view = render(
      <TopicsExplorerClient {...props} publicTopicLabels={['Go', 'Art']} />
    );
    fireEvent.click(view.getByRole('button', { name: 'C' }));
    expect(view.queryByRole('link', { name: 'Go' })).toBeNull();
    view.rerender(
      <TopicsExplorerClient {...props} publicTopicLabels={['Go']} />
    );
    expect(view.queryByRole('button', { name: 'C' })).toBeNull();
    expect(view.getByRole('link', { name: 'Go' })).toBeTruthy();
  });
});

describe('topic directory search', () => {
  it('finds a topic and clears back to the full public directory', () => {
    clientCatalog.value = catalog;
    const view = render(
      <TopicsExplorerClient {...buildTopicExplorerState(catalog)} />
    );
    fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
      target: { value: ' go ' },
    });
    expect(view.getByRole('link', { name: 'Go' })).toBeTruthy();
    expect(view.queryByRole('link', { name: 'Art' })).toBeNull();
    expect(view.queryByRole('button', { name: 'C' })).toBeNull();
    fireEvent.click(view.getByRole('button', { name: 'Clear topic search' }));
    expect(view.getByRole('link', { name: 'Art' })).toBeTruthy();
  });
  it('matches a category name without hiding its eligible topics', () => {
    const view = render(
      <TopicsExplorerClient {...buildTopicExplorerState(catalog)} />
    );
    fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
      target: { value: 'culture' },
    });
    expect(view.getByRole('link', { name: 'Art' })).toBeTruthy();
    expect(view.queryByRole('link', { name: 'Go' })).toBeNull();
  });
  it('searches beyond the first six server topics without waiting for a client fetch', () => {
    const view = render(
      <TopicsExplorerClient
        {...buildTopicExplorerState(catalog)}
        authorCategories={catalog}
        publicTopicLabels={Object.values(catalog.category).flatMap(
          (c) => c.Topics
        )}
      />
    );
    fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
      target: { value: 'Kubernetes' },
    });
    expect(view.getByRole('link', { name: 'Kubernetes' })).toBeTruthy();
  });
  it('does not restore private or empty topics through search', () => {
    clientCatalog.value = catalog;
    const view = render(
      <TopicsExplorerClient
        {...buildTopicExplorerState(catalog)}
        publicTopicLabels={['Go']}
      />
    );
    fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
      target: { value: 'AI' },
    });
    expect(view.queryByRole('link', { name: 'AI' })).toBeNull();
    expect(view.queryByRole('button', { name: 'All' })).toBeNull();
    expect(view.getByText('No topics found.')).toBeTruthy();
  });
});
