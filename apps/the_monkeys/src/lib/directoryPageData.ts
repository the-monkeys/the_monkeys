import { API_URL } from '@/constants/api';
import { toIsoTime } from '@/lib/eventTime';
import { publicEvent } from '@/lib/publicEvent';
import { queryKeys } from '@/lib/queryKeys';
import type {
  EventItem,
  ListFilters,
  ProtoTime,
  TicketTier,
} from '@/services/events/eventTypes';
import type {
  GroupItem,
  GroupListFilters,
} from '@/services/groups/groupsTypes';
import { QueryClient, dehydrate } from '@tanstack/react-query';

export type DirectorySearch = Record<string, string | string[] | undefined>;
type DirectoryKind = 'events' | 'groups';
const MAX_DIRECTORY_PAGE = 10000;

export function directoryParams(search: DirectorySearch = {}) {
  const params = new URLSearchParams();
  Object.entries(search).forEach(([key, value]) => {
    (Array.isArray(value) ? value : value === undefined ? [] : [value]).forEach(
      (item) => params.append(key, item)
    );
  });
  return params;
}

export function directoryPage(params: URLSearchParams): number | null {
  const values = params.getAll('page');
  if (!values.length) return 1;
  if (values.length !== 1 || !/^\d+$/.test(values[0])) return null;
  const page = Number(values[0]);
  return Number.isSafeInteger(page) && page >= 1 && page <= MAX_DIRECTORY_PAGE
    ? page
    : null;
}

export function directorySnapshot(params: URLSearchParams) {
  return (
    params.get('scope') === 'everywhere' ||
    [
      'page',
      'q',
      'location',
      'city',
      'tags',
      'topics',
      'type',
      'date',
      'sort',
      'user_lat',
      'user_lng',
      'radius',
    ].some((key) => params.has(key))
  );
}

// Only ordinary archive pages are indexable. Search, facets, location pins,
// alternate tabs, and unknown query variants are not curated landing pages.
export function ordinaryDirectory(params: URLSearchParams) {
  return (
    directoryPage(params) !== null &&
    Array.from(params.entries()).every(
      ([key, value]) =>
        key === 'page' ||
        (key === 'scope' && value === 'everywhere') ||
        (key === 'tab' && value === 'discover')
    )
  );
}

export function directoryFilters(
  kind: 'events',
  params: URLSearchParams
): ListFilters;
export function directoryFilters(
  kind: 'groups',
  params: URLSearchParams
): GroupListFilters;
export function directoryFilters(
  kind: DirectoryKind,
  params: URLSearchParams
): ListFilters | GroupListFilters {
  const global = params.get('scope') === 'everywhere';
  const limit = kind === 'events' ? 12 : 30;
  const base = {
    limit,
    offset: ((directoryPage(params) ?? 1) - 1) * limit,
    q: params.get('q')?.trim() || undefined,
  };
  const lat = Number(params.get('user_lat'));
  const lng = Number(params.get('user_lng'));
  const radius = Number(params.get('radius'));
  const geo =
    !global &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat !== 0 &&
    lng !== 0 &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    [10, 25, 50, 100].includes(radius)
      ? { user_lat: lat, user_lng: lng, radius }
      : {};
  if (kind === 'groups')
    return {
      ...base,
      city: global ? undefined : params.get('city')?.trim() || undefined,
      topics: params.get('topics')?.trim()
        ? [params.get('topics')!.trim()]
        : undefined,
      ...geo,
    };
  const date = params.get('date');
  const type = params.get('type');
  const sort = params.get('sort');
  return {
    ...base,
    location: global ? undefined : params.get('location')?.trim() || undefined,
    tags: params.get('tags')?.trim() || undefined,
    date: date === 'this-week' || date === 'this-month' ? date : 'upcoming',
    type:
      type === 'in_person' || type === 'virtual' || type === 'hybrid'
        ? type
        : undefined,
    sort:
      sort === 'popular' ||
      sort === 'newest' ||
      (sort === 'nearest' && !!geo.radius)
        ? sort
        : undefined,
    ...geo,
  };
}

// Links carry a snapshot of the effective filters. Typing remains local and
// debounced; following a link restores the same query on server and client.
export function directoryHref(
  kind: DirectoryKind,
  filters: ListFilters | GroupListFilters,
  page: number,
  global = false
) {
  const params = new URLSearchParams();
  const keys =
    kind === 'events'
      ? [
          'q',
          'location',
          'tags',
          'type',
          'date',
          'sort',
          'user_lat',
          'user_lng',
          'radius',
        ]
      : ['q', 'city', 'topics', 'user_lat', 'user_lng', 'radius'];
  for (const key of keys) {
    const value = (filters as Record<string, unknown>)[key];
    if (
      value === undefined ||
      value === '' ||
      (key === 'date' && value === 'upcoming')
    )
      continue;
    if (Array.isArray(value))
      value.forEach((item) => params.append(key, String(item)));
    else params.set(key, String(value));
  }
  if (global) params.set('scope', 'everywhere');
  if (page > 1) params.set('page', String(page));
  const search = params.toString();
  return `/${kind}${search ? `?${search}` : ''}`;
}

export function directoryHasNext(
  count: number,
  limit: number,
  page: number,
  total?: number
) {
  if (page >= MAX_DIRECTORY_PAGE) return false;
  return typeof total === 'number' && Number.isSafeInteger(total) && total >= 0
    ? page * limit < total
    : count === limit;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function strings(raw: Record<string, unknown>, keys: string[]) {
  return Object.fromEntries(
    keys.flatMap((key) =>
      typeof raw[key] === 'string' ? [[key, raw[key]]] : []
    )
  );
}

function numbers(raw: Record<string, unknown>, keys: string[]) {
  return Object.fromEntries(
    keys.flatMap((key) =>
      typeof raw[key] === 'number' && Number.isFinite(raw[key])
        ? [[key, raw[key]]]
        : []
    )
  );
}

function tags(value: unknown): string[] | undefined {
  return Array.isArray(value)
    ? value.filter((tag): tag is string => typeof tag === 'string')
    : undefined;
}

function time(value: unknown): string | undefined {
  try {
    return toIsoTime(value as ProtoTime);
  } catch {
    return undefined;
  }
}

function validItem(raw: Record<string, unknown>, label: string) {
  return (
    Number.isSafeInteger(raw.id) &&
    Number(raw.id) > 0 &&
    typeof raw.slug === 'string' &&
    !!raw.slug.trim() &&
    typeof raw[label] === 'string' &&
    !!raw[label].trim() &&
    raw.visibility === 'public'
  );
}

// Only card fields enter the anonymous hydration payload. Detail and viewer data
// remain in their existing authenticated queries.
export function publicDirectoryEvents(items: unknown[]): EventItem[] {
  const seen = new Set<number>();
  return items.flatMap((raw) => {
    if (
      !record(raw) ||
      !validItem(raw, 'title') ||
      (raw.status !== 'published' && raw.status !== 'live') ||
      !['virtual', 'in_person', 'hybrid'].includes(String(raw.event_type)) ||
      seen.has(Number(raw.id))
    )
      return [];
    seen.add(Number(raw.id));
    const event = {
      id: raw.id,
      title: raw.title,
      slug: raw.slug,
      status: raw.status,
      visibility: 'public',
      event_type: raw.event_type,
      ...strings(raw, [
        'cover_image',
        'organizer_username',
        'organizer_account_id',
        'location',
        'recurrence_text',
        'group_slug',
        'group_name',
      ]),
      ...numbers(raw, ['attendee_count', 'series_id', 'group_id']),
      start_time: time(raw.start_time),
      end_time: time(raw.end_time),
      tags: tags(raw.tags),
      upcoming_dates: Array.isArray(raw.upcoming_dates)
        ? raw.upcoming_dates.map(time).filter(Boolean)
        : undefined,
      venue: record(raw.venue)
        ? {
            ...strings(raw.venue, [
              'name',
              'address_line1',
              'address_line2',
              'city',
              'region',
              'country',
              'postal_code',
            ]),
            ...numbers(raw.venue, ['latitude', 'longitude']),
          }
        : undefined,
      ticket_tiers: Array.isArray(raw.ticket_tiers)
        ? raw.ticket_tiers.flatMap((tier) =>
            record(tier) &&
            typeof tier.price === 'number' &&
            Number.isFinite(tier.price)
              ? [
                  {
                    ...strings(tier, ['name', 'currency']),
                    ...numbers(tier, [
                      'id',
                      'price',
                      'capacity',
                      'sort_order',
                      'booked',
                    ]),
                  } as TicketTier,
                ]
              : []
          )
        : undefined,
    } as EventItem;
    return [publicEvent(event)];
  });
}

export function publicDirectoryGroups(items: unknown[]): GroupItem[] {
  const seen = new Set<number>();
  return items.flatMap((raw) => {
    if (
      !record(raw) ||
      !validItem(raw, 'name') ||
      raw.status !== 'published' ||
      seen.has(Number(raw.id))
    )
      return [];
    seen.add(Number(raw.id));
    return [
      {
        id: raw.id,
        slug: raw.slug,
        name: raw.name,
        status: 'published',
        visibility: 'public',
        ...strings(raw, [
          'description',
          'cover_image',
          'logo_image',
          'city',
          'region',
          'country',
          'organizer_username',
        ]),
        ...numbers(raw, ['member_count']),
        topics: tags(raw.topics),
      } as GroupItem,
    ];
  });
}

async function readDirectory(
  path: string,
  field: 'events' | 'groups'
): Promise<{ items: unknown[]; total?: number }> {
  if (!API_URL) throw new Error('Public directory API unavailable');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`${API_URL.replace(/\/$/, '')}${path}`, {
      credentials: 'omit',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('Public directory request failed');
    const data: unknown = await response.json();
    if (
      !record(data) ||
      data.error ||
      (data[field] !== undefined &&
        data[field] !== null &&
        !Array.isArray(data[field]))
    )
      throw new Error('Invalid public directory response');
    if (
      data[field] === undefined &&
      Object.keys(data).some((key) => key !== 'total')
    )
      throw new Error('Invalid public directory response');
    return {
      items: (data[field] || []) as unknown[],
      ...(typeof data.total === 'number' &&
      Number.isSafeInteger(data.total) &&
      data.total >= 0
        ? { total: data.total }
        : {}),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function directoryPageState(
  includeEvents = false,
  params = new URLSearchParams()
) {
  // Each render owns its cache; no cookies, personalized keys, or shared data.
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  const groups = async () => {
    const filters = directoryFilters(
      'groups',
      includeEvents ? new URLSearchParams() : params
    );
    const query = new URLSearchParams(
      directoryHref('groups', filters, 1).split('?')[1]
    );
    query.set('limit', '30');
    query.set('offset', String(filters.offset));
    query.set('status', 'published');
    query.set('public_only', '1');
    const data = await readDirectory(`/groups?${query}`, 'groups');
    const items = publicDirectoryGroups(data.items).slice(0, 30);
    const total = data.total === undefined ? {} : { total: data.total };
    // Anonymous seeds stay stale so viewer badges can reconcile in the browser.
    client.setQueryData(
      queryKeys.groups.list(filters),
      { groups: items, ...total },
      { updatedAt: 1 }
    );
    if (includeEvents)
      client.setQueryData(
        queryKeys.groups.list({ limit: 8 }),
        { groups: items.slice(0, 8) },
        { updatedAt: 1 }
      );
  };
  const events = async () => {
    const filters = directoryFilters('events', params);
    const query = new URLSearchParams(
      directoryHref('events', filters, 1).split('?')[1]
    );
    query.set('limit', '12');
    query.set('offset', String(filters.offset));
    query.set('date', filters.date!);
    const data = await readDirectory(`/events?${query}`, 'events');
    const items = publicDirectoryEvents(data.items).slice(0, 12);
    client.setQueryData(
      queryKeys.events.list(filters),
      {
        events: items,
        ...(data.total === undefined ? {} : { total: data.total }),
      },
      { updatedAt: 1 }
    );
  };
  // Failed endpoints stay unseeded for the existing browser retry behavior.
  await Promise.allSettled(includeEvents ? [groups(), events()] : [groups()]);
  return dehydrate(client);
}
