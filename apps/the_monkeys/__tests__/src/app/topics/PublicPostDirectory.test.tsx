import ExploreTopicsPage, * as directoryPage from '@/app/topics/explore/page';
import { fetchPublicPosts } from '@/lib/seoCatalog';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/constants/api', () => ({ LIVE_URL: 'https://monkeys.com.co' }));
vi.mock('@/lib/seoCatalog', () => ({ fetchPublicPosts: vi.fn() }));
vi.mock('@/lib/topicCatalog', async (original) => ({
  ...(await original<typeof import('@/lib/topicCatalog')>()),
  fetchTopicCatalog: async () => ({
    category: { Technology: { Topics: ['Go'] } },
  }),
}));
vi.mock('@/app/topics/explore/TopicsExplorerClient', () => ({
  default: () => <div>Existing topic directory</div>,
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const eligible = Array.from({ length: 439 }, (_, i) => ({
  blog_id: `article${i}`,
  title: `Authored article ${i}`,
  canonical_slug: `published-url-article${i}`,
  tags: i < 8 ? [] : ['Go'],
  first_image: '',
  first_paragraph: '',
  owner_account_id: '',
  published_time: '',
}));
const blocked = [
  { is_nsfw: true },
  { content_unavailable: true },
  { content_rating: { is_nsfw: true } },
  { audience: 'group_only' },
  { audience: 'private' },
  { is_draft: true },
  { is_archived: true },
  { is_scheduled: true },
].map((flags, i) => ({
  ...eligible[0],
  blog_id: `blocked${i}`,
  title: 'Hidden title',
  ...flags,
}));
const articleLinks = (html: string) =>
  Array.from(html.matchAll(/href="(\/blog\/[^"#?]+)"/g), (match) => match[1]);
const metadata = (props: unknown) =>
  (
    directoryPage as unknown as {
      generateMetadata: (props: unknown) => Promise<any>;
    }
  ).generateMetadata(props);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchPublicPosts).mockResolvedValue([
    ...eligible,
    ...blocked,
  ] as never);
});

describe('existing topic directory public article continuation', () => {
  it('server-renders public article links including untagged posts, without protected entries', async () => {
    const html = renderToStaticMarkup(
      await ExploreTopicsPage({ searchParams: {} })
    );
    expect(html).toContain('Existing topic directory');
    expect(html).toContain('Public posts');
    expect(articleLinks(html)).toHaveLength(24);
    expect(articleLinks(html)).toContain('/blog/published-url-article0');
    expect(html).not.toContain('Hidden title');
    expect(html).not.toContain('/blog/published-url-blocked');
    expect(html).toContain('href="/topics/explore?postsPage=19"');
    expect(html).toContain('href="/topics/explore?postsPage=2"');
  });

  it('provides every one of 439 public article URLs exactly once across the real HTML pages', async () => {
    const links: string[] = [];
    for (let page = 1; page <= 19; page++) {
      const html = renderToStaticMarkup(
        await ExploreTopicsPage({
          searchParams: { postsPage: String(page) },
        } as never)
      );
      links.push(...articleLinks(html));
      expect(html).not.toContain('Hidden title');
    }
    expect(links).toHaveLength(439);
    expect(new Set(links).size).toBe(439);
    expect(links).toEqual(
      eligible.map((post) => `/blog/${post.canonical_slug}`)
    );
  });

  it('keeps each continuation self-canonical without changing the base directory identity', async () => {
    expect((await metadata({ searchParams: {} })).alternates.canonical).toBe(
      'https://monkeys.com.co/topics/explore'
    );
    const second = await metadata({
      searchParams: { postsPage: '2', expanded: 'Technology' },
    });
    expect(second.alternates.canonical).toBe(
      'https://monkeys.com.co/topics/explore?postsPage=2'
    );
    expect(second.openGraph.url).toBe(second.alternates.canonical);
    expect(second.robots).toMatchObject({ index: true, follow: true });
  });

  it.each(['0', '-1', '01', '1.5', 'Infinity', '1000000000000', ['2', '3']])(
    'rejects invalid page values without fetching the catalogue: %j',
    async (postsPage) => {
      await expect(
        ExploreTopicsPage({ searchParams: { postsPage } } as never)
      ).rejects.toThrow('NEXT_NOT_FOUND');
      expect(fetchPublicPosts).not.toHaveBeenCalled();
    }
  );

  it('does not create successful empty pages past the end', async () => {
    await expect(
      ExploreTopicsPage({ searchParams: { postsPage: '20' } } as never)
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('propagates incomplete catalogue failures rather than indexing an empty archive', async () => {
    vi.mocked(fetchPublicPosts).mockRejectedValue(
      new Error('incomplete public catalogue')
    );
    await expect(ExploreTopicsPage({ searchParams: {} })).rejects.toThrow(
      'incomplete'
    );
    await expect(metadata({ searchParams: {} })).rejects.toThrow('incomplete');
  });
});

it('keeps the article archive collapsed on the topic landing while retaining crawlable links', async () => {
  const html = renderToStaticMarkup(
    await ExploreTopicsPage({ searchParams: {} })
  );
  const disclosure = html.match(/<details[^>]*id="all-articles"[^>]*>/)?.[0];
  expect(disclosure).toBeTruthy();
  expect(disclosure).not.toContain('open=');
  expect(html).toContain('All articles');
  expect(articleLinks(html)).toHaveLength(24);
});
it('opens the article archive for existing paginated archive URLs', async () => {
  const html = renderToStaticMarkup(
    await ExploreTopicsPage({ searchParams: { postsPage: '2' } })
  );
  expect(html.match(/<details[^>]*id="all-articles"[^>]*>/)?.[0]).toContain(
    'open='
  );
  expect(articleLinks(html)).toHaveLength(24);
  expect(html).toContain('href="/topics/explore?postsPage=3"');
});

it('keeps the archive open when returning from page two to page one', async () => {
  const html = renderToStaticMarkup(
    await ExploreTopicsPage({ searchParams: { postsPage: '2' } })
  );
  expect(html).toContain('href="/topics/explore?postsPage=1"');
});
