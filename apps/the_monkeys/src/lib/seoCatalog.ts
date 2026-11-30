import { API_URL, API_URL_V2 } from '@/constants/api';
import { isPublicContentSafe } from '@/lib/publicContentSafety';
import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import {
  type RestrictedPostLocation,
  normalizeRestrictedPostLocations,
} from '@/lib/restrictedPostLocations';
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

async function getJson<T>(origin: string, path: string): Promise<T | null> {
  const url = `${origin}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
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

async function collectPublicPosts(
  pageSize = 500,
  restricted?: RestrictedPostLocation[]
): Promise<MetaBlog[]> {
  const posts: MetaBlog[] = [];
  let offset = 0;
  let knownTotal: number | undefined;
  const pages = new Set<string>();
  const previousIds = new Set<string>();

  for (let page = 0; page < 100; page += 1) {
    const data = await getJson<GetMetaFeedBlogs>(
      catalogOriginV2(),
      `/blog/meta-feed?limit=${pageSize}&offset=${offset}`
    );
    if (!data) throw new Error('Public post catalog is unavailable');
    if (data.blogs !== null && !Array.isArray(data.blogs)) {
      throw new Error('Public post catalog returned an invalid post list');
    }
    const hasTotal = Object.prototype.hasOwnProperty.call(data, 'total_blogs');
    if (
      hasTotal &&
      (typeof data.total_blogs !== 'number' ||
        !Number.isSafeInteger(data.total_blogs) ||
        data.total_blogs < 0)
    ) {
      throw new Error(
        'Public post catalog is incomplete: invalid declared total'
      );
    }
    for (const row of data.blogs ?? []) {
      if (
        !row ||
        typeof row !== 'object' ||
        typeof row.blog_id !== 'string' ||
        !row.blog_id.trim()
      ) {
        throw new Error(
          'Public post catalog is incomplete: invalid row identity'
        );
      }
    }
    const declaredTotal = hasTotal ? data.total_blogs : undefined;
    if (declaredTotal !== undefined) {
      if (
        !Number.isSafeInteger(declaredTotal) ||
        (knownTotal !== undefined && declaredTotal !== knownTotal)
      ) {
        throw new Error(
          'Public post catalog is incomplete: declared total changed or is invalid'
        );
      }
      knownTotal = declaredTotal;
    }
    const pagePosts = normalizePublicPosts(data);
    if (restricted) restricted.push(...normalizeRestrictedPostLocations(data));
    const rawCount = Array.isArray(data.blogs) ? data.blogs.length : 0;
    if (rawCount > 0) {
      const pageKey = JSON.stringify(data.blogs.map((post) => post?.blog_id));
      if (pages.has(pageKey))
        throw new Error('Public post catalog repeated a page without progress');
      pages.add(pageKey);
      const rawIds = data.blogs
        .map((post) => post?.blog_id)
        .filter((id): id is string => typeof id === 'string' && !!id);
      const pageIds = new Set(rawIds);
      if (pageIds.size !== rawIds.length) {
        throw new Error(
          'Public post catalog is incomplete: duplicate IDs within a page'
        );
      }
      if (Array.from(pageIds).some((id) => previousIds.has(id))) {
        throw new Error('Public post catalog is incomplete: overlapping pages');
      }
      pageIds.forEach((id) => previousIds.add(id));
    }
    posts.push(...pagePosts);
    const total = knownTotal;
    if (total !== undefined && offset + rawCount > total) {
      throw new Error(
        'Public post catalog is incomplete: row count exceeds declared total'
      );
    }
    if (rawCount === 0 && total !== undefined && offset < total) {
      throw new Error(
        'Public post catalog is incomplete: remaining posts were not returned'
      );
    }
    if (
      rawCount === 0 ||
      (total === undefined && rawCount < pageSize) ||
      (total !== undefined && offset + rawCount >= total)
    ) {
      return uniqueBy(posts, (post) => post.blog_id);
    }
    offset += rawCount;
  }

  throw new Error('Public post catalog exceeded the discovery page limit');
}

export async function fetchPublicPosts(pageSize = 500): Promise<MetaBlog[]> {
  return collectPublicPosts(pageSize);
}
export async function fetchSitemapPostCatalog(
  includeRestricted = false,
  pageSize = 500
): Promise<{ posts: MetaBlog[]; restricted: RestrictedPostLocation[] }> {
  const restricted: RestrictedPostLocation[] = [];
  const posts = await collectPublicPosts(
    pageSize,
    includeRestricted ? restricted : undefined
  );
  return { posts, restricted: uniqueBy(restricted, (item) => item.path) };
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
