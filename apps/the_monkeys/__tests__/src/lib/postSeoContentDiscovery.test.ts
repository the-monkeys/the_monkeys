import { getPostSeoContent } from '@/lib/postSeoContent';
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
