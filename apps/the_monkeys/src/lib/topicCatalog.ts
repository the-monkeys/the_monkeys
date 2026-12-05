import { API_URL } from '@/constants/api';
import { MONKEYS_WEBSITE_ID, absoluteUrl } from '@/lib/seo';
import { GetAllCategoriesAPIResponse } from '@/services/category/categoryTypes';
import { topicToSlug } from '@/utils/topicUtils';

const PRODUCTION_API = 'https://monkeys.com.co/api/v1';

export function topicCatalogOrigin(configured = API_URL): string {
  return (configured || PRODUCTION_API).replace(/\/$/, '');
}

export function normalizeCategoryCatalog(
  value: unknown
): GetAllCategoriesAPIResponse {
  const source =
    value && typeof value === 'object' && 'category' in value
      ? (value as { category?: unknown }).category
      : null;
  const category: GetAllCategoriesAPIResponse['category'] = {};

  if (!source || typeof source !== 'object') return { category };

  for (const [name, rawCategory] of Object.entries(source)) {
    if (!rawCategory || typeof rawCategory !== 'object') continue;
    const rawTopics = (rawCategory as { Topics?: unknown }).Topics;
    if (!Array.isArray(rawTopics)) continue;
    const topics = Array.from(
      new Set(
        rawTopics
          .filter((topic): topic is string => typeof topic === 'string')
          .map((topic) => topic.trim())
          .filter(Boolean)
      )
    );
    if (topics.length) category[name] = { Topics: topics };
  }

  return { category };
}

export function summarizeTopicCatalog(
  catalog: GetAllCategoriesAPIResponse,
  maxTopicsPerCategory = 6
): GetAllCategoriesAPIResponse {
  return {
    category: Object.fromEntries(
      Object.entries(catalog.category).map(([name, category]) => [
        name,
        { Topics: category.Topics.slice(0, maxTopicsPerCategory) },
      ])
    ),
  };
}

/** Keep the default directory compact while giving every category a server view. */
export function buildTopicExplorerState(
  catalog: GetAllCategoriesAPIResponse,
  expanded?: unknown
) {
  const expandedCategory =
    typeof expanded === 'string' &&
    Object.prototype.hasOwnProperty.call(catalog.category, expanded)
      ? expanded
      : undefined;
  const initialCategories = summarizeTopicCatalog(catalog);
  if (expandedCategory !== undefined) {
    initialCategories.category[expandedCategory] = {
      Topics: [...catalog.category[expandedCategory].Topics],
    };
  }
  return {
    initialCategories,
    topicCounts: Object.fromEntries(
      Object.entries(catalog.category).map(([name, value]) => [
        name,
        value.Topics.length,
      ])
    ),
    expandedCategory,
  };
}

async function requestTopicCatalog(): Promise<GetAllCategoriesAPIResponse> {
  const response = await fetch(`${topicCatalogOrigin()}/user/category`, {
    headers: { 'Content-Type': 'application/json' },
    // New multiword topics are created asynchronously when articles publish.
    // Read the current registry so a previous visit cannot hide them for an hour.
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(
      `Topic catalog request failed with status ${response.status}`
    );
  }
  let value: unknown;
  try {
    value = await response.json();
  } catch {
    throw new Error('Invalid topic catalog response');
  }
  const category =
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as { category?: unknown }).category
      : null;
  if (
    !category ||
    typeof category !== 'object' ||
    Array.isArray(category) ||
    Object.values(category).some(
      (row) =>
        !row ||
        typeof row !== 'object' ||
        Array.isArray(row) ||
        !Array.isArray((row as { Topics?: unknown }).Topics) ||
        (row as { Topics: unknown[] }).Topics.some(
          (label) => typeof label !== 'string' || !label.trim()
        )
    )
  ) {
    throw new Error('Invalid topic catalog response');
  }
  return normalizeCategoryCatalog(value);
}

export async function fetchTopicCatalog(): Promise<GetAllCategoriesAPIResponse> {
  try {
    return await requestTopicCatalog();
  } catch {
    return { category: {} };
  }
}

export function fetchTopicCatalogStrict(): Promise<GetAllCategoriesAPIResponse> {
  return requestTopicCatalog();
}

export function buildTopicCatalogJsonLd(
  catalog: GetAllCategoriesAPIResponse,
  path = '/topics/explore'
) {
  const topics = Array.from(
    new Set(
      Object.values(catalog.category).flatMap((category) => category.Topics)
    )
  ).slice(0, 100);
  const url = absoluteUrl(path);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${url}#collection`,
        name: 'Explore Topics on Monkeys',
        description:
          'Browse topics and discover public posts, authors, events, and communities on Monkeys.',
        url,
        isPartOf: { '@id': MONKEYS_WEBSITE_ID },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: topics.length,
          itemListElement: topics.map((topic, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: topic,
            url: absoluteUrl(`/topics/${topicToSlug(topic)}`),
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: absoluteUrl('/'),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Topics',
            item: url,
          },
        ],
      },
    ],
  };
}
