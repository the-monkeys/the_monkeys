import { CardTemplatePicker } from '@/features/cards/components/CardTemplatePicker';
import {
  DEFAULT_CUSTOMIZATION,
  DEFAULT_INPUT,
} from '@/features/cards/defaults';
import { useCardQr } from '@/features/cards/hooks/useCardQr';
import { getTemplateById } from '@/features/cards/registry';
import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import QRCode from 'qrcode';
import { afterEach, expect, it, vi } from 'vitest';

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
it('keeps saved designs and lets creators preview and select sector designs', () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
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
