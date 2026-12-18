import { SITE_URL } from '@/lib/seo';

export const revalidate = 3600;

const BODY = `# Monkeys

> A content and community platform for thoughtful posts, topics, authors, events, and groups.

Monkeys (${SITE_URL}) is created and operated by Buddhicintaka (OPC) Pvt. Ltd. Public pages are available for people and search assistants to discover, read, and cite.

## Public collections

- Latest posts: ${SITE_URL}/
- Explore topics: ${SITE_URL}/topics/explore
- Events: ${SITE_URL}/events
- Groups: ${SITE_URL}/groups
- Discussions: ${SITE_URL}/discussions
- About Monkeys: ${SITE_URL}/about

## Public product tools

- Social image studio: ${SITE_URL}/snapshot/new
- X and Twitter screenshot generator: ${SITE_URL}/snapshot/new?view=x
- [Free magazine cover maker](${SITE_URL}/studio/magazine-cover): Edit a photo, headline, edition and date. Download PNG or JPEG without an account.
- [Digital business card maker](${SITE_URL}/cards): Browse public samples. Sign in to create and save a card with a contact, booking, portfolio or WhatsApp QR code.

## Feeds

- Posts RSS: ${SITE_URL}/posts/feed.xml
- Events RSS: ${SITE_URL}/events/feed.xml
- Groups RSS: ${SITE_URL}/groups/feed.xml

## Sitemaps

- Main sitemap: ${SITE_URL}/sitemap.xml
- Topic sitemap: ${SITE_URL}/topics/sitemap.xml
- Event sitemap: ${SITE_URL}/events/sitemap.xml
- Group sitemap: ${SITE_URL}/groups/sitemap.xml
- Discussion sitemap: ${SITE_URL}/discussions/sitemap.xml
`;

export function GET() {
  return new Response(BODY, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
