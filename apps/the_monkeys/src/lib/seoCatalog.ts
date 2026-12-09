import { API_URL, API_URL_V2 } from '@/constants/api';
import { isPublicContentSafe } from '@/lib/publicContentSafety';
import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import { type RestrictedPostLocation } from '@/lib/restrictedPostLocations';
import { fetchTopicCatalogStrict } from '@/lib/topicCatalog';
import { GetMetaFeedBlogs, MetaBlog } from '@/services/blog/blogTypes';
import { EventItem } from '@/services/events/eventTypes';
import { GroupItem } from '@/services/groups/groupsTypes';

export { normalizePublicPosts } from '@/lib/publicPostMetadata';

const PRODUCTION_API = 'https://monkeys.com.co/api/v1';
const PRODUCTION_API_V2 = 'https://monkeys.com.co/api/v2';

function catalogOrigin(): string {
  return (API_URL || PRODUCTION_API).replace(/\/$/, '');
}

function catalogOriginV2(): string {
  return (API_URL_V2 || PRODUCTION_API_V2).replace(/\/$/, '');
}

async function getJson<T>(
  origin: string,
  path: string,
  signal?: AbortSignal
): Promise<T | null> {
  const url = `${origin}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    ...(signal ? { signal } : {}),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Public catalog request failed with status ${res.status}`);
  }
  return (await res.json()) as T;
}

function totalFrom(value: unknown, field: string): number | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const total = (value as Record<string, unknown>)[field];
  return typeof total === 'number' && Number.isFinite(total) && total >= 0
    ? total
    : undefined;
}

function uniqueBy<T>(items: T[], key: (item: T) => string | number): T[] {
  const seen = new Set<string | number>();
  return items.filter((item) => {
    const value = key(item);
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

/** RSS is a recent-items feed, not a complete historical catalog traversal. */
export async function fetchRecentPublicPosts(): Promise<MetaBlog[]> {
  const data = await getJson<GetMetaFeedBlogs>(
    catalogOriginV2(),
    '/blog/meta-feed?limit=100&offset=0'
  );
  if (!data || (data.blogs !== null && !Array.isArray(data.blogs))) {
    throw new Error('Recent public post catalog is unavailable');
  }
  if (!data.blogs?.length && (totalFrom(data, 'total_blogs') ?? 0) > 0) {
    throw new Error('Recent public post catalog is incomplete');
  }
  return uniqueBy(
    normalizePublicPosts(data).slice(0, 100),
    (post) => post.blog_id
  );
}

export function isCatalogPartition(value: string): boolean {
  return (
    /^(0|[1-9][0-9]{0,18})$/.test(value) &&
    (value.length < 19 || value <= '9223372036854775807')
  );
}

function afterPartition(value: string, previous: string): boolean {
  return (
    value.length > previous.length ||
    (value.length === previous.length && value > previous)
  );
}

async function getPublicCatalog(
  query: URLSearchParams,
  timeoutMs = 35000
): Promise<Record<string, unknown>> {
  const data = await getJson<Record<string, unknown>>(
    catalogOriginV2(),
    `/blog/public-catalog?${query}`,
    AbortSignal.timeout(timeoutMs)
  );
  if (!data || Array.isArray(data) || data.catalog_version !== '1')
    throw new Error(
      'Public catalog is unavailable or has an unsupported version'
    );
  return data;
}

/** A bounded keyset manifest page; never loads the post partitions themselves. */
export async function fetchPublicCatalogPartitions(
  after?: string,
  timeoutMs = 35000
): Promise<{
  partitions: string[];
  nextPartition?: string;
}> {
  if (after !== undefined && !isCatalogPartition(after))
    throw new Error('Invalid catalog partition cursor');
  const query = new URLSearchParams({ partitions: '1' });
  if (after !== undefined) query.set('after_partition', after);
  const data = await getPublicCatalog(query, timeoutMs);
  if (!Array.isArray(data.partitions) || data.partitions.length > 5000)
    throw new Error('Invalid public catalog partition manifest');
  let previous = after;
  for (const partition of data.partitions) {
    if (
      typeof partition !== 'string' ||
      !isCatalogPartition(partition) ||
      (previous !== undefined && !afterPartition(partition, previous))
    )
      throw new Error('Public catalog partition manifest did not progress');
    previous = partition;
  }
  const next = data.next_partition;
  if (
    next !== undefined &&
    (typeof next !== 'string' || !data.partitions.length || next !== previous)
  )
    throw new Error('Invalid public catalog partition continuation');
  return {
    partitions: data.partitions as string[],
    ...(typeof next === 'string' ? { nextPartition: next } : {}),
  };
}

function catalogPosts(
  data: Record<string, unknown>,
  maximum: number
): MetaBlog[] {
  if (!Array.isArray(data.blogs) || data.blogs.length > maximum)
    throw new Error('Invalid public catalog post partition');
  const ids = new Set<string>();
  for (const raw of data.blogs) {
    if (
      !raw ||
      typeof raw !== 'object' ||
      typeof raw.blog_id !== 'string' ||
      !raw.blog_id.trim() ||
      ids.has(raw.blog_id)
    )
      throw new Error('Invalid or duplicate public catalog post identity');
    ids.add(raw.blog_id);
  }
  return normalizePublicPosts(data);
}

const restrictedLocationPath = new RegExp(
  '^/blog/[\\p{L}\\p{N}\\p{M}_-]+$',
  'u'
);

function validRestrictedLocationPath(path: string): boolean {
  if (path.length > 4096) return false;
  try {
    return restrictedLocationPath.test(decodeURIComponent(path));
  } catch {
    return false;
  }
}

export async function fetchPublicCatalogPartition(
  partition: string,
  includeRestricted = false
): Promise<{
  posts: MetaBlog[];
  restricted: RestrictedPostLocation[];
}> {
  if (!isCatalogPartition(partition))
    throw new Error('Invalid catalog partition');
  const query = new URLSearchParams({ partition });
  if (includeRestricted) query.set('include_restricted', '1');
  const data = await getPublicCatalog(query);
  const posts = catalogPosts(data, 500);
  const restricted: RestrictedPostLocation[] = [];
  if (includeRestricted && data.restrictedPostLocations !== undefined) {
    if (
      !Array.isArray(data.restrictedPostLocations) ||
      data.restrictedPostLocations.length > 500
    )
      throw new Error('Invalid restricted public catalog partition');
    for (const location of data.restrictedPostLocations) {
      if (
        !location ||
        typeof location !== 'object' ||
        typeof location.path !== 'string' ||
        !validRestrictedLocationPath(location.path) ||
        typeof location.published_time !== 'string' ||
        !Number.isFinite(Date.parse(location.published_time)) ||
        Date.parse(location.published_time) > Date.now() ||
        (location.content_modified_at !== undefined &&
          (typeof location.content_modified_at !== 'string' ||
            !Number.isFinite(Date.parse(location.content_modified_at))))
      )
        throw new Error('Invalid restricted public catalog location');
      restricted.push(location);
    }
  }
  return { posts, restricted: uniqueBy(restricted, (item) => item.path) };
}

/** Loads the complete public post directory from the bounded catalog API. */
export async function fetchPublicPosts(): Promise<MetaBlog[]> {
  const partitions: string[] = [];
  let after: string | undefined;
  do {
    const manifest = await fetchPublicCatalogPartitions(after);
    partitions.push(...manifest.partitions);
    after = manifest.nextPartition;
  } while (after !== undefined);

  const posts: MetaBlog[] = [];
  const batchSize = 20;
  for (let index = 0; index < partitions.length; index += batchSize) {
    const batch = await Promise.all(
      partitions
        .slice(index, index + batchSize)
        .map((partition) => fetchPublicCatalogPartition(partition))
    );
    posts.push(...batch.flatMap((result) => result.posts));
  }
  return uniqueBy(posts, (post) => post.blog_id);
}

/** Anonymous eligibility lookup only: this endpoint never reads an article body. */
export async function fetchPublicPostById(
  id: string
): Promise<MetaBlog | null> {
  const data = await getPublicCatalog(new URLSearchParams({ blog_id: id }));
  const posts = catalogPosts(data, 1);
  if (posts.some((post) => post.blog_id !== id))
    throw new Error('Public catalog returned a different article identity');
  return posts[0] ?? null;
}

export async function fetchPublicTopics(): Promise<string[]> {
  const catalog = await fetchTopicCatalogStrict();
  return Array.from(
    new Set(
      Object.values(catalog.category).flatMap((category) => category.Topics)
    )
  );
}

export function normalizePublicEvents(value: unknown): EventItem[] {
  const events =
    value && typeof value === 'object' && 'events' in value
      ? (value as { events?: unknown }).events
      : null;
  if (!Array.isArray(events)) return [];

  return events.filter((raw): raw is EventItem => {
    if (!raw || typeof raw !== 'object') return false;
    const event = raw as Partial<EventItem>;
    return (
      isPublicContentSafe(event) &&
      typeof event.id === 'number' &&
      typeof event.title === 'string' &&
      Boolean(event.title.trim()) &&
      typeof event.slug === 'string' &&
      Boolean(event.slug.trim()) &&
      ['virtual', 'in_person', 'hybrid'].includes(event.event_type || '') &&
      ['published', 'live', 'completed'].includes(event.status || '') &&
      event.visibility === 'public'
    );
  });
}

// Event/group APIs accept at most 100 rows and may cap a page further. Their
// total uses the same visibility filters as the SQL page, before gateway rating
// masks and client safety exclusions. Count raw slots, not the safe output size.
async function collectPublicDirectory<T extends { id: number }>(
  field: 'events' | 'groups',
  requestedSize: number,
  normalize: (value: unknown) => T[]
): Promise<T[]> {
  const pageSize =
    Number.isSafeInteger(requestedSize) && requestedSize > 0
      ? Math.min(requestedSize, 100)
      : 100;
  const items: T[] = [];
  const ids = new Set<number>();
  let offset = 0;
  let knownTotal: number | undefined;

  for (let page = 0; page < 100; page += 1) {
    const filters = field === 'events' ? 'date=all&' : 'public_only=1&';
    const data = await getJson<Record<string, unknown>>(
      catalogOrigin(),
      `/${field}?${filters}limit=${pageSize}&offset=${offset}`
    );
    if (
      !data ||
      typeof data !== 'object' ||
      Array.isArray(data) ||
      data.error
    ) {
      throw new Error('Public directory catalog is unavailable');
    }
    const raw = data[field];
    if (raw !== undefined && raw !== null && !Array.isArray(raw)) {
      throw new Error('Public directory catalog returned an invalid list');
    }
    // Protobuf omitempty emits {} or { total: 0 } for an empty list. Unknown
    // envelope fields must not turn an upstream error into a successful empty.
    if (raw === undefined && Object.keys(data).some((key) => key !== 'total')) {
      throw new Error('Public directory catalog returned an invalid envelope');
    }
    if (Object.prototype.hasOwnProperty.call(data, 'total')) {
      const total = data.total;
      if (
        typeof total !== 'number' ||
        !Number.isSafeInteger(total) ||
        total < 0 ||
        (knownTotal !== undefined && total !== knownTotal)
      ) {
        throw new Error(
          'Public directory catalog has an invalid or changing total'
        );
      }
      knownTotal = total;
    }
    const rows: unknown[] = raw ?? [];
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw new Error('Public directory catalog has an invalid row identity');
      }
      // Gateway not_found masks deliberately omit numeric IDs. They still occupy
      // raw page slots, but cannot enter the public output or identity checks.
      if (!isPublicContentSafe(row)) continue;
      if (
        !('id' in row) ||
        typeof row.id !== 'number' ||
        !Number.isSafeInteger(row.id) ||
        row.id <= 0
      ) {
        throw new Error('Public directory catalog has an invalid row identity');
      }
    }
    const publicItems = normalize(data);
    for (const item of publicItems) {
      if (ids.has(item.id)) {
        throw new Error(
          'Public directory catalog repeated or overlapped row identities'
        );
      }
      ids.add(item.id);
    }
    const nextOffset = offset + rows.length;
    if (
      knownTotal !== undefined &&
      (nextOffset > knownTotal || (rows.length === 0 && offset < knownTotal))
    ) {
      throw new Error(
        'Public directory catalog is incomplete: inconsistent row count'
      );
    }
    items.push(...publicItems);
    if (
      rows.length === 0 ||
      (knownTotal === undefined && rows.length < pageSize) ||
      nextOffset === knownTotal
    ) {
      return items;
    }
    offset = nextOffset;
  }
  throw new Error('Public directory catalog exceeded the discovery page limit');
}

export async function fetchPublicEvents(pageSize = 100): Promise<EventItem[]> {
  return collectPublicDirectory('events', pageSize, normalizePublicEvents);
}

export function normalizePublicGroups(value: unknown): GroupItem[] {
  const groups =
    value && typeof value === 'object' && 'groups' in value
      ? (value as { groups?: unknown }).groups
      : null;
  if (!Array.isArray(groups)) return [];

  return groups.filter((raw): raw is GroupItem => {
    if (!raw || typeof raw !== 'object') return false;
    const group = raw as Partial<GroupItem>;
    return (
      isPublicContentSafe(group) &&
      typeof group.id === 'number' &&
      typeof group.name === 'string' &&
      Boolean(group.name.trim()) &&
      typeof group.slug === 'string' &&
      Boolean(group.slug.trim()) &&
      group.visibility === 'public' &&
      group.status === 'published'
    );
  });
}

export async function fetchPublicGroups(pageSize = 100): Promise<GroupItem[]> {
  return collectPublicDirectory('groups', pageSize, normalizePublicGroups);
}
