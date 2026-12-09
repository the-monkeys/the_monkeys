import { parseEventTime } from '@/lib/eventTime';
import { EVENTS_SEO, SITE_URL, truncateMeta } from '@/lib/seo';
import { fetchPublicEvents } from '@/lib/seoCatalog';
import {
  buildRssXml,
  rssResponse,
  rssUnavailableResponse,
} from '@/lib/seoFeed';
import type { ProtoTime } from '@/services/events/eventTypes';
import { parseISO } from 'date-fns';

// Fetch at request time: an unavailable API must not prevent deployment.
export const dynamic = 'force-dynamic';

function publicationDate(value: ProtoTime): Date | null {
  // The API exposes creation time, not publication time. Event start is never
  // evidence of when the feed item was published.
  if (value && typeof value === 'object') {
    const seconds = Number(value.seconds);
    const nanos = value.nanos ?? 0;
    if (
      !Number.isSafeInteger(seconds) ||
      !Number.isInteger(nanos) ||
      nanos < 0 ||
      nanos >= 1e9
    )
      return null;
  }
  const date =
    typeof value === 'string' ? parseISO(value) : parseEventTime(value);
  return date && Number.isFinite(date.getTime()) ? date : null;
}

export async function GET() {
  const events = await fetchPublicEvents(50).catch(() => null);
  if (!events) return rssUnavailableResponse();
  const xml = buildRssXml({
    title: EVENTS_SEO.title,
    description: EVENTS_SEO.description,
    path: '/events',
    items: events.map((event) => ({
      title: event.title,
      link: `${SITE_URL}/events/${event.slug}`,
      guid: `${SITE_URL}/events/${event.slug}`,
      pubDate: publicationDate(event.created_at),
      description: truncateMeta(event.description || '', 280),
    })),
  });
  return rssResponse(xml);
}
