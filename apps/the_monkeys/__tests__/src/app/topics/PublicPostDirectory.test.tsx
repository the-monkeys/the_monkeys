import ExploreTopicsPage, { generateMetadata } from '@/app/topics/explore/page';
import { fetchPublicTopicPage } from '@/lib/publicTopicPage';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/constants/api', () => ({ LIVE_URL: 'https://monkeys.com.co' }));
vi.mock('@/lib/publicTopicPage', async (original) => ({
  ...(await original<typeof import('@/lib/publicTopicPage')>()),
  fetchPublicTopicPage: vi.fn(),
}));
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
  permanentRedirect: (path: string) => {
    throw new Error('NEXT_REDIRECT:' + path);
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchPublicTopicPage).mockResolvedValue({
    posts: [{ blog_id: 'article1', title: 'Authored article', tags: ['Go'] }],
  } as never);
});

describe('Topics landing page scope', () => {
  it('keeps topic discovery without an article archive or duplicate promotion', async () => {
    const html = renderToStaticMarkup(
      await ExploreTopicsPage({ searchParams: {} })
    );
    expect(html).toContain('Existing topic directory');
    expect(html).not.toContain('All articles');
    expect(html).not.toContain('Learning and creator tools');
    expect(html).not.toContain('href="/learn"');
    expect(html).not.toContain('href="/snapshot"');
    expect(html).not.toContain('href="/blog/');
  });

  it('generates the Topics canonical without fetching article metadata', async () => {
    const metadata = await generateMetadata({});
    expect(metadata.title).toEqual({ absolute: 'Explore Topics | Monkeys' });
    expect(metadata.alternates?.canonical).toBe(
      'https://monkeys.com.co/topics/explore'
    );
    expect(fetchPublicTopicPage).not.toHaveBeenCalled();
  });

  it.each(['1', '2', '0', ['2', '3']])(
    'redirects retired article pagination to Topics before fetching: %j',
    async (postsPage) => {
      await expect(
        ExploreTopicsPage({ searchParams: { postsPage } })
      ).rejects.toThrow('NEXT_REDIRECT:/topics/explore');
      expect(fetchPublicTopicPage).not.toHaveBeenCalled();
    }
  );

  it('does not disguise an article-source failure as an empty topic catalogue', async () => {
    vi.mocked(fetchPublicTopicPage).mockRejectedValue(
      new Error('catalogue unavailable')
    );
    await expect(ExploreTopicsPage({ searchParams: {} })).rejects.toThrow(
      'catalogue unavailable'
    );
  });
});
