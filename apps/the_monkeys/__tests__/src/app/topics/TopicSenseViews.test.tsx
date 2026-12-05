import TopicPage, { generateMetadata } from '@/app/topics/[topic]/page';
import { fetchTopicPage } from '@/app/topics/[topic]/topicData';
import { buildTopicSitemap } from '@/app/topics/sitemap';
import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import { topicSenseCandidates } from '@/lib/topicSenses';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/constants/api', () => ({
  API_URL: 'http://127.0.0.1:9/api/v1',
  API_URL_V2: 'http://127.0.0.1:9/api/v2',
  LIVE_URL: 'https://monkeys.com.co',
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
vi.mock('@/app/topics/[topic]/components/TopicFollowButton', () => ({
  default: ({ topic }: any) => <button>Follow {topic}</button>,
}));
vi.mock('@/app/topics/[topic]/components/BlogsByTopic', () => ({
  BlogsByTopic: ({ blogs }: any) => (
    <ul>
      {blogs.map((p: any) => (
        <li key={p.blog_id}>{p.title}</li>
      ))}
    </ul>
  ),
}));

const ai = {
  id: 'topic1-ai',
  slug: 'ai-model',
  label: 'AI models',
  category: 'Technology',
  topic_id: 1,
  topic_label: 'Model',
};
const fashion = {
  id: 'topic1-fashion',
  slug: 'fashion-model',
  label: 'Fashion models',
  category: 'Fashion',
  topic_id: 1,
  topic_label: 'Model',
};
const catalog = {
  category: { Tech: { Topics: ['Model', 'model', 'C++', 'C#', 'Go'] } },
};
const base = [
  { blog_id: 'a', title: 'AI article', tags: ['Model'], topic_senses: [ai] },
  {
    blog_id: 'b',
    title: 'Fashion article',
    tags: ['Model'],
    topic_senses: [fashion],
  },
  { blog_id: 'u', title: 'Unclassified article', tags: ['Model'] },
];
let raw: any[] = [];
const props = (sense?: unknown, view?: string) =>
  ({
    params: { topic: 'model' },
    searchParams: {
      ...(sense === undefined ? {} : { sense }),
      ...(view ? { view } : {}),
    },
  }) as any;
const html = (input: any) => TopicPage(input).then(renderToStaticMarkup);
beforeEach(() => {
  raw = structuredClone(base);
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (url: any) =>
        new Response(
          JSON.stringify(
            String(url).includes('/user/category')
              ? catalog
              : { blogs: raw, total_blogs: raw.length, topic_page_version: '2' }
          )
        )
    )
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('optional current public topic senses', () => {
  it('retains validated assignments through the real public normalizer and excludes all protected rows', () => {
    const protectedRows = [
      { is_nsfw: true },
      { content_rating: { is_nsfw: true } },
      { content_unavailable: true },
      { audience: 'group_only' },
      { is_draft: true },
      { is_archived: true },
      { is_scheduled: true },
    ].map((flags, i) => ({ ...base[0], blog_id: 'hidden' + i, ...flags }));
    const input = { blogs: [...raw, ...protectedRows] };
    const before = JSON.stringify(input);
    const posts = normalizePublicPosts(input);
    expect(posts.map((p) => p.blog_id)).toEqual(['a', 'b', 'u']);
    expect(posts[0].topic_senses).toEqual([ai]);
    expect(JSON.stringify(input)).toBe(before);
  });
  it.each(
    [
      null,
      'invalid',
      {},
      [{ ...ai, topic_id: 0 }],
      [{ ...ai, topic_id: 1.5 }],
      [{ ...ai, slug: '../ai' }],
      [{ ...ai, slug: 'AI' }],
      [{ ...ai, label: '' }],
      [{ ...ai, category: ' ' }],
      [{ ...ai, topic_label: '' }],
      [{ ...ai, id: 'x'.repeat(129) }],
      Array.from({ length: 33 }, () => ai),
    ].map((value) => ({ value }))
  )(
    'ignores malformed optional metadata without changing legacy normalization: $value',
    ({ value }) => {
      const legacy = { ...base[0] };
      delete (legacy as any).topic_senses;
      expect(
        normalizePublicPosts({ blogs: [{ ...legacy, topic_senses: value }] })
      ).toEqual(normalizePublicPosts({ blogs: [legacy] }));
    }
  );
  it('deduplicates exact assignments and discards conflicting metadata rather than choosing a meaning', () => {
    expect(
      normalizePublicPosts({
        blogs: [{ ...base[0], topic_senses: [ai, ai] }],
      })[0].topic_senses
    ).toEqual([ai]);
    expect(
      normalizePublicPosts({
        blogs: [
          { ...base[0], topic_senses: [ai, { ...ai, label: 'Contradictory' }] },
        ],
      })[0]
    ).not.toHaveProperty('topic_senses');
  });
  it('preserves the byte-level legacy fixture when metadata is absent', async () => {
    raw = raw.map(({ topic_senses, ...post }) => post);
    expect({
      metadata: await generateMetadata(props()),
      html: await html(props()),
    }).toMatchSnapshot();
  });
  it('keeps literal membership and follow identity while exposing only populated qualified sense links', async () => {
    const result = await fetchTopicPage('model');
    expect(result.blogs.map((p) => p.blog_id)).toEqual(['a', 'b', 'u']);
    expect(result.followTopic).toBe('Model');
    const page = await html(props());
    expect(page).toContain('href="/topics/model?sense=ai-model"');
    expect(page).toContain('href="/topics/model?sense=fashion-model"');
    expect(page).toContain('Follow Model');
  });
  it('uses one filtered result for sense heading, canonical, schema and existing topic follow', async () => {
    const page = await html(props('ai-model'));
    const meta = await generateMetadata(props('ai-model'));
    expect(meta.title).toEqual({
      absolute: 'AI models Posts and Community | Monkeys',
    });
    expect(meta.alternates?.canonical).toBe(
      'https://monkeys.com.co/topics/model?sense=ai-model'
    );
    expect(meta.openGraph?.url).toBe(meta.alternates?.canonical);
    expect(page).toContain('AI models');
    expect(page).toContain('AI article');
    expect(page).not.toContain('Fashion article');
    expect(page).not.toContain('Unclassified article');
    expect(page).toContain('Follow Model');
    expect(page).not.toContain('Follow AI models');
    const schema = JSON.parse(
      /<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/.exec(
        page
      )![1]
    );
    expect(schema.url).toBe(meta.alternates?.canonical);
    expect(schema.name).toBe('AI models Posts and Community');
    expect(schema.mainEntity.numberOfItems).toBe(1);
    expect(schema.mainEntity.itemListElement.map((p: any) => p.name)).toEqual([
      'AI article',
    ]);
  });
  it.each(['unknown', '', '../ai-model', ['ai-model', 'fashion-model']])(
    'returns404 for an unsupported explicit sense: %j',
    async (sense) => {
      await expect(html(props(sense))).rejects.toThrow('NOT_FOUND');
      await expect(generateMetadata(props(sense))).rejects.toThrow('NOT_FOUND');
    }
  );
  it('keeps category views separate and rejects mixing a category union with a literal-topic sense', async () => {
    const cat = {
      params: { topic: 'tech' },
      searchParams: { view: 'category' },
    };
    expect((await generateMetadata(cat)).alternates?.canonical).toBe(
      'https://monkeys.com.co/topics/tech?view=category'
    );
    expect(await html(cat)).not.toContain('?sense=');
    await expect(
      html({ ...cat, searchParams: { view: 'category', sense: 'ai-model' } })
    ).rejects.toThrow('NOT_FOUND');
  });
  it('never borrows an assignment from another original tag or a colliding C# label', async () => {
    raw = [
      { ...base[0], topic_senses: [{ ...ai, topic_label: 'Data Model' }] },
    ];
    await expect(html(props('ai-model'))).rejects.toThrow('NOT_FOUND');
    raw = [
      {
        blog_id: 'cpp',
        title: 'C++ article',
        tags: ['C++'],
        topic_senses: [{ ...ai, topic_label: 'C#' }],
      },
      {
        blog_id: 'cs',
        title: 'C# article',
        tags: ['C#'],
        topic_senses: [{ ...fashion, topic_label: 'C#' }],
      },
    ];
    await expect(
      html({ params: { topic: 'c' }, searchParams: { sense: 'fashion-model' } })
    ).rejects.toThrow('NOT_FOUND');
    expect((await fetchTopicPage('c')).blogs.map((p) => p.blog_id)).toEqual([
      'cpp',
    ]);
  });
  it('suppresses conflicting qualified slugs instead of mixing homonyms across article assignments', async () => {
    raw[1].topic_senses = [{ ...fashion, slug: 'ai-model' }];
    await expect(html(props('ai-model'))).rejects.toThrow('NOT_FOUND');
    expect((await fetchTopicPage('model')).blogs).toHaveLength(3);
  });
  it('requires eligible current candidates, not private assignments, for an explicit sense', async () => {
    raw = [base[0], { ...base[1], audience: 'group_only' }];
    await expect(html(props('fashion-model'))).rejects.toThrow('NOT_FOUND');
  });
  it('adds only disambiguating populated sense URLs once per literal topic slug', () => {
    const urls = buildTopicSitemap(
      ['Model', 'model'],
      normalizePublicPosts({ blogs: base })
    ).map((p) => p.url);
    expect(urls).toEqual([
      'https://monkeys.com.co/topics/model',
      'https://monkeys.com.co/topics/model?sense=ai-model',
      'https://monkeys.com.co/topics/model?sense=fashion-model',
    ]);
    expect(
      buildTopicSitemap(
        ['Model'],
        normalizePublicPosts({ blogs: [base[0]] })
      ).map((p) => p.url)
    ).toEqual(['https://monkeys.com.co/topics/model']);
    const duplicateLists = [{ ...base[0], topic_senses: [ai, fashion] }];
    expect(
      buildTopicSitemap(
        ['Model'],
        normalizePublicPosts({ blogs: duplicateLists })
      ).map((p) => p.url)
    ).toEqual(['https://monkeys.com.co/topics/model']);
  });
  it('does not infer equivalence between different stable identities sharing display metadata', async () => {
    raw[1] = {
      ...base[1],
      tags: ['model'],
      topic_senses: [
        { ...ai, id: 'other-ai', topic_id: 2, topic_label: 'model' },
      ],
    };
    await expect(html(props('ai-model'))).rejects.toThrow('NOT_FOUND');
    expect((await fetchTopicPage('model')).blogs).toHaveLength(3);
  });
  it('rejects array-shaped category parameters when an explicit sense is supplied', async () => {
    const input = {
      ...props('ai-model'),
      searchParams: { view: ['category', 'category'], sense: 'ai-model' },
    };
    await expect(html(input)).rejects.toThrow('NOT_FOUND');
    await expect(generateMetadata(input)).rejects.toThrow('NOT_FOUND');
  });
  it('does not add a single subset URL when the other sense duplicates the whole literal topic', () => {
    const posts = normalizePublicPosts({
      blogs: [base[0], { ...base[1], topic_senses: [ai, fashion] }],
    });
    expect(buildTopicSitemap(['Model'], posts).map((row) => row.url)).toEqual([
      'https://monkeys.com.co/topics/model',
    ]);
  });
  it.each([
    { field: 'label', value: '\u{1f9e0}'.repeat(160) },
    { field: 'category', value: '\u{1f30d}'.repeat(100) },
    { field: 'topic_label', value: '\u{1f9e0}'.repeat(160) },
  ])(
    'retains backend-valid astral Unicode in $field without rewriting it',
    ({ field, value }) => {
      const sense = { ...ai, [field]: value };
      const post = {
        ...base[0],
        tags: [sense.topic_label],
        topic_senses: [sense],
      };
      const normalized = normalizePublicPosts({ blogs: [post] });
      expect(normalized[0].topic_senses).toEqual([sense]);
      expect(
        topicSenseCandidates(sense.topic_label, normalized)[0].posts[0].tags
      ).toEqual([sense.topic_label]);
    }
  );
  it('keeps a Hindi multiword authored tag with astrals as one exact 160-rune value', () => {
    const prefix =
      '\u0938\u094d\u0925\u093e\u0928\u0940\u092f \u092d\u093e\u0937\u093e \u092e\u0949\u0921\u0932 ';
    const topicLabel =
      prefix + '\u{1f9e0}'.repeat(160 - Array.from(prefix).length);
    const sense = {
      ...ai,
      topic_label: topicLabel,
      label:
        '\u092d\u093e\u0937\u093e \u092e\u0949\u0921\u0932 ' +
        '\u{1f9e0}'.repeat(140),
    };
    expect(Array.from(topicLabel)).toHaveLength(160);
    const normalized = normalizePublicPosts({
      blogs: [{ ...base[0], tags: [topicLabel], topic_senses: [sense] }],
    });
    expect(normalized[0].tags).toEqual([topicLabel]);
    expect(normalized[0].topic_senses).toEqual([sense]);
    expect(topicSenseCandidates(topicLabel, normalized)[0].label).toBe(
      sense.label
    );
    expect(
      topicSenseCandidates(
        topicLabel,
        normalizePublicPosts({
          blogs: [{ ...base[0], tags: [prefix.trim()], topic_senses: [sense] }],
        })
      )
    ).toEqual([]);
  });
  it.each(['label', 'category', 'topic_label'] as const)(
    'bounds $field at 640 UTF-16 units and preserves nonblank/control validation',
    (field) => {
      const atLimit = { ...ai, [field]: '\u{1f9e0}'.repeat(320) };
      expect(atLimit[field]).toHaveLength(640);
      expect(
        normalizePublicPosts({
          blogs: [{ ...base[0], topic_senses: [atLimit] }],
        })[0].topic_senses
      ).toEqual([atLimit]);
      for (const value of [
        '\u0905'.repeat(641),
        '\u{1f9e0}'.repeat(321),
        '  ',
        '\u092d\u093e\u0937\u093e\nmodel',
      ]) {
        expect(
          normalizePublicPosts({
            blogs: [{ ...base[0], topic_senses: [{ ...ai, [field]: value }] }],
          })[0]
        ).not.toHaveProperty('topic_senses');
      }
    }
  );
});
