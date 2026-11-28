import { describe, expect, it } from 'vitest';

import { landingEntityGraph, landingMetadata } from './landingPageSeo';

describe('landing page SEO', () => {
  it('positions Monkeys around posts, events, groups, content, and community', () => {
    const metadata = JSON.stringify(landingMetadata).toLowerCase();

    for (const term of [
      'content',
      'posts',
      'articles',
      'discussions',
      'events',
      'groups',
      'community',
      'studio',
    ]) {
      expect(metadata).toContain(term);
    }
    expect(metadata).not.toMatch(/blog|blogging/);
    expect(metadata).not.toContain('\u2014');
    expect(landingMetadata.title).toEqual({
      absolute: 'Monkeys | Articles, Discussions, Groups and Events',
    });
  });

  it('publishes crawlable navigation for the current product areas', () => {
    const schema = JSON.stringify(landingEntityGraph);

    expect(schema).toContain('CollectionPage');
    expect(schema).toContain('SiteNavigationElement');
    expect(schema).toContain('https://monkeys.com.co/events');
    expect(schema).toContain('https://monkeys.com.co/discussions');
    expect(schema).toContain('https://monkeys.com.co/snapshot/new');
    expect(schema).toContain('https://monkeys.com.co/groups');
    expect(schema).toContain('https://monkeys.com.co/topics/explore');
    expect(schema).toContain('https://buddhicintaka.com/#organization');
    expect(schema).toContain('Buddhicintaka (OPC) Pvt. Ltd.');
    expect(schema).toContain('https://monkeys.com.co/#brand');
    expect(schema).toContain('https://monkeys.com.co/#website');
  });
});
