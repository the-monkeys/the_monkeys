import { xShare } from '@/features/snapshot/templates/XShare';
import { BRAND_URL } from '@/features/snapshot/templates/_shared';
import { DEFAULT_THEME_ID, getThemeById } from '@/features/snapshot/themes';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

it('brands exported X cards with the current public domain', () => {
  const Render = xShare.Render;
  const html = renderToStaticMarkup(
    <Render
      input={{ source: 'manual', title: 'Community project handovers' }}
      theme={getThemeById(DEFAULT_THEME_ID)}
      accent='#FF5542'
    />
  );
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const labels = Array.from(doc.querySelectorAll('div')).filter(
    (node) =>
      node.children.length === 0 && node.textContent?.trim() === BRAND_URL
  );
  expect(BRAND_URL).toBe('monkeys.com.co');
  expect(labels).toHaveLength(1);
});
