import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fetchPublicCatalogPartition,
  fetchPublicCatalogPartitions,
  fetchPublicPostById,
  fetchRecentPublicPosts,
  normalizePublicEvents,
  normalizePublicGroups,
  normalizePublicPosts,
} from './seoCatalog';

describe('SEO public catalogs', () => {
  it('loads a bounded recent feed even when the public catalog exceeds ten thousand posts', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        blogs: [{ blog_id: 'recent', title: 'Recent post' }],
        total_blogs: 10001,
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    expect(
      (await fetchRecentPublicPosts()).map((post) => post.blog_id)
    ).toEqual(['recent']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('limit=100&offset=0');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('filters malformed posts before sitemap and feed generation', () => {
    expect(
      normalizePublicPosts({
        blogs: [
          {
            blog_id: '1',
            title: 'Valid Post',
            first_image: '',
            first_paragraph: 'Useful summary',
            owner_account_id: 'author-1',
            published_time: '2026-09-10T10:00:00.000Z',
            tags: ['AI'],
          },
          { blog_id: null, title: 'Missing ID' },
          { blog_id: '2', title: '' },
          null,
        ],
      })
    ).toEqual([
      {
        blog_id: '1',
        title: 'Valid Post',
        first_image: '',
        first_paragraph: 'Useful summary',
        owner_account_id: 'author-1',
        published_time: '2026-09-10T10:00:00.000Z',
        tags: ['AI'],
      },
    ]);
  });

  it('excludes members-only posts from sitemap and RSS catalogs', () => {
    const posts = normalizePublicPosts({
      blogs: [
        { blog_id: 'old', title: 'Old public post' },
        { blog_id: 'public', title: 'Public post', audience: 'public' },
        {
          blog_id: 'private',
          title: 'Members post',
          audience: 'group_only',
        },
      ],
    });

    expect(posts.map((post) => post.blog_id)).toEqual(['old', 'public']);
  });

  it('fails closed for private, unlisted, incomplete, and malformed events', () => {
    const events = normalizePublicEvents({
      events: [
        {
          id: 1,
          title: 'Public event',
          slug: 'public-event',
          event_type: 'virtual',
          status: 'published',
          visibility: 'public',
        },
        {
          id: 2,
          title: 'Private event',
          slug: 'private-event',
          event_type: 'virtual',
          status: 'published',
          visibility: 'private',
        },
        {
          id: 3,
          title: 'Missing visibility',
          slug: 'missing-visibility',
          event_type: 'virtual',
          status: 'published',
        },
        { id: 4, title: 'Draft', slug: 'draft', visibility: 'public' },
        null,
      ],
    });

    expect(events.map((event) => event.slug)).toEqual(['public-event']);
    expect(normalizePublicEvents({ events: 'invalid' })).toEqual([]);
  });

  it('keeps only explicit public published groups', () => {
    const groups = normalizePublicGroups({
      groups: [
        {
          id: 1,
          name: 'Public group',
          slug: 'public-group',
          visibility: 'public',
          status: 'published',
        },
        {
          id: 2,
          name: 'Private group',
          slug: 'private-group',
          visibility: 'private',
          status: 'published',
        },
        { id: 3, name: 'Missing status', slug: 'missing-status' },
      ],
    });

    expect(groups.map((group) => group.slug)).toEqual(['public-group']);
    expect(normalizePublicGroups({ groups: null })).toEqual([]);
  });

  it('excludes explicit drafts, archived, scheduled and unknown private audiences while preserving legacy public posts', () => {
    const blogs = [
      { blog_id: 'legacy', title: 'Legacy' },
      { blog_id: 'public', title: 'Public', audience: 'public' },
      { blog_id: 'draft', title: 'Draft', is_draft: true },
      { blog_id: 'archived', title: 'Archived', is_archived: true },
      { blog_id: 'scheduled', title: 'Scheduled', is_scheduled: true },
      { blog_id: 'other', title: 'Restricted', audience: 'private' },
    ];
    expect(normalizePublicPosts({ blogs }).map((post) => post.blog_id)).toEqual(
      ['legacy', 'public']
    );
  });
});

describe('bounded public catalog', () => {
  afterEach(() => vi.unstubAllGlobals());
  const serve = (payload: unknown) => {
    const fetcher = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => payload });
    vi.stubGlobal('fetch', fetcher);
    return fetcher;
  };
  it('returns one manifest page and preserves the continuation without fetching every post', async () => {
    const fetcher = serve({
      catalog_version: '1',
      partitions: ['60000', '60001'],
      next_partition: '60001',
    });
    expect(await fetchPublicCatalogPartitions('59999')).toEqual({
      partitions: ['60000', '60001'],
      nextPartition: '60001',
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0][0])).toContain(
      '/blog/public-catalog?partitions=1&after_partition=59999'
    );
  });
  it('loads only the selected partition and retains explicitly enabled restricted locations', async () => {
    const restricted = {
      path: '/blog/restricted-abc',
      published_time: '2026-01-01T00:00:00Z',
    };
    const fetcher = serve({
      catalog_version: '1',
      blogs: [
        { blog_id: 'public', title: 'Public' },
        { blog_id: 'private', title: 'Private', audience: 'group_only' },
      ],
      restrictedPostLocations: [restricted],
    });
    const result = await fetchPublicCatalogPartition('100001', true);
    expect(result.posts.map((post) => post.blog_id)).toEqual(['public']);
    expect(result.restricted).toEqual([restricted]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0][0])).toContain(
      '/blog/public-catalog?partition=100001&include_restricted=1'
    );
    expect((await fetchPublicCatalogPartition('100001')).restricted).toEqual(
      []
    );
  });
  it('resolves a legacy ID through one metadata-only lookup', async () => {
    const fetcher = serve({
      catalog_version: '1',
      blogs: [{ blog_id: 'old123', title: 'Current headline' }],
    });
    expect((await fetchPublicPostById('old123'))?.title).toBe(
      'Current headline'
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0][0])).toContain(
      '/blog/public-catalog?blog_id=old123'
    );
  });
  it('treats an explicit empty or protected ID lookup as missing', async () => {
    serve({ catalog_version: '1', blogs: [] });
    expect(await fetchPublicPostById('unknown')).toBeNull();
    serve({
      catalog_version: '1',
      blogs: [{ blog_id: 'hidden', title: 'Hidden', is_nsfw: true }],
    });
    expect(await fetchPublicPostById('hidden')).toBeNull();
  });
  it.each([
    { catalog_version: '0', partitions: [] },
    { catalog_version: '1', partitions: ['2', '2'] },
    { catalog_version: '1', partitions: ['2', '1'] },
    { catalog_version: '1', partitions: ['01'] },
    { catalog_version: '1', partitions: ['2'], next_partition: '1' },
    {
      catalog_version: '1',
      partitions: Array.from({ length: 5001 }, (_, i) => String(i)),
    },
  ])('rejects invalid or non-progressing manifests', async (payload) => {
    serve(payload);
    await expect(fetchPublicCatalogPartitions()).rejects.toThrow(
      /catalog|partition/i
    );
  });
  it.each([
    { catalog_version: '1', blogs: 'invalid' },
    {
      catalog_version: '1',
      blogs: Array.from({ length: 501 }, (_, i) => ({
        blog_id: String(i),
        title: 'Post',
      })),
    },
    {
      catalog_version: '1',
      blogs: [
        { blog_id: 'a', title: 'A' },
        { blog_id: 'a', title: 'A' },
      ],
    },
  ])('rejects malformed or oversized partition responses', async (payload) => {
    serve(payload);
    await expect(fetchPublicCatalogPartition('0')).rejects.toThrow(
      /catalog|partition/i
    );
  });
});
