import type { Metadata } from 'next';

import { baseUrl } from '@/constants/baseUrl';

export const SITE_URL = baseUrl;
export const SITE_NAME = 'Monkeys';
export const OG_IMAGE = `${SITE_URL}/opengraph-image.png?b7ef6eff2b7766be`;
export const TWITTER_SITE = '@monkeys_com_co';
export const LEGAL_PUBLISHER_NAME = 'Buddhicintaka (OPC) Pvt. Ltd.';
export const LEGAL_PUBLISHER_ID = 'https://buddhicintaka.com/#organization';
export const MONKEYS_BRAND_ID = `${SITE_URL}/#brand`;
export const MONKEYS_WEBSITE_ID = `${SITE_URL}/#website`;

export const indexRobots: Metadata['robots'] = {
  index: true,
  follow: true,
  nocache: false,
  googleBot: {
    index: true,
    follow: true,
    noimageindex: false,
    'max-image-preview': 'large',
    'max-snippet': -1,
    'max-video-preview': -1,
  },
};

export const noIndexRobots: Metadata['robots'] = {
  index: false,
  follow: false,
  googleBot: {
    index: false,
    follow: false,
  },
};

export const noIndexFollowRobots: Metadata['robots'] = {
  index: false,
  follow: true,
  googleBot: {
    index: false,
    follow: true,
  },
};

export const noIndexMetadata: Metadata = {
  robots: noIndexRobots,
};

const PRIVATE_ROUTE_PREFIXES = [
  '/auth',
  '/settings',
  '/notifications',
  '/library',
  '/activity',
  '/create',
  '/edit',
];

export function robotsForPath(path: string): Metadata['robots'] {
  const pathname = path.split('?')[0].replace(/\/$/, '') || '/';
  if (pathname === '/search') return noIndexFollowRobots;
  if (
    /^\/groups\/[^/]+\/(members|requests|manage|edit)(?:\/|$)/.test(pathname) ||
    /^\/events\/[^/]+\/(manage|edit)(?:\/|$)/.test(pathname)
  ) {
    return noIndexRobots;
  }
  if (
    PRIVATE_ROUTE_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return noIndexRobots;
  }
  return indexRobots;
}

export function noIndexPage(title: string): Metadata {
  return {
    title: { absolute: title },
    robots: noIndexRobots,
  };
}

export function absoluteUrl(path: string): string {
  if (!path) return SITE_URL;
  if (path.startsWith('http')) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function truncateMeta(text: string, max = 160): string {
  const trimmed = (text || '').replace(/\s+/g, ' ').trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max).replace(/\s+\S*$/, '')}…`;
}

export function normalizeSeoText(value: string, max = 160): string {
  const normalized = (value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s*\u2014\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalized.length <= max) return normalized;

  const raw = normalized.slice(0, max);
  if (/\s/.test(normalized.charAt(max))) return raw.trim();

  const clipped = raw.replace(/\s+\S*$/, '').trim();
  return clipped || normalized.slice(0, max).trim();
}

export function pageMetadata({
  title,
  description,
  path,
  keywords,
  image = OG_IMAGE,
  imageType,
  type = 'website',
  rss,
}: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  image?: string;
  imageType?: string;
  type?: 'website' | 'article';
  rss?: string;
}): Metadata {
  const url = absoluteUrl(path);
  const imageUrl = absoluteUrl(image || OG_IMAGE);
  return {
    title: {
      absolute: title,
    },
    description,
    keywords,
    alternates: {
      canonical: url,
      ...(rss ? { types: { 'application/rss+xml': absoluteUrl(rss) } } : {}),
    },
    robots: indexRobots,
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      type,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: title,
          ...(imageType && { type: imageType }),
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
      site: TWITTER_SITE,
    },
  };
}

export function publisherOrg() {
  return {
    '@type': 'Organization',
    '@id': LEGAL_PUBLISHER_ID,
    name: LEGAL_PUBLISHER_NAME,
    url: 'https://buddhicintaka.com/',
    brand: { '@id': MONKEYS_BRAND_ID },
  };
}

export function monkeysBrand() {
  return {
    '@type': 'Brand',
    '@id': MONKEYS_BRAND_ID,
    name: SITE_NAME,
    alternateName: 'Monkeys by Buddhicintaka',
    url: SITE_URL,
    logo: OG_IMAGE,
    description:
      'A content and community platform for posts, topics, events, groups, and authors.',
    parentOrganization: { '@id': LEGAL_PUBLISHER_ID },
    sameAs: [
      'https://x.com/monkeys_com_co',
      'https://www.instagram.com/monkeys_com_co',
    ],
  };
}

export function monkeysWebsite() {
  return {
    '@type': 'WebSite',
    '@id': MONKEYS_WEBSITE_ID,
    name: SITE_NAME,
    alternateName: 'Monkeys by Buddhicintaka',
    url: SITE_URL,
    publisher: { '@id': LEGAL_PUBLISHER_ID },
    about: { '@id': MONKEYS_BRAND_ID },
    inLanguage: 'en',
  };
}

export function faqPage(
  url: string,
  faqs: { question: string; answer: string }[]
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url,
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function breadcrumb(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const EVENTS_SEO = {
  path: '/events',
  title: 'Community Events and Meetups | Host or RSVP on Monkeys',
  description:
    'Discover and host community meetups, talks, workshops, and interest-led events on Monkeys. Find free or paid, in-person, virtual, and hybrid experiences.',
  keywords: [
    'research events',
    'academic meetups',
    'host a meetup',
    'RSVP events',
    'virtual workshops',
    'community events',
    'research talks',
    'Meetup alternative',
    'Monkeys events',
  ],
  faqs: [
    {
      question: 'Can I host a research meetup or talk on Monkeys?',
      answer:
        'Yes. Create a free or paid meetup, talk, workshop, or community event with RSVP, tickets, and a public page on Monkeys.',
    },
    {
      question: 'Are Monkeys events free to attend?',
      answer:
        'Hosts can offer free RSVP or paid tickets. Discovery of public events is free. Virtual, in-person, and hybrid events are supported.',
    },
    {
      question: 'How is Monkeys different from Meetup?',
      answer:
        'Monkeys connects posts, events, groups, topics, and authors, so communities can publish, meet, and share from one place.',
    },
  ],
};

export const GROUPS_SEO = {
  path: '/groups',
  title: 'Interest Groups and Communities | Join or Start a Group on Monkeys',
  description:
    'Find interest groups, writing circles, research communities, and local networks on Monkeys. Start a group, host events, and connect around shared interests.',
  keywords: [
    'research groups',
    'academic community',
    'writing groups',
    'start a group',
    'join a community',
    'Meetup groups alternative',
    'Monkeys groups',
  ],
  faqs: [
    {
      question: 'How do I start a group on Monkeys?',
      answer:
        'Open Groups, tap Start a group, and publish a public community. You can then host events, invite members, and share a public group page.',
    },
    {
      question: 'Are Monkeys groups public?',
      answer:
        'Groups can be public, private, or unlisted. Only public published groups are listed in search and on the Groups directory.',
    },
  ],
};

export const STUDIO_SEO = {
  path: '/snapshot/new',
  title:
    'Free Social Image Studio | Instagram Templates & X Screenshot Generator',
  description:
    'Create share-ready Instagram portraits, quote cards, carousels, and clean X (Twitter) screenshots in Monkeys Studio. Free tools for researchers and writers. No design software needed.',
  keywords: [
    'instagram post template',
    'twitter screenshot generator',
    'X screenshot maker',
    'quote card maker',
    'research social images',
    'free social media templates',
    'Monkeys studio',
  ],
  faqs: [
    {
      question: 'Is the Monkeys image studio free?',
      answer:
        'Yes. Image templates and the X screenshot generator are free to use in the browser at monkeys.com.co/snapshot/new. Digital business cards are free with a Monkeys account.',
    },
    {
      question:
        'Do I need an account to make Instagram templates or tweet screenshots?',
      answer:
        'No. Anyone can open Studio and download PNG or JPEG images. Signing in adds your name and photo to the template byline.',
    },
  ],
};

export const X_SCREENSHOT_SEO = {
  path: '/snapshot/new?view=x',
  title: 'Free X Screenshot Generator (Twitter) | Monkeys',
  description:
    'Create a free X screenshot from a public Twitter or X post. Paste its link, choose your layout and download a PNG. No sign-in required.',
  keywords: [
    'twitter screenshot generator',
    'X screenshot',
    'tweet screenshot maker',
    'download tweet image',
    'clean twitter screenshot',
  ],
};

export const CARDS_SEO = {
  path: '/cards',
  title: 'Free Digital Business Card Maker with QR Codes | Monkeys Studio',
  description:
    'Preview digital business card templates for your profession. Sign in to make a free card with a contact, booking, portfolio or WhatsApp QR code.',
  image: '/studio/business-card.jpg',
  faqs: [
    {
      question: 'How do I make a digital business card?',
      answer:
        'Sign in, choose a template and enter the details you want to share. Add a photo or logo, choose a QR destination and preview your card before saving it to your account.',
    },
    {
      question: 'Can my QR code open a booking page or WhatsApp?',
      answer:
        'Yes. Under QR code, choose Open a link for an HTTPS booking or portfolio page. Choose Chat on WhatsApp for a phone number with its country code, or Save contact for a vCard.',
    },
    {
      question: 'Should I share a PNG, JPEG or vCard?',
      answer:
        'Use PNG or JPEG to share the design as an image. Download a vCard to let someone import your contact details. Check the fields before sharing, especially your address and phone number.',
    },
  ],
};

export const MAGAZINE_SEO = {
  path: '/studio/magazine-cover',
  title: 'Free Magazine Cover Maker with Your Photo | Monkeys Studio',
  description:
    'Make a magazine cover with your photo and headlines. Choose a founder, artist, graduation or wedding template and download a PNG or JPEG without signing in.',
  image: '/studio/magazine-cover.jpg',
  faqs: [
    {
      question: 'How do I put my photo on a magazine cover?',
      answer:
        'Choose a design and upload a photo. Adjust the crop under Photo & background, then edit the name and headlines. Choose a format and download a PNG or JPEG.',
    },
    {
      question: 'Can I move the edition and date?',
      answer:
        'Yes. Open Magazine details to change the wording and move each label horizontally or vertically. Reset positions restores the layout and keeps your text.',
    },
    {
      question: 'Do I need to sign in to download a cover?',
      answer:
        'No. You can edit a photo in your browser and download a free cover with the Monkeys Studio credit. Sign in to hide the credit or choose a photo from one of your published articles.',
    },
  ],
};
