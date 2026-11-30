import { buildTopicSitemap } from '@/app/topics/sitemap';
import { normalizePublicPosts } from '@/lib/seoCatalog';
import { describe, expect, it, vi } from 'vitest';

describe('topic sitemap eligibility', () => {
  it('includes public article topics and deduplicates slugs without inventing empty topics', () => {
    const posts = normalizePublicPosts({
      blogs: [
        { blog_id: '1', title: 'Learning Go', tags: ['GO', 'Invented topic'] },
        {
          blog_id: '2',
          title: 'Members post',
          tags: ['Business'],
          audience: 'group_only',
        },
      ],
    });
    expect(
      buildTopicSitemap(['Go', 'GO', 'Business', 'Empty', '中文'], posts).map(
        (entry) => entry.url
      )
    ).toEqual([
      'https://monkeys.com.co/topics/go',
      'https://monkeys.com.co/topics/invented-topic',
    ]);
  });
  it('does not invent discoverable URLs for an empty public catalog', () => {
    expect(buildTopicSitemap(['Go'], [])).toEqual([]);
  });
});

it('lists populated declared category routes using the same resolver as their article pages', () => {
  const posts = normalizePublicPosts({
    blogs: [{ blog_id: 'go', title: 'Go', tags: ['Go'] }],
  });
  expect(
    buildTopicSitemap(['Go', 'Empty'], posts, {
      Technology: { Topics: ['Go'] },
      EmptyCategory: { Topics: ['Empty'] },
    }).map((entry) => entry.url)
  ).toEqual([
    'https://monkeys.com.co/topics/go',
    'https://monkeys.com.co/topics/technology?view=category',
  ]);
});
