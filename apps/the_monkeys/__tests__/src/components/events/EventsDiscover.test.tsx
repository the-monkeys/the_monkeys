import { EventsDiscover } from '@/components/events/discover/EventsDiscover';
import { EventItem } from '@/services/events/eventTypes';
import { listEvents } from '@/services/events/eventsApi';
import { listGroups } from '@/services/groups/groupsApi';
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
    city: 'Pune',
    country: 'IN',
    countryName: 'India',
    latitude: 18.52,
    longitude: 73.85,
    isLoading: false,
    error: false,
  },
  params: new URLSearchParams(),
}));

vi.mock('@/hooks/useIPLocation', () => ({
  useIPLocation: () => control.location,
}));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ data: undefined, status: 'success', isPending: false }),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => control.params,
}));
vi.mock('@/components/icon', () => ({ default: () => null }));
vi.mock('@/services/events/eventsApi', () => ({
  listEvents: vi.fn(),
}));
vi.mock('@/services/groups/groupsApi', () => ({
  listGroups: vi.fn(async () => ({ groups: [] })),
}));

const futureStart = '2099-06-15T10:00:00.000Z';
const futureEnd = '2099-06-15T12:00:00.000Z';

const baseEvents: EventItem[] = [
  {
    id: 1,
    slug: 'pune-unpinned',
    title: 'Pune Unpinned Meetup',
    status: 'published',
    visibility: 'public',
    event_type: 'in_person',
    location: 'Koregaon Park, Pune',
    venue: { city: 'Pune', latitude: 0, longitude: 0 },
    start_time: futureStart,
    end_time: futureEnd,
  },
  {
    id: 2,
    slug: 'mumbai-bandra',
    title: 'Mumbai Bandra Founders',
    status: 'published',
    visibility: 'public',
    event_type: 'in_person',
    location: 'WeWork Bandra West',
    venue: {
      name: 'WeWork',
      address_line1: 'Linking Road',
      city: 'Mumbai',
      region: 'Maharashtra',
      country: 'India',
      latitude: 19.06,
      longitude: 72.83,
    },
    start_time: futureStart,
    end_time: futureEnd,
  },
  {
    id: 3,
    slug: 'mumbai-hybrid',
    title: 'Mumbai Hybrid Design Jam',
    status: 'published',
    visibility: 'public',
    event_type: 'hybrid',
    location: 'Lower Parel, Mumbai',
    start_time: futureStart,
    end_time: futureEnd,
  },
  {
    id: 4,
    slug: 'global-online',
    title: 'Global Online TypeScript Clinic',
    status: 'published',
    visibility: 'public',
    event_type: 'virtual',
    start_time: futureStart,
    end_time: futureEnd,
  },
];

function renderDiscover() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <EventsDiscover signedIn={false} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  control.params = new URLSearchParams();
  control.location = {
    city: 'Pune',
    country: 'IN',
    countryName: 'India',
    latitude: 18.52,
    longitude: 73.85,
    isLoading: false,
    error: false,
  };
  vi.mocked(listEvents).mockResolvedValue({
    events: baseEvents,
    total: baseEvents.length,
  });
  vi.mocked(listGroups).mockResolvedValue({ groups: [] });
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('EventsDiscover city/location search and type filters', () => {
  it('uses a dedicated "City or location" input instead of "City or online"', async () => {
    renderDiscover();
    expect(screen.getByPlaceholderText('City or location')).toBeDefined();
    expect(screen.queryByPlaceholderText('City or online')).toBeNull();
    await screen.findByText('Pune Unpinned Meetup');
    // Unpinned (0,0) Pune event is not treated as Null Island; global virtual still shows near IP.
    expect(screen.getByText('Global Online TypeScript Clinic')).toBeDefined();
    expect(screen.queryByText('Mumbai Bandra Founders')).toBeNull();
  });

  it('filters strictly to the searched city or location when submitted', async () => {
    renderDiscover();
    await screen.findByText('Pune Unpinned Meetup');

    const locationInput = screen.getByPlaceholderText('City or location');
    fireEvent.change(locationInput, { target: { value: 'Bandra, Mumbai' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find events' }));

    await waitFor(() => {
      const lastCall = vi.mocked(listEvents).mock.calls.at(-1)?.[0];
      expect(lastCall?.location).toBe('Bandra, Mumbai');
      expect(lastCall?.user_lat).toBeUndefined();
      expect(lastCall?.radius).toBeUndefined();
    });

    expect(screen.getByText('Mumbai Bandra Founders')).toBeDefined();
    expect(screen.queryByText('Pune Unpinned Meetup')).toBeNull();
    expect(screen.queryByText('Global Online TypeScript Clinic')).toBeNull();

    // Exact city match returns both in-person and hybrid events for Mumbai.
    fireEvent.change(locationInput, { target: { value: 'Mumbai' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find events' }));
    await waitFor(() => {
      expect(screen.getByText('Mumbai Bandra Founders')).toBeDefined();
      expect(screen.getByText('Mumbai Hybrid Design Jam')).toBeDefined();
    });
    expect(screen.queryByText('Global Online TypeScript Clinic')).toBeNull();
  });

  it('clears the location filter instead of falling back to the IP city', async () => {
    renderDiscover();
    await screen.findByText('Pune Unpinned Meetup');

    fireEvent.click(screen.getByRole('button', { name: 'Clear location' }));

    await waitFor(() => {
      const lastCall = vi.mocked(listEvents).mock.calls.at(-1)?.[0];
      expect(lastCall?.location).toBeUndefined();
      expect(lastCall?.user_lat).toBeUndefined();
      expect(lastCall?.radius).toBeUndefined();
    });

    expect(screen.getByText('Pune Unpinned Meetup')).toBeDefined();
    expect(screen.getByText('Mumbai Bandra Founders')).toBeDefined();
    expect(screen.getByText('Global Online TypeScript Clinic')).toBeDefined();
  });

  it('shows online events when the Online type filter is chosen even with a city set', async () => {
    renderDiscover();
    await screen.findByText('Pune Unpinned Meetup');

    const locationInput = screen.getByPlaceholderText('City or location');
    fireEvent.change(locationInput, { target: { value: 'Mumbai' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find events' }));

    const typeTrigger = screen.getByText('All types').closest('button')!;
    fireEvent.click(typeTrigger);
    fireEvent.click(await screen.findByRole('option', { name: 'Online' }));

    await waitFor(() => {
      const lastCall = vi.mocked(listEvents).mock.calls.at(-1)?.[0];
      expect(lastCall?.type).toBe('virtual');
    });

    expect(screen.getByText('Global Online TypeScript Clinic')).toBeDefined();
    expect(screen.queryByText('Mumbai Bandra Founders')).toBeNull();
  });

  it('keeps ongoing live events in upcoming results', async () => {
    const pastStart = new Date(Date.now() - 30 * 60_000).toISOString();
    const stillRunningEnd = new Date(Date.now() + 90 * 60_000).toISOString();
    vi.mocked(listEvents).mockResolvedValue({
      events: [
        {
          ...baseEvents[0],
          id: 99,
          slug: 'live-pune-meetup',
          title: 'Live Pune Session',
          status: 'live',
          start_time: pastStart,
          end_time: stillRunningEnd,
        },
      ],
      total: 1,
    });

    renderDiscover();
    await screen.findByText('Live Pune Session');
  });
});
