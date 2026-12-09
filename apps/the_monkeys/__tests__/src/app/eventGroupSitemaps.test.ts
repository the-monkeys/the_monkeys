import eventsSitemap from '@/app/events/sitemap';
import groupsSitemap from '@/app/groups/sitemap';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

describe.each([
  ['events', eventsSitemap],
  ['groups', groupsSitemap],
] as const)('%s sitemap catalogue completeness', (kind, sitemap) => {
  it('includes all 45 public records when unsupported limit=200 would return only 20', async () => {
    const rows = Array.from({ length: 48 }, (_, index) => ({
      id: index + 1,
      slug: `entry-${index + 1}`,
      title: `Event ${index + 1}`,
      name: `Group ${index + 1}`,
      event_type: 'virtual',
      status: 'published',
      visibility:
        index === 45 ? 'private' : index === 46 ? 'unlisted' : 'public',
      ...(index === 47 ? { is_nsfw: true } : {}),
    }));
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const url = new URL(input);
        const requested = Number(url.searchParams.get('limit'));
        // Reproduce the gateway/database contract, including its fallback to 20.
        const limit =
          requested > 0 && requested <= 100 ? Math.min(requested, 20) : 20;
        const offset = Number(url.searchParams.get('offset'));
        return Response.json({
          [kind]: rows.slice(offset, offset + limit),
          total: rows.length,
        });
      })
    );
    const entries = await sitemap();
    expect(entries).toHaveLength(45);
    expect(entries[44].url).toBe(`https://monkeys.com.co/${kind}/entry-45`);
    expect(entries.some((entry) => /entry-(46|47|48)$/.test(entry.url))).toBe(
      false
    );
  });

  it('does not return a successful partial sitemap after an upstream outage', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const offset = Number(new URL(input).searchParams.get('offset'));
        return offset === 0
          ? Response.json({
              [kind]: [
                {
                  id: 1,
                  slug: 'first',
                  title: 'First',
                  name: 'First',
                  event_type: 'virtual',
                  status: 'published',
                  visibility: 'public',
                },
              ],
              total: 2,
            })
          : new Response('unavailable', { status: 503 });
      })
    );
    await expect(sitemap()).rejects.toThrow(/catalog|request|unavailable/i);
  });

  it.each([404, 503])(
    'propagates first-page status %s instead of returning an empty successful sitemap',
    async (status) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('unavailable', { status }))
      );
      await expect(sitemap()).rejects.toThrow(/catalog|request|unavailable/i);
    }
  );

  it.each(['premature empty', 'repeated page'])(
    'propagates %s after partial progress',
    async (failure) => {
      const first = {
        id: 1,
        slug: 'first',
        title: 'First',
        name: 'First',
        event_type: 'virtual',
        status: 'published',
        visibility: 'public',
      };
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: string) => {
          const offset = Number(new URL(input).searchParams.get('offset'));
          return Response.json({
            [kind]: offset === 0 || failure === 'repeated page' ? [first] : [],
            total: 2,
          });
        })
      );
      await expect(sitemap()).rejects.toThrow(/incomplete|repeated|overlap/i);
    }
  );

  it('returns an empty sitemap only for a verified empty catalogue', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ [kind]: [], total: 0 }))
    );
    await expect(sitemap()).resolves.toEqual([]);
  });
});

describe('event sitemap modification evidence', () => {
  it.each([
    {
      name: 'updated timestamp',
      updated_at: '2026-11-21T09:00:00Z',
      created_at: '2026-11-20T09:00:00Z',
      expected: '2026-11-21T09:00:00.000Z',
    },
    {
      name: 'protobuf update timestamp',
      updated_at: { seconds: 1795165200, nanos: 123000000 },
      created_at: '2026-11-01T09:00:00Z',
      expected: '2026-11-20T09:00:00.123Z',
    },
    {
      name: 'creation timestamp',
      updated_at: undefined,
      created_at: '2026-11-20T14:30:00+05:30',
      expected: '2026-11-20T09:00:00.000Z',
    },
    {
      name: 'malformed update fallback',
      updated_at: { seconds: 1e30 },
      created_at: '2026-11-20T09:00:00Z',
      expected: '2026-11-20T09:00:00.000Z',
    },
    {
      name: 'invalid calendar update fallback',
      updated_at: '2026-11-31T09:00:00Z',
      created_at: '2026-11-20T09:00:00Z',
      expected: '2026-11-20T09:00:00.000Z',
    },
    {
      name: 'missing evidence',
      updated_at: undefined,
      created_at: undefined,
      expected: undefined,
    },
    {
      name: 'invalid evidence',
      updated_at: 'invalid',
      created_at: { seconds: 'invalid' },
      expected: undefined,
    },
    {
      name: 'invalid calendar creation',
      updated_at: null,
      created_at: '2026-11-31T09:00:00Z',
      expected: undefined,
    },
  ])(
    'uses $name without treating the event start as a modification',
    async ({ updated_at, created_at, expected }) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
          Response.json({
            events: [
              {
                id: 9,
                slug: 'future-event',
                title: 'Future event',
                event_type: 'virtual',
                status: 'published',
                visibility: 'public',
                start_time: '2027-01-20T10:00:00Z',
                updated_at,
                created_at,
              },
            ],
            total: 1,
          })
        )
      );
      const entries = await eventsSitemap();
      expect(entries).toHaveLength(1);
      expect(entries[0].url).toBe('https://monkeys.com.co/events/future-event');
      expect(entries[0].lastModified).toEqual(
        expected ? new Date(expected) : undefined
      );
    }
  );
});
