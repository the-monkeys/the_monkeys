import { generateMetadata as storyMetadata } from '@/app/orbiter/[slug]/page';
import { generateMetadata } from '@/app/orbiter/page';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  cache: (fn: unknown) => fn,
}));
vi.mock('@/app/orbiter/OrbiterFeed', () => ({}));
afterEach(() => vi.unstubAllGlobals());

const story = {
  story_id: 'a'.repeat(24),
  headline: 'New findings',
  source_name: 'Daily',
  source_url: 'https://example.org/source',
  source_published_at: '2026-12-24T03:00:00Z',
  reviewed_at: '2026-12-24T03:30:00Z',
  intro: 'Our introduction',
  is_substantive: true,
  seo_eligible: true,
  paragraphs: ['Our introduction', 'More context'],
};
const url = 'https://monkeys.com.co/orbiter';

it('gives the newsroom its own canonical, preview and crawler controls', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ headlines: [story] }))
  );
  expect(await generateMetadata({})).toMatchObject({
    alternates: { canonical: url },
    openGraph: { url, title: expect.stringContaining('Orbiter') },
    twitter: {
      card: 'summary_large_image',
      title: expect.stringContaining('Orbiter'),
    },
    robots: { index: true, googleBot: { 'max-image-preview': 'large' } },
  });
  expect(
    (await generateMetadata({ searchParams: { q: 'news' } })).robots
  ).toMatchObject({ index: false });
});

it.each([true, false])(
  'uses one request for newsroom metadata when has_briefs is %s',
  async (has_briefs) => {
    const get = vi.fn(async () =>
      Response.json({
        headlines: [{ ...story, is_substantive: false }],
        total: 50,
        has_briefs,
      })
    );
    vi.stubGlobal('fetch', get);
    expect((await generateMetadata({})).robots).toMatchObject({
      index: has_briefs,
    });
    expect(get).toHaveBeenCalledTimes(1);
  }
);

it('keeps the hub indexable when the newest headlines push briefs below the first page', async () => {
  const wire = { ...story, is_substantive: false };
  const get = vi.fn(async (endpoint: string) =>
    Response.json(
      endpoint.endsWith('limit=1&index=1')
        ? { headlines: [story], total: 1 }
        : { headlines: [wire], total: 13 }
    )
  );
  vi.stubGlobal('fetch', get);
  expect((await generateMetadata({})).robots).toMatchObject({ index: true });
  get.mockImplementation(async () =>
    Response.json({ headlines: [wire], total: 1 })
  );
  expect((await generateMetadata({})).robots).toMatchObject({ index: false });
  expect(get).toHaveBeenCalledTimes(3);
});

it('keeps the archive and unknown launch status out of search even after a new brief', async () => {
  for (const seo_eligible of [false, undefined]) {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ story: { ...story, seo_eligible } }))
    );
    const slug = 'new-findings-' + story.story_id;
    expect(await storyMetadata({ params: { slug } })).toMatchObject({
      robots: { index: false, follow: true },
      openGraph: { type: 'website' },
    });
  }
});

it('keeps stale text and article metadata off downgraded headlines', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({ story: { ...story, review_status: 'headline_only' } })
    )
  );
  const params = { slug: 'new-findings-' + story.story_id };
  expect(await storyMetadata({ params })).toMatchObject({
    robots: { index: false, follow: true },
    description: story.headline,
    openGraph: { type: 'website', description: story.headline },
    twitter: { description: story.headline },
  });
});

it('keeps article previews on Monkeys and excludes wire-only pages', async () => {
  const slug = 'new-findings-' + story.story_id;
  const canonical = url + '/' + slug;
  const get = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ story }))
    .mockResolvedValueOnce(
      Response.json({
        story: { ...story, is_substantive: false, paragraphs: [] },
      })
    );
  vi.stubGlobal('fetch', get);
  expect(await storyMetadata({ params: { slug } })).toMatchObject({
    alternates: { canonical },
    openGraph: {
      type: 'article',
      url: canonical,
      publishedTime: story.reviewed_at,
    },
    robots: { index: true },
  });
  expect((await storyMetadata({ params: { slug } })).robots).toMatchObject({
    index: false,
    follow: true,
  });
});
