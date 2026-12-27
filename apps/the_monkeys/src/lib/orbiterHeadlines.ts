import { generateSlug } from '@/app/blog/utils/generateSlug';
import { API_URL_V2 } from '@/constants/api';

export type Headline = {
  story_id?: string;
  headline: string;
  source_name: string;
  source_url: string;
  source_published_at: string;
  source_author?: string;
  category?: string;
  intro?: string;
  is_substantive?: boolean;
  seo_eligible?: boolean;
  review_status?: string;
  generated_at?: string;
  reviewed_at?: string;
  image_url?: string;
  image_credit?: string;
};

export type NewsStory = Headline & { paragraphs?: string[] };
export type StoryPage = { story: NewsStory; related: Headline[] };

export function storyPath(story: Headline) {
  if (!story.story_id || !/^[a-f0-9]{24}$/.test(story.story_id)) return null;
  return (
    '/orbiter/' +
    generateSlug(story.headline.slice(0, 96)) +
    '-' +
    story.story_id
  );
}

export function briefDate(story: Headline) {
  return story.review_status === 'automated_brief'
    ? story.generated_at
    : story.reviewed_at;
}

export function isArticle(story: Headline) {
  // Older gateways omit the status. An explicit downgrade wins over stale fields.
  const status = story.review_status;
  return Boolean(
    (!status || status === 'editorial_brief' || status === 'automated_brief') &&
      story.is_substantive &&
      story.intro &&
      briefDate(story) &&
      storyPath(story)
  );
}

export function isIndexableStory(story: Headline) {
  return story.seo_eligible === true && isArticle(story);
}

const serverBase = (API_URL_V2 || 'https://monkeys.com.co/api/v2').replace(
  /\/$/,
  ''
);
// The shared gateway reader may take nine seconds on a cold archive scan.
const serverTimeoutMs = 10_000;

export async function fetchOrbiterStory(id: string): Promise<StoryPage | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  try {
    return await readStory(id, serverTimeoutMs);
  } catch (error) {
    if ((error as Error)?.name !== 'TimeoutError') throw error;
    // A slow first read may have warmed the shared gateway snapshot.
    return readStory(id, 2000);
  }
}

async function readStory(
  id: string,
  timeoutMs: number
): Promise<StoryPage | null> {
  const res = await fetch(serverBase + '/orbiter/stories/' + id, {
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if ([401, 403, 404, 410].includes(res.status)) return null;
  if (!res.ok) throw new Error('Orbiter reader unavailable');
  const data: StoryPage = await res.json();
  if (
    data.story?.story_id !== id ||
    !/^https:\/\//i.test(data.story.source_url)
  )
    return null;
  return data;
}

export type Headlines = {
  headlines: Headline[];
  total: number;
  has_briefs?: boolean;
  publishers?: Record<string, number>;
  categories?: Record<string, number>;
};
export const firstHeadlines = 12;

export async function fetchOrbiterHeadlines(
  query = '',
  limit = firstHeadlines,
  signal?: AbortSignal,
  publisher = '',
  category = '',
  indexOnly = false
): Promise<Headlines> {
  const server = typeof window === 'undefined';
  const base = server ? serverBase : '/api/v2';
  const params = new URLSearchParams({ limit: String(limit) });
  if (query) params.set('q', query);
  if (publisher) params.set('publisher', publisher);
  if (category) params.set('category', category);
  if (indexOnly) params.set('index', '1');
  const deadline = AbortSignal.timeout(server ? serverTimeoutMs : 4000);
  const res = await fetch(`${base}/orbiter/headlines?${params}`, {
    credentials: 'omit',
    cache: server ? 'no-store' : 'no-cache',
    signal:
      signal && AbortSignal.any
        ? AbortSignal.any([signal, deadline])
        : deadline,
  });
  if (res.status === 404 || res.status === 403 || res.status === 401)
    return { headlines: [], total: 0 };
  if (!res.ok) throw new Error('Headlines unavailable');
  const data: Headlines = await res.json();
  if (!Array.isArray(data?.headlines)) throw new Error('Incomplete headlines');
  const headlines = data.headlines.filter(
    (h) =>
      typeof h?.headline === 'string' &&
      typeof h.source_name === 'string' &&
      typeof h.source_url === 'string' &&
      /^https:\/\//i.test(h.source_url) &&
      Number.isFinite(Date.parse(h.source_published_at)) &&
      // Older gateways return the full batch without applying the search.
      (!query ||
        typeof data.total === 'number' ||
        `${h.headline} ${h.source_name}`
          .toLowerCase()
          .includes(query.toLowerCase()))
  );
  return {
    has_briefs: data.has_briefs,
    categories: data.categories,
    publishers: data.publishers,
    headlines: indexOnly
      ? headlines.filter(isArticle)
      : headlines.slice(0, limit),
    total: data.total ?? headlines.length,
  };
}
