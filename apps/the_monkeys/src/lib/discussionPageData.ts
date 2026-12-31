import { API_URL } from '@/constants/api';
import { isPublicContentSafe } from '@/lib/publicContentSafety';
import {
  Discussion,
  DiscussionList,
} from '@/services/discussions/discussionsTypes';

export type DiscussionLoad =
  | {
      state: 'ok';
      discussion: Discussion;
      indexable: boolean;
      publicDiscussion?: Discussion;
    }
  | { state: 'missing' }
  | { state: 'unavailable' };

function origin(): string {
  return (API_URL || '').replace(/\/$/, '');
}

async function readDiscussion(
  id: string,
  cookieHeader: string,
  replyId?: string
): Promise<{ status: number; discussion?: Discussion }> {
  const target =
    typeof replyId === 'string' && /^[\w-]{1,64}$/.test(replyId)
      ? '?reply_id=' + replyId
      : '';
  const res = await fetch(
    origin() + '/discussions/' + encodeURIComponent(id) + target,
    {
      cache: 'no-store',
      headers: cookieHeader ? { Cookie: cookieHeader } : undefined,
    }
  );
  if (res.status !== 200) return { status: res.status };
  const discussion = (await res.json()) as Discussion;
  const receipt = res.headers?.get?.('X-Discussion-Receipt');
  if (receipt && discussion.status === 'visible')
    discussion.read_receipt = receipt;
  return { status: 200, discussion };
}

export async function loadDiscussion(
  id: string,
  cookieHeader: string,
  replyId?: string
): Promise<DiscussionLoad> {
  if (!origin()) return { state: 'unavailable' };
  try {
    const anonymous = await readDiscussion(id, '', replyId);
    const publicDiscussion =
      anonymous.status === 200 ? anonymous.discussion : undefined;
    if (anonymous.status !== 200 && anonymous.status !== 404)
      return { state: 'unavailable' };
    if (!cookieHeader && publicDiscussion) {
      return {
        state: 'ok',
        discussion: publicDiscussion,
        indexable:
          publicDiscussion.status === 'visible' &&
          isPublicContentSafe(publicDiscussion),
        publicDiscussion,
      };
    }
    if (!cookieHeader) return { state: 'missing' };

    const member = await readDiscussion(id, cookieHeader, replyId);
    if (member.status === 200 && member.discussion) {
      const indexable =
        isPublicContentSafe(publicDiscussion) &&
        isPublicContentSafe(member.discussion) &&
        publicDiscussion?.status === 'visible' &&
        member.discussion.status === 'visible' &&
        member.discussion.audience !== 'group_only';
      return {
        state: 'ok',
        discussion: member.discussion,
        indexable,
        ...(indexable ? { publicDiscussion } : {}),
      };
    }
    if (member.status === 404) return { state: 'missing' };
    return { state: 'unavailable' };
  } catch {
    return { state: 'unavailable' };
  }
}

export async function loadSiteDiscussions(
  beforeId?: string,
  cookieHeader = ''
): Promise<DiscussionList | null> {
  if (!origin()) return null;
  try {
    const query = beforeId ? `?before_id=${encodeURIComponent(beforeId)}` : '';
    const res = await fetch(`${origin()}/discussions${query}`, {
      cache: 'no-store',
      headers: cookieHeader ? { Cookie: cookieHeader } : undefined,
    });
    if (res.status !== 200) return null;
    return (await res.json()) as DiscussionList;
  } catch {
    return null;
  }
}

const DISCUSSION_PAGE_SIZE = 20;
const SITEMAP_CAPACITY = 50000;
const EXPORT_PAGE_SIZE = 1000;

async function readPublicDiscovery(url: string): Promise<unknown | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (res.status === 404) return null;
    if (res.status !== 200)
      throw new Error('Public discussion discovery unavailable');
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

function cursorUrl(path: string, cursor: string): string {
  return `${origin()}${path}${cursor ? `?before_id=${encodeURIComponent(cursor)}` : ''}`;
}

function publicId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,255}$/.test(value);
}

/** A failure must not become a successful but incomplete sitemap. */
export async function loadPublicDiscussionIds(
  limit = SITEMAP_CAPACITY
): Promise<string[]> {
  if (!origin()) return [];
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > SITEMAP_CAPACITY)
    throw new Error('Invalid discussion sitemap capacity');
  const ids = new Set<string>();
  const add = (id: string) => {
    if (ids.has(id))
      throw new Error('Public discussion catalog repeated or overlapped IDs');
    ids.add(id);
    if (ids.size > limit)
      throw new Error('Discussion sitemap capacity exceeded');
  };
  let cursor = '';
  const cursors = new Set<string>();
  // The additive export sends only IDs in batches of 1,000. A 50,000-item
  // sitemap fits inside the unchanged 120-read/minute anonymous API budget.
  for (let page = 0; page <= SITEMAP_CAPACITY / EXPORT_PAGE_SIZE; page += 1) {
    const data = await readPublicDiscovery(
      cursorUrl('/discussions/public-catalog', cursor)
    );
    if (data === null && page === 0) break; // Supported previous backend release.
    if (
      !data ||
      typeof data !== 'object' ||
      !('discussion_ids' in data) ||
      !Array.isArray(data.discussion_ids)
    )
      throw new Error('Invalid public discussion ID catalog');
    const rows = data.discussion_ids as unknown[];
    if (rows.length > EXPORT_PAGE_SIZE)
      throw new Error('Public discussion catalog batch exceeds limit');
    for (const id of rows) {
      if (!publicId(id))
        throw new Error('Invalid public discussion catalog identity');
      add(id);
    }
    const next = 'next_cursor' in data ? data.next_cursor : undefined;
    if (next === undefined || next === '') return Array.from(ids);
    if (
      !publicId(next) ||
      rows.length !== EXPORT_PAGE_SIZE ||
      next !== rows[rows.length - 1] ||
      cursors.has(next)
    )
      throw new Error(
        'Repeated or invalid discussion cursor; discovery incomplete'
      );
    cursors.add(next);
    cursor = next;
    if (page === SITEMAP_CAPACITY / EXPORT_PAGE_SIZE)
      throw new Error('Discussion discovery traversal limit exceeded');
  }

  // Older deployments expose only the normal 20-row feed. It already includes
  // public-group discussions, so scanning each group again wastes the rate budget.
  cursor = '';
  cursors.clear();
  for (
    let page = 0;
    page <= SITEMAP_CAPACITY / DISCUSSION_PAGE_SIZE;
    page += 1
  ) {
    const data = await readPublicDiscovery(cursorUrl('/discussions', cursor));
    if (
      !data ||
      typeof data !== 'object' ||
      Array.isArray(data) ||
      ('error' in data && data.error) ||
      (!('discussions' in data) && Object.keys(data).length > 0) ||
      ('discussions' in data &&
        data.discussions !== null &&
        !Array.isArray(data.discussions))
    )
      throw new Error('Public discussion discovery unavailable or invalid');
    const rows = (
      'discussions' in data ? data.discussions || [] : []
    ) as Discussion[];
    for (const item of rows) {
      if (
        item &&
        isPublicContentSafe(item) &&
        item.status === 'visible' &&
        (!item.audience || item.audience === 'public') &&
        publicId(item.public_id)
      )
        add(item.public_id);
    }
    if (rows.length < DISCUSSION_PAGE_SIZE) return Array.from(ids);
    const next = rows[rows.length - 1]?.public_id;
    if (!publicId(next) || cursors.has(next))
      throw new Error(
        'Repeated or invalid discussion cursor; discovery incomplete'
      );
    cursors.add(next);
    cursor = next;
  }
  throw new Error('Discussion discovery traversal limit exceeded');
}
