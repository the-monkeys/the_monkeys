import type { ReactNode } from 'react';

import EventsPageClient from '@/app/events/EventsPageClient';
import GroupsPageClient from '@/app/groups/GroupsPageClient';
import { queryKeys } from '@/lib/queryKeys';
import { listAttendingEvents, listEvents } from '@/services/events/eventsApi';
import { listGroups, listUserGroups } from '@/services/groups/groupsApi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const control = vi.hoisted(() => ({
  location: {
    city: '',
    countryName: '',
    latitude: 0,
    longitude: 0,
    isLoading: true,
  },
  session: undefined as
    | { username: string; account_id: string; email: string }
    | undefined,
  params: new URLSearchParams(),
  push: vi.fn(),
}));
vi.mock('@/hooks/useIPLocation', () => ({
  useIPLocation: () => control.location,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: control.push }),
  usePathname: () => '/events',
  useSearchParams: () => control.params,
}));
vi.mock('@/constants/api', () => ({ LIVE_URL: 'http://127.0.0.1:3000' }));
vi.mock('@/components/icon', () => ({ default: () => null }));
vi.mock('@/services/events/eventsApi', () => ({
  listEvents: vi.fn(async () => ({
    events: [
      {
        id: 3,
        slug: 'matching-event',
        title: 'Matching event',
        visibility: 'public',
        status: 'published',
        event_type: 'virtual',
      },
    ],
  })),
  listUserEvents: vi.fn(async () => ({ events: [] })),
  listAttendingEvents: vi.fn(async () => ({ events: [] })),
}));
vi.mock('@/services/groups/groupsApi', () => ({
  listGroups: vi.fn(async () => ({
    groups: [
      {
        id: 4,
        slug: 'matching-group',
        name: 'Matching group',
        visibility: 'public',
        status: 'published',
      },
    ],
  })),
  listUserGroups: vi.fn(async () => ({
    groups: [
      {
        id: 5,
        slug: 'private-member-group',
        name: 'Private member group',
        visibility: 'private',
        status: 'published',
      },
    ],
  })),
}));
vi.mock('@/components/events/discover/CommunityGroups', () => ({
  CommunityGroups: () => <div>Group browser</div>,
}));

function client() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  qc.setQueryDefaults(queryKeys.auth.session(), { staleTime: Infinity });
  qc.setQueryData(queryKeys.auth.session(), control.session ?? null);
  qc.setQueryData(
    queryKeys.events.list({ limit: 12, offset: 0, date: 'upcoming' }),
    {
      events: [
        {
          id: 1,
          slug: 'ssr-event',
          title: 'SSR event',
          visibility: 'public',
          status: 'published',
          event_type: 'virtual',
        },
      ],
    }
  );
  const groups = [
    {
      id: 2,
      slug: 'ssr-group',
      name: 'SSR group',
      visibility: 'public',
      status: 'published',
    },
  ];
  qc.setQueryData(queryKeys.groups.list({ limit: 30, offset: 0 }), { groups });
  qc.setQueryData(queryKeys.groups.list({ limit: 8 }), { groups });
  return qc;
}
function view(node: ReactNode, qc: QueryClient) {
  return <QueryClientProvider client={qc}>{node}</QueryClientProvider>;
}

const defaultListEvents = vi.mocked(listEvents).getMockImplementation()!;
const defaultListGroups = vi.mocked(listGroups).getMockImplementation()!;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listEvents).mockImplementation(defaultListEvents);
  vi.mocked(listGroups).mockImplementation(defaultListGroups);
  control.location = {
    city: '',
    countryName: '',
    latitude: 0,
    longitude: 0,
    isLoading: true,
  };
  control.session = undefined;
  control.params = new URLSearchParams();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw new Error('Unexpected unmocked fetch');
    })
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('directory seeds and existing browser behavior', () => {
  it('keeps server event links until location is ready, then applies location and debounced search', async () => {
    const qc = client();
    const result = render(view(<EventsPageClient />, qc));
    expect(
      screen.getAllByRole('link', { name: 'SSR event' }).length
    ).toBeGreaterThan(0);
    expect(listEvents).not.toHaveBeenCalled();
    control.location = {
      city: 'Pune',
      countryName: 'India',
      latitude: 18.52,
      longitude: 73.85,
      isLoading: false,
    };
    result.rerender(view(<EventsPageClient />, qc));
    await waitFor(() =>
      expect(listEvents).toHaveBeenCalledWith(
        expect.objectContaining({
          location: 'Pune',
          user_lat: 18.52,
          user_lng: 73.85,
          radius: 25,
          limit: 12,
          offset: 0,
        })
      )
    );
    await screen.findAllByRole('link', { name: 'Matching event' });
    fireEvent.change(screen.getByPlaceholderText('Search events or topics'), {
      target: { value: 'workshop' },
    });
    await waitFor(() =>
      expect(listEvents).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'workshop', date: 'upcoming' })
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Everywhere' }));
    await waitFor(() => {
      const filters = vi.mocked(listEvents).mock.calls.at(-1)?.[0];
      expect(filters?.q).toBe('workshop');
      expect(filters?.location).toBeUndefined();
      expect(filters?.user_lat).toBeUndefined();
      expect(filters?.radius).toBeUndefined();
    });
  });

  it('preserves group search, city, category, and anonymous login guard', async () => {
    const qc = client();
    render(view(<GroupsPageClient />, qc));
    expect(
      screen.getAllByRole('link', { name: 'SSR group' }).length
    ).toBeGreaterThan(0);
    expect(listGroups).not.toHaveBeenCalled();
    fireEvent.change(screen.getByPlaceholderText('Search groups'), {
      target: { value: 'makers' },
    });
    fireEvent.change(screen.getByPlaceholderText('City'), {
      target: { value: 'Pune' },
    });
    await waitFor(() =>
      expect(listGroups).toHaveBeenCalledWith(
        expect.objectContaining({
          q: 'makers',
          city: 'Pune',
          limit: 30,
          offset: 0,
        })
      )
    );
    await screen.findAllByRole('link', { name: 'Matching group' });
    fireEvent.click(screen.getByRole('button', { name: 'Networking' }));
    await waitFor(() =>
      expect(listGroups).toHaveBeenCalledWith(
        expect.objectContaining({ topics: ['networking'] })
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Your groups' }));
    expect(control.push).toHaveBeenCalledWith('/auth/login');
    expect(listUserGroups).not.toHaveBeenCalled();
  });

  it('loads authenticated group membership with its own query instead of the public seed', async () => {
    control.session = {
      username: 'member',
      account_id: 'member-account',
      email: 'member@example.test',
    };
    render(view(<GroupsPageClient />, client()));
    fireEvent.click(screen.getByRole('button', { name: 'Your groups' }));
    await screen.findAllByRole('link', { name: 'Private member group' });
    expect(listUserGroups).toHaveBeenCalledWith(
      'member',
      expect.objectContaining({ limit: 30, offset: 0 })
    );
    expect(screen.queryByRole('link', { name: 'SSR group' })).toBeNull();
  });

  it('preserves event auth redirects and emits FAQ schema only while its FAQ is displayed', () => {
    const qc = client();
    const result = render(view(<EventsPageClient />, qc));
    expect(
      result.container.querySelectorAll('script[type="application/ld+json"]')
    ).toHaveLength(1);
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Going' }), {
      button: 0,
      ctrlKey: false,
    });
    expect(control.push).toHaveBeenCalledWith(
      expect.stringContaining('callbackURL=')
    );
    expect(listAttendingEvents).not.toHaveBeenCalled();
    control.params = new URLSearchParams('tab=groups');
    result.rerender(view(<EventsPageClient />, qc));
    expect(screen.getByText('Group browser')).toBeDefined();
    expect(
      result.container.querySelector('script[type="application/ld+json"]')
    ).toBeNull();
    expect(screen.queryByText('Community FAQ')).toBeNull();
  });
});

describe('public directory pagination controls', () => {
  it('restores event filters at page two and resets changed filters before requesting', async () => {
    control.params = new URLSearchParams(
      'page=2&q=workshop&location=Pune&tags=tech&type=virtual&date=this-week&sort=popular&user_lat=18.52&user_lng=73.85&radius=50'
    );
    vi.mocked(listEvents).mockResolvedValue({
      events: Array.from({ length: 12 }, (_, i) => ({
        id: 20 + i,
        slug: `event-${20 + i}`,
        title: `Event ${20 + i}`,
        visibility: 'public',
        status: 'published',
        event_type: 'virtual',
      })),
      total: 25,
    });
    const result = render(view(<EventsPageClient />, client()));
    await screen.findAllByRole('link', { name: 'Event 20' });
    expect(listEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        offset: 12,
        q: 'workshop',
        location: 'Pune',
        tags: 'tech',
        type: 'virtual',
        date: 'this-week',
        sort: 'popular',
        user_lat: 18.52,
        user_lng: 73.85,
        radius: 50,
      })
    );
    const next = screen
      .getByRole('link', { name: 'Next' })
      .getAttribute('href')!;
    const params = new URL(next, 'https://example.test').searchParams;
    expect(params.get('page')).toBe('3');
    expect(params.get('radius')).toBe('50');
    expect(params.get('tags')).toBe('tech');
    expect(
      screen.getByRole('link', { name: 'Previous' }).getAttribute('href')
    ).not.toContain('page=1');
    vi.mocked(listEvents).mockClear();
    fireEvent.change(screen.getByPlaceholderText('Search events or topics'), {
      target: { value: 'changed' },
    });
    expect(screen.queryByRole('link', { name: 'Next' })).toBeNull();
    await waitFor(() =>
      expect(listEvents).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'changed', offset: 0 })
      )
    );
    expect(
      vi
        .mocked(listEvents)
        .mock.calls.every(
          ([filters]) => filters?.q !== 'changed' || filters.offset === 0
        )
    ).toBe(true);
    // A real navigation updates the URL query, including browser back/forward.
    control.params = params;
    result.rerender(view(<EventsPageClient />, client()));
    await waitFor(() =>
      expect(listEvents).toHaveBeenCalledWith(
        expect.objectContaining({ offset: 24, q: 'workshop' })
      )
    );
  });

  it('keeps group pagination public, resets city/category/radius and leaves Your groups at offset zero', async () => {
    control.session = {
      username: 'member',
      account_id: 'member-account',
      email: 'member@example.test',
    };
    control.params = new URLSearchParams(
      'page=2&q=makers&city=Pune&topics=tech'
    );
    vi.mocked(listGroups).mockResolvedValue({
      groups: Array.from({ length: 30 }, (_, i) => ({
        id: 20 + i,
        slug: `group-${20 + i}`,
        name: `Group ${20 + i}`,
        visibility: 'public',
        status: 'published',
      })),
      total: 61,
    });
    render(view(<GroupsPageClient />, client()));
    await screen.findAllByRole('link', { name: 'Group 20' });
    expect(listGroups).toHaveBeenCalledWith(
      expect.objectContaining({
        offset: 30,
        q: 'makers',
        city: 'Pune',
        topics: ['tech'],
      })
    );
    expect(
      screen.getByRole('link', { name: 'Next' }).getAttribute('href')
    ).toBe('/groups?q=makers&city=Pune&topics=tech&page=3');
    fireEvent.click(screen.getByRole('button', { name: 'Your groups' }));
    await screen.findAllByRole('link', { name: 'Private member group' });
    expect(listUserGroups).toHaveBeenCalledWith(
      'member',
      expect.objectContaining({ offset: 0 })
    );
    expect(
      screen.queryByRole('navigation', { name: 'Group pages' })
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Discover' }));
    vi.mocked(listGroups).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Networking' }));
    await waitFor(() =>
      expect(listGroups).toHaveBeenCalledWith(
        expect.objectContaining({ topics: ['networking'], offset: 0 })
      )
    );
    expect(
      vi
        .mocked(listGroups)
        .mock.calls.every(([filters]) => filters?.offset === 0)
    ).toBe(true);
    fireEvent.change(screen.getByPlaceholderText('City'), {
      target: { value: '' },
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Everywhere' })).toBeDefined()
    );
    fireEvent.click(screen.getByRole('button', { name: 'Everywhere' }));
    await waitFor(() => {
      const filters = vi.mocked(listGroups).mock.calls.at(-1)?.[0];
      expect(filters?.offset).toBe(0);
      expect(filters?.city).toBeUndefined();
    });
  });

  it('does not offer a next page for exact totals or empty results', async () => {
    control.location.isLoading = false;
    vi.mocked(listEvents).mockResolvedValue({ events: [], total: 0 });
    vi.mocked(listGroups).mockResolvedValue({ groups: [], total: 0 });
    const qc = client();
    qc.clear();
    qc.setQueryData(queryKeys.auth.session(), null);
    render(view(<EventsPageClient />, qc));
    await waitFor(() => expect(listEvents).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Next' })).toBeNull()
    );
  });
});

it('restores group near-me radius without turning the auto city label into a typed city', async () => {
  control.params = new URLSearchParams(
    'page=2&q=makers&city=Pune&topics=tech&user_lat=18.52&user_lng=73.85&radius=50'
  );
  vi.mocked(listGroups).mockResolvedValue({
    groups: [
      {
        id: 31,
        slug: 'nearby-group',
        name: 'Nearby group',
        visibility: 'public',
        status: 'published',
      },
    ],
    total: 31,
  });
  const qc = client();
  render(view(<GroupsPageClient />, qc));
  await screen.findAllByRole('link', { name: 'Nearby group' });
  expect(listGroups).toHaveBeenCalledWith(
    expect.objectContaining({
      offset: 30,
      city: 'Pune',
      user_lat: 18.52,
      user_lng: 73.85,
      radius: 50,
    })
  );
  expect((screen.getByPlaceholderText('City') as HTMLInputElement).value).toBe(
    ''
  );
  expect(
    screen.getByRole('button', { name: '50 km' }).getAttribute('aria-pressed')
  ).toBe('true');
  expect(screen.queryByRole('link', { name: 'Next' })).toBeNull();
  vi.mocked(listGroups).mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Everywhere' }));
  await waitFor(() =>
    expect(listGroups).toHaveBeenCalledWith(
      expect.objectContaining({ offset: 0 })
    )
  );
  expect(
    vi
      .mocked(listGroups)
      .mock.calls.every(
        ([filters]) =>
          filters?.offset === 0 &&
          filters.radius === undefined &&
          filters.city === undefined
      )
  ).toBe(true);
});

it('hides group continuation while a debounced city change is pending', async () => {
  control.params = new URLSearchParams('page=2&q=makers&city=Pune');
  vi.mocked(listGroups).mockResolvedValue({
    groups: Array.from({ length: 30 }, (_, i) => ({
      id: i + 31,
      slug: `group-${i + 31}`,
      name: `Group ${i + 31}`,
      visibility: 'public',
      status: 'published',
    })),
    total: 61,
  });
  render(view(<GroupsPageClient />, client()));
  await screen.findByRole('link', { name: 'Next' });
  vi.mocked(listGroups).mockClear();
  fireEvent.change(screen.getByPlaceholderText('City'), {
    target: { value: 'Mumbai' },
  });
  expect(screen.queryByRole('link', { name: 'Next' })).toBeNull();
  await waitFor(() =>
    expect(listGroups).toHaveBeenCalledWith(
      expect.objectContaining({ offset: 0, city: 'Mumbai' })
    )
  );
  expect(
    vi
      .mocked(listGroups)
      .mock.calls.every(
        ([filters]) => filters?.city !== 'Mumbai' || filters.offset === 0
      )
  ).toBe(true);
});

describe('review: explicit global scope and tab transitions', () => {
  it.each(['events', 'groups'] as const)(
    'keeps %s Everywhere global through page two, Previous, and later IP resolution',
    async (kind) => {
      const events = kind === 'events';
      control.location = {
        city: 'Pune',
        countryName: 'India',
        latitude: 18.52,
        longitude: 73.85,
        isLoading: false,
      };
      vi.mocked(listEvents).mockResolvedValue({
        events: Array.from({ length: 12 }, (_, i) => ({
          id: i + 1,
          slug: `global-event-${i + 1}`,
          title: `Global event ${i + 1}`,
          visibility: 'public',
          status: 'published',
          event_type: 'virtual',
        })),
        total: 25,
      });
      vi.mocked(listGroups).mockResolvedValue({
        groups: Array.from({ length: 30 }, (_, i) => ({
          id: i + 1,
          slug: `global-group-${i + 1}`,
          name: `Global group ${i + 1}`,
          visibility: 'public',
          status: 'published',
        })),
        total: 61,
      });
      const qc = client();
      const node = () => (events ? <EventsPageClient /> : <GroupsPageClient />);
      const result = render(view(node(), qc));
      fireEvent.click(screen.getByRole('button', { name: 'Everywhere' }));
      const next = await screen.findByRole('link', { name: 'Next' });
      const nextParams = new URL(
        next.getAttribute('href')!,
        'https://example.test'
      ).searchParams;
      expect(nextParams.get('scope')).toBe('everywhere');
      expect(nextParams.get('page')).toBe('2');
      control.params = nextParams;
      result.rerender(view(node(), qc));
      const previous = await screen.findByRole('link', { name: 'Previous' });
      const previousParams = new URL(
        previous.getAttribute('href')!,
        'https://example.test'
      ).searchParams;
      expect(previousParams.get('scope')).toBe('everywhere');
      expect(previousParams.has('page')).toBe(false);
      control.params = previousParams;
      control.location = {
        city: 'Mumbai',
        countryName: 'India',
        latitude: 19.07,
        longitude: 72.87,
        isLoading: true,
      };
      vi.mocked(listEvents).mockClear();
      vi.mocked(listGroups).mockClear();
      const restoredClient = client();
      restoredClient.removeQueries({
        queryKey: [events ? 'events' : 'groups', 'list'],
      });
      result.rerender(view(node(), restoredClient));
      expect(
        screen
          .getByRole('button', { name: 'Everywhere' })
          .getAttribute('aria-pressed')
      ).toBe('true');
      control.location.isLoading = false;
      result.rerender(view(node(), restoredClient));
      await waitFor(() =>
        expect(events ? listEvents : listGroups).toHaveBeenCalled()
      );
      const calls = events
        ? vi.mocked(listEvents).mock.calls
        : vi.mocked(listGroups).mock.calls;
      for (const [filters] of calls) {
        expect(filters?.offset).toBe(0);
        expect(filters?.user_lat).toBeUndefined();
        expect(filters?.radius).toBeUndefined();
        expect(
          (filters as { location?: string; city?: string })?.location
        ).toBeUndefined();
        expect((filters as { city?: string })?.city).toBeUndefined();
      }
    }
  );

  it.each(['Going', 'Hosting', 'Groups'])(
    'drops public page when switching to %s while preserving filters and unrelated parameters',
    (label) => {
      control.session = {
        username: 'member',
        account_id: 'member-account',
        email: 'member@example.test',
      };
      control.params = new URLSearchParams(
        'page=2&q=workshop&scope=everywhere&utm_source=review'
      );
      render(view(<EventsPageClient />, client()));
      fireEvent.mouseDown(screen.getByRole('tab', { name: label }), {
        button: 0,
        ctrlKey: false,
      });
      const destination = new URL(
        control.push.mock.calls.at(-1)![0],
        'https://example.test'
      );
      expect(destination.searchParams.has('page')).toBe(false);
      expect(destination.searchParams.get('q')).toBe('workshop');
      expect(destination.searchParams.get('scope')).toBe('everywhere');
      expect(destination.searchParams.get('utm_source')).toBe('review');
      expect(destination.searchParams.get('tab')).toBe(label.toLowerCase());
    }
  );
});
