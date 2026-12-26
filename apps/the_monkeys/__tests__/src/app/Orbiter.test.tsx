import { OrbiterFeed } from '@/app/orbiter/OrbiterFeed';
import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render as mount,
  screen,
} from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

function render(ui: React.ReactElement) {
  const client = new QueryClient();
  return mount(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ data: undefined }),
}));
it('enables the news filters only once they can receive input', () => {
  const feed = (
    <OrbiterFeed posts={[]} headlines={{ headlines: [], total: 0 }} />
  );
  const html = renderToString(
    <QueryClientProvider client={new QueryClient()}>{feed}</QueryClientProvider>
  );
  const page = new DOMParser().parseFromString(html, 'text/html');
  expect(
    page.querySelector('select[aria-label="News section"]:disabled')
  ).toBeTruthy();
  expect(page.querySelector('button[aria-pressed]:disabled')).toBeTruthy();
  render(feed);
  expect(
    screen.getByRole('button', { name: 'Briefs only' }).matches(':disabled')
  ).toBe(false);
});

it('shows only public stories with canonical links and resets topic filters', () => {
  const posts = normalizePublicPosts({
    blogs: [
      {
        blog_id: 'abc',
        title: 'The chip story',
        canonical_slug: 'chip-history-abc',
        tags: ['Technology'],
        published_time: '2026-11-10T12:00:00Z',
      },
      { blog_id: 'xyz', title: 'Earthrise', tags: ['Science'] },
      { blog_id: 'hidden', title: 'Private draft', is_draft: true },
      { blog_id: 'group', title: 'Members only', audience: 'group_only' },
      { blog_id: 'unsafe', title: 'Gated', is_nsfw: true },
    ],
  });
  render(<OrbiterFeed posts={posts} />);
  expect(screen.queryByText(/Private draft|Members only|Gated/)).toBeNull();
  expect(
    screen.getByText('The chip story').closest('a')?.getAttribute('href')
  ).toBe('/blog/chip-history-abc');
  fireEvent.click(screen.getByRole('button', { name: 'Science' }));
  expect(screen.queryByText('The chip story')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Latest' }));
  expect(screen.getByText('The chip story')).toBeDefined();
});

it('keeps a text lead when a brief has no cover and uses real article images', () => {
  const posts = normalizePublicPosts({
    blogs: [
      { blog_id: 'a1', title: 'Campus news', tags: ['Education'] },
      {
        blog_id: 'a2',
        title: 'The new banknotes',
        first_image: '/money.jpg',
        tags: ['Design'],
      },
    ],
  });
  render(<OrbiterFeed posts={posts} />);
  expect(screen.queryByText(/Bill Anders/)).toBeNull();
  expect(
    screen
      .getByText('Campus news')
      .closest('article')
      ?.querySelector('img[src*="earthrise"]')
  ).toBeNull();
  expect(
    screen.getByText('Campus news').closest('a')?.getAttribute('href')
  ).toContain('a1');
  fireEvent.click(screen.getByRole('button', { name: 'Design' }));
  expect(screen.queryByText(/Bill Anders/)).toBeNull();
  expect(screen.getByRole('img', { name: 'The new banknotes' })).toBeDefined();
});

it('distinguishes an empty search from an unavailable catalog and offers a reset', () => {
  const view = render(<OrbiterFeed posts={[]} query='stars' />);
  expect(screen.getByText('No matching briefs')).toBeDefined();
  expect(
    screen.getByRole('link', { name: 'Clear search' }).getAttribute('href')
  ).toBe('/orbiter');
  view.rerender(<OrbiterFeed posts={[]} query='stars' unavailable />);
  expect(screen.getByText('Briefs are temporarily unavailable')).toBeDefined();
  expect(screen.queryByText('No matching briefs')).toBeNull();
});

it('shows cleared headlines once with the publisher, source time and search', async () => {
  const headlines = Array.from({ length: 13 }, (_, i) => ({
    story_id: String(i).padStart(24, '0'),
    headline: `Launch ${i}`,
    source_name: 'Space Desk',
    source_url: `https://example.org/news/${i}`,
    source_published_at: '2026-01-01T09:30:00Z',
  }));
  const get = vi
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ headlines }) });
  vi.stubGlobal('fetch', get);
  const view = render(
    <OrbiterFeed
      posts={[]}
      headlines={{ headlines: headlines.slice(0, 12), total: 13 }}
    />
  );
  expect(screen.getAllByText('Space Desk')).toHaveLength(12);
  const front = screen.getByRole('region', { name: 'Top headlines' });
  const stream = screen.getByRole('region', { name: 'News stream' });
  expect(front.querySelectorAll('a')).toHaveLength(8);
  expect(stream.querySelectorAll('a')).toHaveLength(5);
  expect(stream.querySelector('img')).toBeNull();
  expect(
    screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  ).toEqual(headlines.slice(0, 12).map((h) => h.headline));
  const first = screen.getByRole('link', { name: /Launch 0/ });
  expect(first.getAttribute('href')).toBe(
    '/orbiter/launch-0-' + headlines[0].story_id
  );
  expect(first.getAttribute('target')).toBeNull();
  expect(first.querySelector('time')?.dateTime).toBe(
    headlines[0].source_published_at
  );
  fireEvent.click(screen.getByText('Show all 13 headlines'));
  expect(await screen.findByRole('link', { name: /Launch 12/ })).toBeDefined();
  expect(get.mock.calls[0][0]).toContain('limit=13');
  fireEvent.click(screen.getByText('Show fewer headlines'));
  expect(screen.queryByRole('link', { name: /Launch 12/ })).toBeNull();
  view.rerender(
    <OrbiterFeed
      key='launch 5'
      posts={[]}
      headlines={{ headlines: [headlines[5]], total: 1 }}
      query='launch 5'
    />
  );
  expect(screen.getAllByText('Space Desk')).toHaveLength(1);
  expect(screen.queryByRole('region', { name: 'News stream' })).toBeNull();
  expect(screen.queryByRole('status')).toBeNull();
});

it('leads with the newest publisher story before older briefs and filters the entire feed', async () => {
  const headlines = Array.from({ length: 4 }, (_, i) => ({
    headline: 'Market story ' + i,
    source_name: i === 3 ? 'Evening Press' : 'News Desk',
    source_url: 'https://example.org/story/' + i,
    source_published_at: new Date(Date.now() - i * 60000).toISOString(),
  }));
  const publishers = { 'News Desk': 3, 'Evening Press': 1 };
  const posts = normalizePublicPosts({
    blogs: [
      {
        blog_id: 'abc',
        title: 'Older brief',
        published_time: '2026-01-02T00:00:00Z',
      },
    ],
  });
  const get = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ headlines: [headlines[3]], total: 1, publishers }),
  });
  vi.stubGlobal('fetch', get);
  render(
    <OrbiterFeed
      posts={posts}
      headlines={{ headlines, total: 4, publishers }}
    />
  );
  expect(
    screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)
  ).toEqual([
    'Market story 0',
    'Market story 1',
    'Market story 2',
    'Market story 3',
    'Older brief',
  ]);
  fireEvent.change(
    screen.getByRole('combobox', { name: 'Filter by publisher' }),
    { target: { value: 'Evening Press' } }
  );
  expect(await screen.findByText('Market story 3')).toBeDefined();
  expect(get.mock.calls[0][0]).toContain('publisher=Evening+Press');
  expect(screen.queryByText('Market story 0')).toBeNull();
  expect(screen.getByText('Older brief')).toBeDefined();
});

it('shows an attributed illustrated lead and filters to briefs without linking out', async () => {
  const lead = {
    headline: 'Offshore oil and energy',
    source_name: 'Example',
    source_author: 'Test Author',
    source_url: 'https://example.org/oil',
    source_published_at: '2026-12-24T06:07:43Z',
    story_id: '2'.repeat(24),
    category: 'Energy',
    is_substantive: true,
    review_status: 'automated_brief',
    generated_at: '2026-12-24T06:40:00Z',
    intro: 'The opening of an independent brief.',
  };
  const wire = {
    ...lead,
    headline: 'Commodity prices',
    story_id: '3'.repeat(24),
    source_url: 'https://example.org/prices',
    review_status: 'headline_only',
    reviewed_at: lead.generated_at,
    intro: 'Withdrawn introduction',
  };
  const get = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      headlines: [{ ...lead, headline: 'Updated brief' }],
      total: 1,
    }),
  });
  vi.stubGlobal('fetch', get);
  render(
    <OrbiterFeed posts={[]} headlines={{ headlines: [lead, wire], total: 2 }} />
  );
  const link = screen.getByText(lead.headline).closest('a');
  expect(link?.getAttribute('href')).toBe(
    '/orbiter/offshore-oil-and-energy-' + lead.story_id
  );
  expect(link?.querySelector('img')?.alt).toContain('Offshore');
  expect(link?.textContent).toContain(lead.intro);
  expect(link?.textContent).toContain(lead.source_author);
  expect(link?.textContent).toContain('Automated brief');
  expect(screen.getByText('Headline only')).toBeDefined();
  expect(screen.queryByText(wire.intro)).toBeNull();
  expect(
    screen.getByText(wire.headline).closest('a')?.getAttribute('href')
  ).toMatch(/^\/orbiter\//);
  fireEvent.click(screen.getByRole('button', { name: 'Briefs only' }));
  // The first response is still pending. Only known matches should remain.
  expect(screen.getByText(lead.headline)).toBeDefined();
  expect(screen.queryByText(wire.headline)).toBeNull();
  expect(screen.getByText('Updating headlines…')).toBeDefined();
  expect(await screen.findByText('Updated brief')).toBeDefined();
  expect(screen.queryByText(/Last 7 days/)).toBeNull();
  expect(screen.queryByText(lead.headline)).toBeNull();
  expect(get.mock.calls[0][0]).toContain('index=1');
  expect(screen.queryByText(wire.headline)).toBeNull();
});

it('keeps matching headlines through a filter timeout but clears them on denial', async () => {
  vi.useFakeTimers();
  const page = {
    headlines: [
      {
        headline: 'World report',
        category: 'World',
        source_name: 'Test Wire',
        source_url: 'https://example.org/world',
        source_published_at: new Date().toISOString(),
      },
    ],
    total: 1,
    categories: { World: 1 },
  };
  const get = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => page })
    .mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError'))
    .mockResolvedValueOnce({ ok: false, status: 403 });
  vi.stubGlobal('fetch', get);
  render(<OrbiterFeed posts={[]} headlines={page} />);
  const tick = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  };
  fireEvent.click(screen.getByRole('button', { name: 'World' }));
  await tick(20);
  fireEvent.click(screen.getByRole('button', { name: 'Latest news' }));
  await tick(20);
  expect(screen.getByText('World report')).toBeDefined();
  expect(screen.getByText('Updating headlines…')).toBeDefined();
  await tick(1000);
  expect(screen.queryByText('World report')).toBeNull();
  expect(get).toHaveBeenCalledTimes(3);
});

it('upgrades a headline in place, preserves the brief on failure and drops withdrawals', async () => {
  vi.useFakeTimers();
  const story = {
    headline: 'Just published',
    story_id: '1'.repeat(24),
    source_name: 'Test Wire',
    source_url: 'https://example.org/new',
    source_published_at: new Date().toISOString(),
  };
  const brief = {
    ...story,
    is_substantive: true,
    review_status: 'automated_brief',
    generated_at: new Date().toISOString(),
    intro: 'New context for this story.',
  };
  const get = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ headlines: [story], total: 501 }))
    .mockResolvedValueOnce(Response.json({ headlines: [brief], total: 501 }))
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ headlines: [] }) });
  vi.stubGlobal('fetch', get);
  render(<OrbiterFeed posts={[]} headlines={{ headlines: [], total: 0 }} />);
  const tick = async () => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5050);
    });
  };
  await tick();
  const href = '/orbiter/just-published-' + story.story_id;
  expect(
    screen.getByRole('link', { name: /Just published/ }).getAttribute('href')
  ).toBe(href);
  expect(screen.queryByText('Automated brief')).toBeNull();
  expect(screen.getByText('Headline only')).toBeDefined();
  expect(screen.getByText('501')).toBeDefined();
  await tick();
  expect(screen.queryByText('Headline only')).toBeNull();
  expect(
    screen.getByRole('link', { name: /Automated brief/ }).getAttribute('href')
  ).toBe(href);
  expect(screen.getByText(brief.intro)).toBeDefined();
  await tick();
  expect(screen.getByText('Test Wire')).toBeDefined();
  expect(screen.getByText(brief.intro)).toBeDefined();
  await tick();
  expect(screen.queryByText('Test Wire')).toBeNull();
  expect(screen.queryByText(brief.intro)).toBeNull();
  expect(get).toHaveBeenCalledTimes(4);
});
