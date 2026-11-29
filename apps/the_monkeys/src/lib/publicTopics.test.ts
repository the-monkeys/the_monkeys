import { describe, expect, it } from 'vitest';

import { normalizePublicPosts } from './publicPostMetadata';
import { publicTopicIndex } from './publicTopics';

const posts = (rows: unknown[]) => normalizePublicPosts({ blogs: rows });

describe('public topic membership', () => {
  it('includes space/hyphen variants without changing original content or paths', () => {
    const source = posts([
      {
        blog_id: 'a',
        title: 'A',
        tags: ['work life balance'],
        canonical_slug: 'original-a',
      },
      { blog_id: 'b', title: 'B', tags: ['work-life balance'] },
      {
        blog_id: 'c',
        title: 'C',
        tags: ['Work Life Balance', 'work-life balance'],
      },
      { blog_id: 'a', title: 'A', tags: ['work life balance'] },
      { blog_id: 'd', title: 'D', tags: ['Other'] },
    ]);
    const before = JSON.stringify(source);
    const topic = publicTopicIndex(['Work-Life Balance'], source).get(
      'work-life-balance'
    )!;
    expect(topic.name).toBe('Work-Life Balance');
    expect(topic.posts.map((post) => post.blog_id)).toEqual(['a', 'b', 'c']);
    expect(topic.posts[0].canonical_slug).toBe('original-a');
    expect(JSON.stringify(source)).toBe(before);
  });

  it('does not confuse distinct symbol-based topics that share the legacy slug', () => {
    const index = publicTopicIndex(
      ['C++'],
      posts([
        { blog_id: 'cpp', title: 'C++', tags: ['C++'] },
        { blog_id: 'cs', title: 'C#', tags: ['C#'] },
        { blog_id: 'c', title: 'C', tags: ['C'] },
      ])
    );
    expect(index.get('c')!.posts.map((post) => post.blog_id)).toEqual(['cpp']);
  });

  it('recognizes only public tags, never restricted, draft, archived or scheduled tags', () => {
    const index = publicTopicIndex([], [
      ...posts([
        { blog_id: 'public', title: 'Article', tags: ['Workplace Culture'] },
      ]),
      ...[
        { is_nsfw: true },
        { content_unavailable: true },
        { audience: 'group_only' },
        { is_draft: true },
        { is_archived: true },
        { is_scheduled: true },
      ].map((flags, i) => ({
        blog_id: `blocked${i}`,
        title: 'Hidden',
        tags: [`Hidden ${i}`],
        ...flags,
      })),
    ] as Parameters<typeof publicTopicIndex>[1]);
    expect(Array.from(index.keys())).toEqual(['workplace-culture']);
    expect(index.has('made-up-topic')).toBe(false);
  });

  it('retains known empty topics without inventing articles', () => {
    expect(publicTopicIndex(['Go'], []).get('go')).toEqual({
      name: 'Go',
      posts: [],
    });
    expect(publicTopicIndex(['---'], []).size).toBe(0);
  });
});
