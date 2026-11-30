import { describe, expect, it } from 'vitest';

import { normalizePublicPosts } from './publicPostMetadata';
import { activePublicTopicCatalog, publicTopicIndex } from './publicTopics';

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

describe('declared category discovery without guessed topic senses', () => {
  it('unions direct category tags and declared member tags once, preserving feed order and content', () => {
    const source = posts([
      {
        blog_id: 'member',
        title: 'Physics article',
        tags: ['Physics', 'Science'],
        canonical_slug: 'original-member',
      },
      { blog_id: 'direct', title: 'Science article', tags: ['Science'] },
      { blog_id: 'other', title: 'Unrelated', tags: ['Literature'] },
    ]);
    const before = JSON.stringify(source);
    const index = publicTopicIndex(['Physics', 'Science'], source, {
      Science: { Topics: ['Physics'] },
      Technology: { Topics: ['Science'] },
    });
    expect(index.get('science')?.posts.map((post) => post.blog_id)).toEqual([
      'member',
      'direct',
    ]);
    expect(index.get('technology')?.posts.map((post) => post.blog_id)).toEqual([
      'member',
      'direct',
    ]);
    expect(index.get('science')?.posts[0].canonical_slug).toBe(
      'original-member'
    );
    expect(JSON.stringify(source)).toBe(before);
  });

  it('keeps qualified meanings separate and refuses legacy symbol collisions or recursive taxonomy expansion', () => {
    const source = posts([
      { blog_id: 'ai', title: 'AI', tags: ['AI Models'] },
      { blog_id: 'fashion', title: 'Fashion', tags: ['Fashion Models'] },
      { blog_id: 'ambiguous', title: 'Unassigned', tags: ['Model'] },
      { blog_id: 'physics', title: 'Physics', tags: ['Physics'] },
      { blog_id: 'cpp', title: 'C++', tags: ['C++'] },
    ]);
    const index = publicTopicIndex(
      ['C++', 'AI Models', 'Fashion Models', 'Physics'],
      source,
      {
        Technology: { Topics: ['AI Models', 'Science'] },
        Fashion: { Topics: ['Fashion Models'] },
        Science: { Topics: ['Physics'] },
        'C#': { Topics: ['AI Models'] },
      }
    );
    expect(index.get('technology')?.posts.map((post) => post.blog_id)).toEqual([
      'ai',
    ]);
    expect(index.get('fashion')?.posts.map((post) => post.blog_id)).toEqual([
      'fashion',
    ]);
    expect(index.get('c')?.posts.map((post) => post.blog_id)).toEqual(['cpp']);
    expect(index.get('model')?.posts.map((post) => post.blog_id)).toEqual([
      'ambiguous',
    ]);
  });

  it('limits UI taxonomy to registered labels with public articles, retaining original labels and source data', () => {
    const catalog = {
      category: {
        Technology: { Topics: ['Go', 'Empty', 'C#'] },
        Languages: { Topics: ['C++'] },
        Hidden: { Topics: ['Hidden'] },
      },
    };
    const source = [
      ...posts([
        { blog_id: 'go', title: 'Go', tags: ['go'] },
        { blog_id: 'cpp', title: 'C++', tags: ['C++'] },
      ]),
      {
        blog_id: 'private',
        title: 'Hidden',
        tags: ['Hidden'],
        audience: 'group_only',
      },
    ] as never;
    const before = JSON.stringify(catalog);
    expect(activePublicTopicCatalog(catalog, source)).toEqual({
      category: {
        Technology: { Topics: ['Go'] },
      },
    });
    expect(JSON.stringify(catalog)).toBe(before);
    expect(publicTopicIndex(['Empty'], source).get('empty')?.posts).toEqual([]);
  });
});
