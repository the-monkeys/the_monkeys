import { getPostSeoContent } from '@/lib/postSeoContent';
import {
  canonicalPostDocumentTitleSlug,
  publicationPostSlug,
} from '@/lib/postUrl';
import { describe, expect, it } from 'vitest';

const title = {
  type: 'header',
  data: { level: 1, text: 'Linux server monitoring' },
};
const explanation =
  'Use Prometheus to collect Linux server metrics and Grafana to inspect CPU, memory and filesystem usage.';

describe('automatic article descriptions', () => {
  it.each([
    [
      'Exploring Norway by train',
      'Compare rail routes, seasonal schedules and local travel options when planning a journey through Norway.',
    ],
    [
      'Building a small business',
      'Consider customer needs, operating costs and cash flow before deciding how to grow a small business sustainably.',
    ],
    [
      'Understanding independent cinema',
      'Independent cinema brings together local stories, creative experimentation and a wide range of cultural perspectives.',
    ],
  ])(
    'uses explanatory prose across subjects without changing the article: %s',
    (heading, prose) => {
      const document = {
        blocks: [
          { ...title, data: { level: 1, text: heading } },
          {
            type: 'header',
            data: {
              level: 2,
              text: 'Everything you need to know before getting started with this example',
            },
          },
          { type: 'paragraph', data: { text: prose } },
        ],
      };
      const before = JSON.stringify(document);
      const content = getPostSeoContent(document);
      expect(content.description).toBe(prose);
      expect(content.title).toBe(heading);
      expect(JSON.stringify(document)).toBe(before);
    }
  );

  it('keeps the established fallback when a document only contains headings', () => {
    const content = getPostSeoContent({
      blocks: [
        title,
        {
          type: 'header',
          data: {
            level: 2,
            text: 'The technical details of installing and configuring the monitoring stack',
          },
        },
      ],
    });
    expect(content.description).toBe('Read this community post on Monkeys.');
    expect(content.title).toBe('Linux server monitoring');
  });

  it('keeps meaningful paragraphs and nested list wording without changing the document', () => {
    const document = {
      blocks: [
        title,
        { type: 'paragraph', data: { text: 'Start here.' } },
        { type: 'paragraph', data: { text: explanation } },
        {
          type: 'list',
          data: {
            items: [
              {
                content: 'CPU metrics',
                items: [{ content: 'Idle time', items: [] }],
              },
            ],
          },
        },
      ],
    };
    const before = JSON.stringify(document);
    const content = getPostSeoContent(document);
    expect(content.description).toBe(explanation);
    expect(content.articleBody).toContain('CPU metrics Idle time');
    expect(content.articleBody).not.toContain('[object Object]');
    expect(JSON.stringify(document)).toBe(before);
  });

  it('tolerates malformed legacy entries without losing the usable article metadata', () => {
    const content = getPostSeoContent({
      blocks: [
        null,
        'broken',
        {},
        title,
        { type: 'paragraph', data: { text: explanation } },
      ],
    });
    expect(content.title).toBe('Linux server monitoring');
    expect(content.description).toBe(explanation);
  });
});

describe('Markdown article discovery', () => {
  it('reads supported Markdown prose without changing established titles or source', () => {
    const prose =
      'Students can compare research methods and discuss the evidence with their study group before publishing a report.';
    const document = {
      blocks: [
        title,
        {
          type: 'markdown',
          data: {
            markdown: `# Research notes\n\n${prose}\n\n- [Review methods](https://example.com)\n- **Check evidence**\n\n\`\`\`js\nprivateImplementation()\n\`\`\`\n<script>doNotDescribeThis()</script>`,
          },
        },
      ],
    };
    const before = JSON.stringify(document);
    const result = getPostSeoContent(document);
    expect(result.title).toBe('Linux server monitoring');
    expect(result.description).toContain(prose);
    expect(result.description).not.toContain('Research notes');
    expect(result.articleBody).toContain('Review methods');
    expect(result.articleBody).toContain('Check evidence');
    expect(result.articleBody).not.toContain('privateImplementation');
    expect(result.articleBody).not.toContain('doNotDescribeThis');
    expect(JSON.stringify(document)).toBe(before);
  });

  it('retains prose from Markdown tables, nested quotes and lists', () => {
    const result = getPostSeoContent({
      blocks: [
        title,
        {
          type: 'markdown',
          data: {
            markdown:
              '> A careful comparison helps readers understand the research and its limitations.\n\n| Method | Result |\n| --- | --- |\n| Interviews | Detailed answers |\n\n- Parent\n  - Child',
          },
        },
      ],
    });
    expect(result.description).toContain('careful comparison');
    expect(result.articleBody).toContain('Interviews');
    expect(result.articleBody).toContain('Detailed answers');
    expect(result.articleBody).toContain('Parent Child');
  });

  it.each([null, 23, {}, ['not prose']])(
    'ignores malformed Markdown data: %j',
    (markdown) => {
      const result = getPostSeoContent({
        blocks: [title, { type: 'markdown', data: { markdown } }],
      });
      expect(result.description).toBe('Read this community post on Monkeys.');
      expect(result.title).toBe('Linux server monitoring');
    }
  );
});

it('keeps legacy title-derived URLs and explicit published URLs unchanged for native and Markdown blocks', () => {
  const document = {
    blocks: [
      { type: 'title', data: { text: 'The original title' } },
      { type: 'header', data: { level: 2, text: 'Details' } },
      {
        type: 'markdown',
        data: {
          markdown:
            'Useful research findings and a careful discussion of the available evidence.',
        },
      },
    ],
  };
  const before = JSON.stringify(document);
  expect(publicationPostSlug(document, 'abc123')).toBe('details-abc123');
  expect(
    canonicalPostDocumentTitleSlug(document, 'published-title-abc123', 'abc123')
  ).toBe('published-title');
  expect(JSON.stringify(document)).toBe(before);
});

it('omits inline script/style contents from Markdown search presentation', () => {
  const document = {
    blocks: [
      title,
      {
        type: 'markdown',
        data: {
          markdown:
            'Useful research prose helps the reader understand the evidence. <script>secretImplementation()</script> <style>.hidden { color: red; }</style> More visible prose.',
        },
      },
    ],
  };
  const result = getPostSeoContent(document);
  for (const field of [result.description, result.articleBody]) {
    expect(field).toContain('Useful research prose');
    expect(field).not.toContain('secretImplementation');
    expect(field).not.toContain('color: red');
  }
});

it('preserves inline word boundaries and punctuation in Markdown prose', () => {
  const result = getPostSeoContent({
    blocks: [
      title,
      {
        type: 'markdown',
        data: {
          markdown:
            'Research co**oper**ation helps us understand [the evidence](https://example.com). It supports **careful** decisions.',
        },
      },
    ],
  });
  expect(result.description).toBe(
    'Research cooperation helps us understand the evidence. It supports careful decisions.'
  );
  expect(result.articleBody).toContain(
    'Research cooperation helps us understand the evidence.'
  );
});

it('keeps visible Markdown HTML and line-break boundaries without hidden contents', () => {
  const result = getPostSeoContent({
    blocks: [
      title,
      {
        type: 'markdown',
        data: {
          markdown:
            '<p>Visible research prose explains the evidence and helps readers understand the methods.</p>\n\nResearch<br>methods and [references](https://example.com).',
        },
      },
    ],
  });
  expect(result.description).toContain('Visible research prose');
  expect(result.articleBody).toContain('Research methods and references.');
});

it('preserves literal angle brackets in Markdown inline code', () => {
  const result = getPostSeoContent({
    blocks: [
      title,
      {
        type: 'markdown',
        data: {
          markdown:
            'Use `List<T>` to explain generic types clearly when describing a reusable collection.',
        },
      },
    ],
  });
  expect(result.description).toContain('List<T>');
  expect(result.articleBody).toContain('List<T>');
});

it('uses explanatory prose rather than raw HTML headings in Markdown descriptions', () => {
  const prose =
    'Research methods should be explained carefully so readers can compare the evidence and understand its limitations.';
  const result = getPostSeoContent({
    blocks: [
      title,
      {
        type: 'markdown',
        data: { markdown: `<h2>Section heading</h2>\n\n${prose}` },
      },
    ],
  });
  expect(result.description).toBe(prose);
  expect(result.articleBody).toContain('Section heading');
});
