import { selectPublicRelatedPosts } from '@/lib/publicRelatedPosts';
import { describe, expect, it } from 'vitest';

const post = (blog_id: string, tags: string[], patch = {}) => ({
  blog_id,
  title: `Post ${blog_id}`,
  tags,
  published_time: '2024-01-01T00:00:00Z',
  ...patch,
});

describe('public related-content discovery', () => {
  it.each([
    ['travel', 'budget'],
    ['business', 'startups'],
    ['culture', 'cinema'],
  ])(
    'ranks distinct shared topics before the six-result limit: %s / %s',
    (first, second) => {
      const blogs = [
        ...Array.from({ length: 7 }, (_, i) => post(`broad-${i}`, [first])),
        post('specific', [first, second]),
      ];
      const before = JSON.stringify(blogs);
      const result = selectPublicRelatedPosts({ blogs }, 'current', [
        first,
        second,
      ]);
      expect(result.map((entry) => entry.blog_id)).toEqual([
        'specific',
        'broad-0',
        'broad-1',
        'broad-2',
        'broad-3',
        'broad-4',
      ]);
      expect(JSON.stringify(blogs)).toBe(before);
    }
  );

  it('normalizes case and whitespace, ignores repeated tags and retains catalog order for ties', () => {
    const blogs = [
      post('repeated', [' TRAVEL ', 'travel', 'Travel', 'travel']),
      post('second-single', ['budget']),
      post('both', [' Travel', 'BUDGET ']),
      post('both', ['travel', 'budget']),
    ];
    expect(
      selectPublicRelatedPosts({ blogs }, 'current', [
        'travel',
        ' BUDGET ',
        'travel',
      ]).map((entry) => entry.blog_id)
    ).toEqual(['both', 'repeated', 'second-single']);
  });

  it('excludes unavailable and non-public candidates before selecting recommendations', () => {
    const tags = ['travel', 'budget'];
    const blogs = [
      post('current', tags),
      post('private', tags, { audience: 'group_only' }),
      post('draft', tags, { is_draft: true }),
      post('archived', tags, { is_archived: true }),
      post('scheduled', tags, { is_scheduled: true }),
      post('future', tags, { published_time: '2099-01-01T00:00:00Z' }),
      post('restricted', tags, { is_nsfw: true }),
      post('rated', tags, { content_rating: { is_nsfw: true } }),
      post('redacted', tags, { content_unavailable: true }),
      post('unrelated', ['science']),
      post('safe-legacy', ['travel']),
    ];
    expect(
      selectPublicRelatedPosts({ blogs }, 'current', tags).map(
        (entry) => entry.blog_id
      )
    ).toEqual(['safe-legacy']);
    expect(selectPublicRelatedPosts({ blogs }, 'current', [])).toEqual([]);
    expect(selectPublicRelatedPosts({ blogs: null }, 'current', tags)).toEqual(
      []
    );
  });
});
