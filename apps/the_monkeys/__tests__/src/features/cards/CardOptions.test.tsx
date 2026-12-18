import { CardTemplatePicker } from '@/features/cards/components/CardTemplatePicker';
import {
  DEFAULT_CUSTOMIZATION,
  DEFAULT_INPUT,
  createDefaultState,
} from '@/features/cards/defaults';
import { useCardEditor } from '@/features/cards/hooks/useCardEditor';
import { useCardQr } from '@/features/cards/hooks/useCardQr';
import { getTemplateById } from '@/features/cards/registry';
import { getThemeById } from '@/features/cards/themes';
import { CardCustomization } from '@/features/cards/types';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import QRCode from 'qrcode';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn(async (value: string) => 'data:' + value) },
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const input = {
  ...DEFAULT_INPUT,
  contact: {
    firstName: 'Noor',
    lastName: 'Rao',
    phone: '+91 98765 43210',
    email: 'test@example.com',
  },
};
const c = DEFAULT_CUSTOMIZATION;
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
});

it('keeps saved designs and lets creators preview and select sector designs', () => {
  const choose = vi.fn();
  render(<CardTemplatePicker value='classic-clean' onChange={choose} />);
  expect(
    screen
      .getByRole('button', { name: 'Classic Clean' })
      .getAttribute('aria-pressed')
  ).toBe('true');
  for (const [label, id] of [
    ['Practice', 'practice'],
    ['Blueprint', 'blueprint'],
    ['Terminal', 'terminal'],
    ['Atelier', 'atelier'],
  ]) {
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(choose).toHaveBeenLastCalledWith(id);
    expect(getTemplateById(id).label).toBe(label);
  }
  expect(getTemplateById('unknown').id).toBe('classic-clean');
});
it('uses vCard by default and never substitutes contact details for invalid or disabled destinations', async () => {
  const { result, rerender } = renderHook(
    (options: typeof c) => useCardQr(input, options),
    { initialProps: c }
  );
  await waitFor(() =>
    expect(result.current.qrDataUrl).toContain('BEGIN:VCARD')
  );
  rerender({
    ...c,
    qrTarget: 'link',
    qrLink: 'https://example.com/schedule?visit=1',
  });
  await waitFor(() =>
    expect(result.current.qrDataUrl).toBe(
      'data:https://example.com/schedule?visit=1'
    )
  );
  rerender({ ...c, qrTarget: 'whatsapp' });
  await waitFor(() =>
    expect(result.current.qrDataUrl).toBe('data:https://wa.me/919876543210')
  );
  for (const qrLink of [
    '',
    'javascript:alert(1)',
    'https://name:password@example.org',
    'file:///private',
  ]) {
    rerender({ ...c, qrTarget: 'link', qrLink });
    expect(result.current.qrDataUrl).toBeUndefined();
    expect(result.current.qrError).toBeTruthy();
  }
  rerender({ ...c, showQr: false });
  expect(result.current.qrDataUrl).toBeUndefined();
  expect(result.current.qrError).toBeFalsy();
  expect(QRCode.toDataURL).toHaveBeenCalledTimes(3);
});

it('requires an explicit choice for unsupported saved QR targets', async () => {
  const { result, rerender } = renderHook(
    (options: typeof c) => useCardQr(input, options),
    { initialProps: { ...c, qrTarget: 'contact' } as CardCustomization }
  );
  await waitFor(() =>
    expect(result.current.qrDataUrl).toContain('BEGIN:VCARD')
  );
  for (const qrTarget of ['future', 'constructor', '', null, 1]) {
    const customization = JSON.parse(JSON.stringify({ ...c, qrTarget }));
    rerender(customization);
    expect(result.current.qrDataUrl).toBeUndefined();
    expect(result.current.qrPending).toBe(false);
    expect(result.current.qrError).toBeTruthy();
    for (const id of ['classic-clean', 'corporate-split']) {
      const { Render } = getTemplateById(id);
      const view = render(
        <Render
          input={input}
          customization={customization}
          theme={getThemeById('light')}
          qrDataUrl='old.png'
        />
      );
      expect(view.container.textContent).not.toContain('Scan to save');
      expect(view.container.querySelector('img[src="old.png"]')).toBeNull();
      view.unmount();
    }
  }
  expect(QRCode.toDataURL).toHaveBeenCalledTimes(1);
});

it.each([
  ['classic-clean', 44, 58],
  ['modern-minimal', 52, 72],
  ['corporate-split', 30, 44],
  ['dark-executive', 46, 63],
  ['aurora-glass', 40, 56],
  ['editorial-centered', 46, 65],
] as const)(
  'preserves the unversioned %s layout on re-open',
  (templateId, oldSize, newSize) => {
    const { Render } = getTemplateById(templateId);
    const current = createDefaultState({ templateId });
    const saved = createDefaultState({
      templateId,
      customization: { ...c, layoutVersion: undefined },
    });
    const props = { input, theme: getThemeById('light') };
    const view = render(
      <Render {...props} customization={saved.customization} />
    );
    expect(screen.getByText('Noor Rao').style.fontSize).toBe(oldSize + 'px');
    expect(screen.getByText('Noor Rao').style.display).toBe('flex');
    if (
      [
        'classic-clean',
        'corporate-split',
        'aurora-glass',
        'editorial-centered',
      ].includes(templateId)
    ) {
      expect(screen.getByText('NO')).toBeTruthy();
    }
    view.rerender(<Render {...props} customization={current.customization} />);
    expect(screen.getByText('Noor Rao').style.fontSize).toBe(newSize + 'px');
  }
);

it('keeps an explicit Inter choice across templates and after a reload', () => {
  const editor = renderHook(() => useCardEditor());
  act(() => editor.result.current.setTemplate('dark-executive'));
  expect(editor.result.current.state.customization.fontFamily).toBe('georgia');
  act(() => editor.result.current.updateCustomization({ fontFamily: 'inter' }));
  for (const id of [
    'dark-executive',
    'editorial-centered',
    'atelier',
    'blueprint',
  ]) {
    act(() => editor.result.current.setTemplate(id));
    const { Render } = getTemplateById(id);
    const { customization } = createDefaultState(editor.result.current.state);
    expect(customization.fontFamily).toBe('inter');
    const view = render(
      <Render
        input={input}
        theme={getThemeById('light')}
        customization={customization}
      />
    );
    expect(view.container.firstElementChild?.getAttribute('style')).toContain(
      '--font-inter'
    );
    view.unmount();
  }
});
it('re-encodes legacy QR images before export with a refreshed layout', async () => {
  const { result, rerender } = renderHook(
    (options: CardCustomization) => useCardQr(input, options),
    { initialProps: { ...c, layoutVersion: undefined } as CardCustomization }
  );
  await waitFor(() => expect(result.current.qrDataUrl).toBeTruthy());
  expect(QRCode.toDataURL).toHaveBeenLastCalledWith(
    expect.any(String),
    expect.objectContaining({ margin: 0, width: 512 })
  );
  rerender(c);
  expect(result.current.qrDataUrl).toBeUndefined();
  expect(result.current.qrPending).toBe(true);
  await waitFor(() => expect(result.current.qrDataUrl).toBeTruthy());
  expect(QRCode.toDataURL).toHaveBeenLastCalledWith(
    expect.any(String),
    expect.objectContaining({ margin: 4, width: 768 })
  );
});

it('discards an obsolete QR while a new one is rendering and reports a failed encode', async () => {
  const { result, rerender } = renderHook(
    (options: typeof c) => useCardQr(input, options),
    { initialProps: c }
  );
  await waitFor(() => expect(result.current.qrDataUrl).toBeTruthy());
  vi.mocked(QRCode.toDataURL).mockRejectedValueOnce(new Error('too long'));
  rerender({ ...c, qrTarget: 'link', qrLink: 'https://example.org' });
  expect(result.current.qrDataUrl).toBeUndefined();
  await waitFor(() => expect(result.current.qrError).toBeTruthy());
});
