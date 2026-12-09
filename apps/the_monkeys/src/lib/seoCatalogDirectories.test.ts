import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchPublicEvents, fetchPublicGroups } from './seoCatalog';

afterEach(() => vi.unstubAllGlobals());

const row = (id: number) => ({
  id,
  title: `Event ${id}`,
  name: `Group ${id}`,
  slug: `entry-${id}`,
  event_type: 'virtual',
  status: 'published',
  visibility: 'public',
});

describe.each([
  ['events', fetchPublicEvents],
  ['groups', fetchPublicGroups],
] as const)('%s public catalogue traversal', (kind, collect) => {
  it('uses supported page sizes for oversized caller requests', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const url = new URL(input);
        const limit = Number(url.searchParams.get('limit'));
        if (limit > 100)
          return new Response('unsupported limit', { status: 400 });
        return Response.json({ [kind]: [row(1)], total: 1 });
      })
    );
    expect((await collect(200)).map((item) => item.id)).toEqual([1]);
  });

  it('preserves legacy omitted totals and null empty lists', async () => {
    const pages = [{ [kind]: [row(1), row(2)] }, { [kind]: [row(3)] }];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(pages.shift()))
    );
    expect((await collect(2)).map((item) => item.id)).toEqual([1, 2, 3]);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ [kind]: null }))
    );
    expect(await collect()).toEqual([]);
  });

  it.each([
    [
      'repeated page',
      [
        { [kind]: [row(1)], total: 3 },
        { [kind]: [row(1)], total: 3 },
      ],
    ],
    [
      'premature empty',
      [
        { [kind]: [row(1)], total: 3 },
        { [kind]: [], total: 3 },
      ],
    ],
    ['duplicate identities', [{ [kind]: [row(1), row(1)], total: 2 }]],
    [
      'overlapping pages',
      [
        { [kind]: [row(1), row(2)], total: 4 },
        { [kind]: [row(2), row(3)], total: 4 },
      ],
    ],
    [
      'changing total',
      [
        { [kind]: [row(1)], total: 3 },
        { [kind]: [row(2)], total: 2 },
      ],
    ],
    ['excess rows', [{ [kind]: [row(1), row(2)], total: 1 }]],
    ['invalid list', [{ [kind]: 'invalid', total: 1 }]],
    ['invalid row identity', [{ [kind]: [{ ...row(1), id: null }], total: 1 }]],
    [
      'error payload',
      [{ [kind]: [], total: 0, error: 'temporarily unavailable' }],
    ],
  ])(
    'rejects %s instead of declaring completeness',
    async (_name, responses) => {
      const pages = [...responses];
      vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
          Response.json(pages.shift() ?? { [kind]: [], total: 3 })
        )
      );
      await expect(collect(2)).rejects.toThrow(
        /catalog|invalid|incomplete|progress/i
      );
    }
  );

  it.each([-1, null, '45', 1.5])(
    'rejects a present invalid total: %j',
    async (total) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ [kind]: [row(1)], total }))
      );
      await expect(collect()).rejects.toThrow(/total|incomplete/i);
    }
  );

  it.each([404, 503])('rejects upstream status %s', async (status) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('unavailable', { status }))
    );
    await expect(collect()).rejects.toThrow(/catalog|request|unavailable/i);
  });

  it('advances across fully masked pages using the API-visible raw total', async () => {
    // SQL visibility filters run before count/limit. Gateway moderation keeps
    // those page slots while replacing their content; client safety excludes them.
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const offset = Number(new URL(input).searchParams.get('offset'));
        if (offset === 0)
          return Response.json({
            [kind]: [
              { ...row(1), is_nsfw: true },
              { ...row(2), content_unavailable: true },
            ],
            total: 3,
          });
        if (offset === 2) return Response.json({ [kind]: [row(3)], total: 3 });
        throw new Error(
          'Unexpected offset: must advance by raw rows, not public results'
        );
      })
    );
    expect((await collect(2)).map((item) => item.id)).toEqual([3]);
  });

  it.each([{}, { total: 0 }])(
    'accepts protobuf omitted empty lists: %j',
    async (envelope) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json(envelope))
      );
      await expect(collect()).resolves.toEqual([]);
    }
  );

  it('advances past actual gateway not-found masks without numeric IDs', async () => {
    // moderation/filter.go applyRating clears the record for not_found, keeping
    // only slug, the unavailable label and content_unavailable=true.
    const mask =
      kind === 'events'
        ? {
            slug: 'gone',
            title: 'Content unavailable',
            content_unavailable: true,
          }
        : {
            slug: 'gone',
            name: 'Content unavailable',
            content_unavailable: true,
          };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const offset = Number(new URL(input).searchParams.get('offset'));
        if (offset === 0)
          return Response.json({
            [kind]: [mask, { ...row(3), is_nsfw: true }],
            total: 3,
          });
        if (offset === 2) return Response.json({ [kind]: [row(3)], total: 3 });
        throw new Error('Unexpected offset after gateway masks');
      })
    );
    expect((await collect(2)).map((item) => item.id)).toEqual([3]);
  });

  it('excludes an ID-less nested sensitive rating before validating public identities', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          [kind]: [{ content_rating: { is_nsfw: true } }, row(4)],
          total: 2,
        })
      )
    );
    expect((await collect()).map((item) => item.id)).toEqual([4]);
  });

  it.each([
    { total: 1 },
    { message: 'upstream failure' },
    { total: 0, error: 'unavailable' },
    { total: 0, message: 'unavailable' },
  ])(
    'rejects a missing-list error or incomplete envelope: %j',
    async (envelope) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json(envelope))
      );
      await expect(collect()).rejects.toThrow(/catalog|incomplete|invalid/i);
    }
  );

  it.each([{}, null, [], { content_unavailable: 'true' }])(
    'rejects an unmarked malformed row: %j',
    async (value) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ [kind]: [value], total: 1 }))
      );
      await expect(collect()).rejects.toThrow(/identity|invalid/i);
    }
  );
});
