import { MetadataRoute } from 'next';

import { parseEventTime } from '@/lib/eventTime';
import { SITE_URL } from '@/lib/seo';
import { fetchPublicEvents } from '@/lib/seoCatalog';
import type { ProtoTime } from '@/services/events/eventTypes';
import { parseISO } from 'date-fns';

export const revalidate = 0;

function modificationDate(value: ProtoTime): Date | undefined {
  if (value && typeof value === 'object') {
    const seconds = Number(value.seconds);
    const nanos = value.nanos ?? 0;
    if (
      !Number.isSafeInteger(seconds) ||
      !Number.isInteger(nanos) ||
      nanos < 0 ||
      nanos >= 1e9
    )
      return undefined;
  }
  const date =
    typeof value === 'string' ? parseISO(value) : parseEventTime(value);
  return date && Number.isFinite(date.getTime()) ? date : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const events = await fetchPublicEvents(100);
  return events.map((event) => ({
    url: `${SITE_URL}/events/${event.slug}`,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
    lastModified:
      modificationDate(event.updated_at) || modificationDate(event.created_at),
  }));
}
