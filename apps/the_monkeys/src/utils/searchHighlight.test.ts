import { describe, expect, it } from 'vitest';

import { sanitizeHighlight } from './searchHighlight';

function render(fragments?: string[], plain?: string) {
  const card = document.createElement('div');
  card.innerHTML = sanitizeHighlight(fragments, plain);
  return card;
}

describe('article search highlights', () => {
  it('renders the same punctuation as the original title and excerpt', () => {
    const plain = 'Grafana and&nbsp;cAdvisor, Docker &amp; Persistent Volumes';
    const card = render([
      '<mark>Grafana</mark> and&amp;nbsp;cAdvisor, Docker &amp;amp; Persistent Volumes',
    ]);
    expect(card.textContent).toBe(render(undefined, plain).textContent);
    expect(card.textContent?.replace(/\s/g, ' ')).toBe(
      'Grafana and cAdvisor, Docker & Persistent Volumes'
    );
    expect(card.querySelector('mark')?.textContent).toBe('Grafana');
  });

  it('keeps ordinary ampersands, quotes and fragment boundaries', () => {
    const card = render([
      'R&amp;D &amp;#8212; A&amp;B',
      '&amp;quot;x&amp;#x22;',
    ]);
    expect(card.textContent).toBe('R&D — A&B … "x"');
  });

  it('keeps encoded tags as text and strips attributes from real marks', () => {
    const card = render([
      '<mark onclick="bad()">code</mark> &amp;lt;img src=x&amp;gt;',
    ]);
    expect(card.textContent).toBe('code <img src=x>');
    expect(card.querySelector('img, [onclick]')).toBeNull();
    expect(render([], '<mark>plain</mark>').children).toHaveLength(0);
  });
});
