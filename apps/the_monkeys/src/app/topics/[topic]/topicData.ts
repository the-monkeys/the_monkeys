import { notFound, redirect } from 'next/navigation';

import {
  InvalidTopicCursorError,
  fetchPublicTopicPage,
} from '@/lib/publicTopicPage';
import { publicTopicIndex, sameTopicSpelling } from '@/lib/publicTopics';
import { requestCache } from '@/lib/requestCache';
import { fetchTopicCatalogStrict } from '@/lib/topicCatalog';
import { isTopicSenseSlug } from '@/lib/topicSenseMetadata';
import { type PublicTopicSense, topicSenseCandidates } from '@/lib/topicSenses';
import type { MetaBlog } from '@/services/blog/blogTypes';
import { topicToSlug } from '@/utils/topicUtils';

interface TopicPageData {
  catalog: Awaited<ReturnType<typeof fetchTopicCatalogStrict>>;
  topic: string | null;
  blogs: MetaBlog[];
  followTopic: string | null;
  senses?: PublicTopicSense[];
  sense?: PublicTopicSense;
  nextCursor?: string;
}

// Metadata and body share one bounded, anonymous topic page per request.
export const fetchTopicPage = requestCache(
  async (
    slug: string,
    categoryView = false,
    senseSlug: unknown = undefined,
    cursor: unknown = undefined
  ): Promise<TopicPageData> => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 256) notFound();
    if (
      senseSlug !== undefined &&
      (categoryView || !isTopicSenseSlug(senseSlug))
    )
      notFound();
    const catalog = await fetchTopicCatalogStrict();
    const labels = Object.values(catalog.category).flatMap(
      (value) => value.Topics
    );
    if (
      cursor !== undefined &&
      (typeof cursor !== 'string' || !/^[A-Za-z0-9_-]{1,4096}$/.test(cursor))
    )
      notFound();
    const knownTopic = publicTopicIndex(labels, []).get(slug)?.name;
    const categoryNames = categoryView
      ? Object.keys(catalog.category).filter(
          (name) => topicToSlug(name) === slug
        )
      : [];
    const categoryName = categoryNames.length === 1 ? categoryNames[0] : null;
    if (
      categoryView &&
      (!categoryName ||
        (knownTopic && !sameTopicSpelling(knownTopic, categoryName)))
    ) {
      return { catalog, topic: null, blogs: [], followTopic: null };
    }
    const tags = categoryName
      ? [categoryName, ...catalog.category[categoryName].Topics]
      : [knownTopic ?? slug.replace(/-/g, ' ')];
    const {
      posts,
      nextCursor,
      topic: resolvedTopic,
    } = await fetchPublicTopicPage(
      tags,
      senseSlug as string | undefined,
      cursor as string | undefined,
      !knownTopic && !categoryView ? slug : undefined
    ).catch((error: unknown) => {
      if (error instanceof InvalidTopicCursorError) {
        const query = new URLSearchParams();
        if (categoryView) query.set('view', 'category');
        else if (typeof senseSlug === 'string') query.set('sense', senseSlug);
        redirect('/topics/' + slug + (query.size ? '?' + query : ''));
      }
      throw error;
    });
    let topic = publicTopicIndex(labels, posts).get(slug);
    if (!knownTopic && resolvedTopic && topicToSlug(resolvedTopic) === slug)
      topic = publicTopicIndex([...labels, resolvedTopic], posts).get(slug);
    if (categoryView) {
      const names = Object.keys(catalog.category).filter(
        (name) => topicToSlug(name) === slug
      );
      const name = names.length === 1 ? names[0] : null;
      const expanded = name
        ? publicTopicIndex(labels, posts, {
            [name]: catalog.category[name],
          }).get(slug)
        : undefined;
      topic =
        name && expanded && sameTopicSpelling(expanded.name, name)
          ? expanded
          : undefined;
    }
    const followTopic = categoryView
      ? null
      : labels.find((label) => label === topic?.name) ?? null;
    const senses =
      !categoryView && topic
        ? topicSenseCandidates(topic.name, topic.posts)
        : [];
    const sense = senses.find((candidate) => candidate.slug === senseSlug);
    if (senseSlug !== undefined && !sense && !nextCursor && !cursor) notFound();
    return {
      ...(senses.length ? { senses } : {}),
      ...(sense ? { sense } : {}),
      ...(nextCursor ? { nextCursor } : {}),
      catalog,
      // Sparse pages retain navigation using a validated category name or
      // the public legacy route text, without adding a follow identity.
      topic:
        topic?.name ??
        (!posts.length && nextCursor
          ? categoryName ??
            (!knownTopic && !categoryView ? slug.replace(/-/g, ' ') : null)
          : null),
      blogs: senseSlug !== undefined ? sense?.posts ?? [] : topic?.posts ?? [],
      followTopic,
    };
  }
);
