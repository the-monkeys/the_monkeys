import {
  directoryFilters,
  directoryHasNext,
  directoryHref,
  directoryPage,
  directoryPageState,
  publicDirectoryEvents,
  publicDirectoryGroups,
} from '@/lib/directoryPageData';
import { queryKeys } from '@/lib/queryKeys';
import { QueryClient, hydrate } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/constants/api', () => ({ API_URL: 'http://127.0.0.1:8081/api/v1' }));
const event = {
  id: 1,
  title: 'Public event',
  slug: 'public-event',
  status: 'published',
  visibility: 'public',
  event_type: 'virtual',
};
const group = {
  id: 2,
  name: 'Public group',
  slug: 'public-group',
  status: 'published',
  visibility: 'public',
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('anonymous directory data', () => {
  it('keeps published/live events, removes restricted states and malformed/duplicate entries', () => {
    const events = publicDirectoryEvents([
      event,
      { ...event, id: 3, slug: 'live', status: 'live' },
      event,
      ...['private', 'unlisted', 'group_members', undefined].map(
        (visibility) => ({ ...event, id: 4, visibility })
      ),
      ...['draft', 'cancelled', 'completed'].map((status) => ({
        ...event,
        id: 5,
        status,
      })),
      { ...event, id: 6, event_type: 'invalid' },
      { ...event, slug: '' },
      null,
      {},
    ]);
    expect(events.map((item) => item.slug)).toEqual(['public-event', 'live']);
  });

  it('preserves real card prices, times, series and location while excluding nested private fields', () => {
    const [item] = publicDirectoryEvents([
      {
        ...event,
        start_time: { seconds: '1900000000', nanos: 0 },
        meeting_link: 'protected-link',
        viewer_reactions: ['love'],
        secret: 'private',
        series_id: 42,
        recurrence_text: 'Every week',
        tags: ['tech'],
        upcoming_dates: ['2030-06-10T12:00:00Z'],
        venue: {
          name: 'Public venue',
          city: 'Pune',
          secret: 'private-venue-field',
        },
        ticket_tiers: [
          {
            id: 4,
            name: 'Ticket',
            price: 99,
            capacity: 20,
            currency: 'INR',
            secret: 'private-tier-field',
          },
        ],
      },
    ]);
    expect(item).toMatchObject({
      start_time: '2030-03-17T17:46:40.000Z',
      series_id: 42,
      recurrence_text: 'Every week',
      tags: ['tech'],
      venue: { name: 'Public venue', city: 'Pune' },
      ticket_tiers: [{ price: 99, currency: 'INR' }],
    });
    expect(JSON.stringify(item)).not.toMatch(
      /protected-link|viewer_reactions|secret|private/
    );
    expect(
      publicDirectoryEvents([
        {
          ...event,
          tags: {},
          ticket_tiers: [null, {}],
          start_time: { seconds: 'bad' },
        },
      ])[0]
    ).toMatchObject({ ticket_tiers: [] });
  });

  it('retains public published groups without viewer badges or arbitrary response fields', () => {
    const groups = publicDirectoryGroups([
      {
        ...group,
        viewer_role: 'organizer',
        viewer_member_status: 'active',
        secret: 'private',
      },
      group,
      null,
      {},
      { ...group, id: 3, visibility: 'private' },
      { ...group, id: 4, status: 'archived' },
      { ...group, id: 5, name: '' },
    ]);
    expect(groups).toEqual([group]);
  });

  it('seeds only the initial filter keys and lets a successful directory survive the other failing', async () => {
    const fetch = vi.fn(async (url: string) =>
      url.includes('/events?')
        ? new Response('unavailable', { status: 503 })
        : Response.json({ groups: [group] })
    );
    vi.stubGlobal('fetch', fetch);
    const state = await directoryPageState(true);
    const client = new QueryClient();
    hydrate(client, state);
    expect(
      client.getQueryData(queryKeys.groups.list({ limit: 30, offset: 0 }))
    ).toEqual({ groups: [group] });
    expect(client.getQueryData(queryKeys.groups.list({ limit: 8 }))).toEqual({
      groups: [group],
    });
    expect(
      client.getQueryData(queryKeys.groups.list({ limit: 30, offset: 30 }))
    ).toBeUndefined();
    expect(
      client.getQueryData(
        queryKeys.groups.list({ limit: 30, offset: 0, q: 'different' })
      )
    ).toBeUndefined();
    expect(
      client.getQueryData(
        queryKeys.events.list({ limit: 12, offset: 0, date: 'upcoming' })
      )
    ).toBeUndefined();
    expect(state.queries.every((query) => query.queryKey[1] === 'list')).toBe(
      true
    );
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('distinguishes legitimate empty API lists from invalid responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ groups: null }))
    );
    expect((await directoryPageState()).queries[0].state.data).toEqual({
      groups: [],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ groups: {}, error: 'Unavailable' }))
    );
    expect((await directoryPageState()).queries).toEqual([]);
  });

  it('aborts a slow public fetch and leaves the client query available to retry', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('Aborted'))
          );
        })
    );
    vi.stubGlobal('fetch', fetch);
    const pending = directoryPageState();
    await vi.advanceTimersByTimeAsync(5000);
    expect((await pending).queries).toEqual([]);
    expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });
});

describe('directory continuation', () => {
  it('hydrates the second event page with the requested filters and backend total', async () => {
    const events = Array.from({ length: 25 }, (_, i) => ({
      ...event,
      id: i + 1,
      slug: `event-${i + 1}`,
    }));
    const fetch = vi.fn(async (url: string) => {
      const u = new URL(url);
      return Response.json(
        u.pathname.endsWith('/events')
          ? {
              events: events.slice(
                Number(u.searchParams.get('offset')),
                Number(u.searchParams.get('offset')) + 12
              ),
              total: 25,
            }
          : { groups: [] }
      );
    });
    vi.stubGlobal('fetch', fetch);
    const state = await directoryPageState(
      true,
      new URLSearchParams(
        'page=2&q=workshop&location=Pune&tags=tech&type=virtual&date=this-week&sort=popular'
      )
    );
    const client = new QueryClient();
    hydrate(client, state);
    const data = client.getQueryData<{ events: typeof events; total: number }>(
      queryKeys.events.list({
        limit: 12,
        offset: 12,
        q: 'workshop',
        location: 'Pune',
        tags: 'tech',
        type: 'virtual',
        date: 'this-week',
        sort: 'popular',
      })
    );
    expect(data?.events.map((item) => item.slug)).toEqual(
      events.slice(12, 24).map((item) => item.slug)
    );
    expect(data?.total).toBe(25);
    expect(
      fetch.mock.calls.some(
        ([url]) => new URL(url).searchParams.get('offset') === '12'
      )
    ).toBe(true);
  });

  it('hydrates group continuation without viewer or private fields', async () => {
    const groups = Array.from({ length: 61 }, (_, i) => ({
      ...group,
      id: i + 1,
      slug: `group-${i + 1}`,
      viewer_role: 'organizer',
      secret: 'do-not-serialize',
    }));
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        expect(init).toMatchObject({ credentials: 'omit', cache: 'no-store' });
        expect(init?.headers).toBeUndefined();
        const u = new URL(url);
        expect(u.searchParams.get('public_only')).toBe('1');
        return Response.json({
          groups: [
            ...groups.slice(30, 60),
            { ...group, id: 100, slug: 'hidden', visibility: 'private' },
          ],
          total: 61,
        });
      })
    );
    const state = await directoryPageState(
      false,
      new URLSearchParams('page=2&q=makers&city=Pune&topics=tech')
    );
    const client = new QueryClient();
    hydrate(client, state);
    const data = client.getQueryData<{ groups: typeof groups; total: number }>(
      queryKeys.groups.list({
        limit: 30,
        offset: 30,
        q: 'makers',
        city: 'Pune',
        topics: ['tech'],
      })
    );
    expect(data?.groups.map((item) => item.slug)).toEqual(
      groups.slice(30, 60).map((item) => item.slug)
    );
    expect(data?.total).toBe(61);
    expect(JSON.stringify(state)).not.toMatch(
      /viewer_role|do-not-serialize|hidden/
    );
  });

  it('round trips every event filter including a fixed radius and removes page one', () => {
    const filters = {
      limit: 12,
      offset: 12,
      q: 'science & art',
      location: 'Pune',
      tags: 'tech',
      type: 'in_person' as const,
      date: 'this-month' as const,
      sort: 'nearest' as const,
      user_lat: 18.52,
      user_lng: 73.85,
      radius: 50,
    };
    const href = directoryHref('events', filters, 2);
    expect(href).toContain('q=science+%26+art');
    expect(
      directoryFilters(
        'events',
        new URL(href, 'https://example.test').searchParams
      )
    ).toEqual(filters);
    expect(
      directoryHref('events', { limit: 12, offset: 12, date: 'upcoming' }, 1)
    ).toBe('/events');
    expect(
      directoryHref(
        'groups',
        { limit: 30, offset: 30, q: 'makers', city: 'Pune', topics: ['tech'] },
        1
      )
    ).toBe('/groups?q=makers&city=Pune&topics=tech');
  });

  it('bounds malformed pages and rejects repeated page parameters', () => {
    for (const value of [
      '0',
      '-1',
      '1.5',
      'no',
      '10001',
      '9007199254740993',
      '',
    ])
      expect(directoryPage(new URLSearchParams({ page: value }))).toBeNull();
    expect(directoryPage(new URLSearchParams('page=2&page=3'))).toBeNull();
    expect(directoryPage(new URLSearchParams())).toBe(1);
  });

  it('uses totals, supports older responses without totals, and stops empty or bounded pages', () => {
    expect(directoryHasNext(12, 12, 1, 13)).toBe(true);
    expect(directoryHasNext(12, 12, 1, 12)).toBe(false);
    expect(directoryHasNext(30, 30, 2, 61)).toBe(true);
    expect(directoryHasNext(30, 30, 2, 60)).toBe(false);
    expect(directoryHasNext(12, 12, 1)).toBe(true);
    expect(directoryHasNext(11, 12, 1)).toBe(false);
    expect(directoryHasNext(0, 12, 2, 100)).toBe(true);
    expect(directoryHasNext(12, 12, 10000, 999999)).toBe(false);
  });
});

it('ignores privileged and unsupported URL filters and drops nearest sorting without a usable pin', async () => {
  const params = new URLSearchParams(
    'page=2&status=draft&public_only=0&limit=100000&offset=100000&date=all&type=bad&sort=nearest&user_lat=999&user_lng=73&radius=100000'
  );
  const filters = directoryFilters('events', params);
  expect(filters).toMatchObject({ limit: 12, offset: 12, date: 'upcoming' });
  expect(filters.sort).toBeUndefined();
  expect(filters.type).toBeUndefined();
  expect(filters.user_lat).toBeUndefined();
  expect(filters.radius).toBeUndefined();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = new URL(url);
      expect(u.searchParams.get('status')).not.toBe('draft');
      expect(u.searchParams.get('limit')).not.toBe('100000');
      return Response.json(
        u.pathname.endsWith('/events')
          ? { events: [], total: 0 }
          : { groups: [], total: 0 }
      );
    })
  );
  await directoryPageState(true, params);
});

it.each(['events', 'groups'] as const)(
  'parses an explicit %s Everywhere snapshot without retaining stale city or coordinates',
  (kind) => {
    const params = new URLSearchParams(
      'scope=everywhere&q=makers&location=Pune&city=Pune&user_lat=18.52&user_lng=73.85&radius=50'
    );
    const filters =
      kind === 'events'
        ? directoryFilters('events', params)
        : directoryFilters('groups', params);
    expect(filters.offset).toBe(0);
    expect(filters.q).toBe('makers');
    expect(filters.user_lat).toBeUndefined();
    expect(filters.user_lng).toBeUndefined();
    expect(filters.radius).toBeUndefined();
    expect((filters as { location?: string }).location).toBeUndefined();
    expect((filters as { city?: string }).city).toBeUndefined();
  }
);

it.each(['events', 'groups'] as const)(
  'hydrates omitted empty %s protobuf pages with their totals',
  async (kind) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input) => {
        const url = new URL(String(input));
        return Response.json(
          url.searchParams.get('offset') === '0' ? {} : { total: 6 }
        );
      })
    );
    const state = await directoryPageState(
      kind === 'events',
      new URLSearchParams('page=2')
    );
    const data = state.queries.find(
      (query) => query.queryKey[0] === kind && query.queryKey[1] === 'list'
    )?.state.data;
    expect(data).toEqual({ [kind]: [], total: 6 });
  }
);

it('can continue across an entirely masked page when the server total proves later slots exist', () => {
  expect(directoryHasNext(0, 30, 2, 90)).toBe(true);
  expect(directoryHasNext(0, 30, 3, 90)).toBe(false);
  expect(directoryHasNext(0, 30, 2)).toBe(false);
});
