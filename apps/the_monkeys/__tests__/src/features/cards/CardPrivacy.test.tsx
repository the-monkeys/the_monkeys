import EditCardPage from '@/app/cards/[cardId]/page';
import NewCardPage from '@/app/cards/new/page';
import { CardGallery } from '@/features/cards/components/CardGallery';
import { CardsAuthGuard } from '@/features/cards/components/CardsAuthGuard';
import { createDefaultState } from '@/features/cards/defaults';
import { clearDraft, loadDraft, saveDraft } from '@/features/cards/lib/storage';
import { downloadVCard } from '@/features/cards/lib/vcard';
import { CardState } from '@/features/cards/types';
import axiosInstance from '@/services/api/axiosInstance';
import { createServerCard, updateServerCard } from '@/services/cards/cardsApi';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let account: string | undefined;
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({
    data: account
      ? { account_id: account, username: 'shared-name', first_name: account }
      : undefined,
  }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/cards',
  useParams: () => ({ cardId: 'saved' }),
}));
vi.mock('@/services/api/axiosInstance', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));
vi.mock('@/hooks/user/useGetAuthUserProfile', () => ({ default: () => ({}) }));
vi.mock('@/features/cards/lib/prefill', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cards/lib/prefill')>()),
  fetchProfileAvatarDataUrl: async () => undefined,
}));
vi.mock('@/features/cards/lib/vcard', () => ({
  downloadVCard: vi.fn(),
  generateVCard: () => '',
}));
vi.mock('qrcode', () => ({
  default: { toDataURL: async () => 'data:encoded' },
}));
vi.mock('@/features/cards/components/PrivateAddressPicker', () => ({
  PrivateAddressPicker: () => null,
}));
vi.mock('@/features/cards/components/CardTemplatePicker', () => ({
  CardTemplatePicker: () => null,
}));

const card = (name: string) => ({
  id: 'saved',
  name,
  account_id: account,
  card_state: JSON.stringify(
    createDefaultState({
      input: {
        contact: { firstName: name, lastName: '' },
        socialLinks: [],
      },
    })
  ),
});

beforeEach(() => {
  account = 'Alice';
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('isolates drafts across logout, account switches and a shared username, leaving unowned data untouched', () => {
  const unowned = card('Unknown owner').card_state;
  localStorage.setItem('monkeys_card_draft', unowned);
  const view = render(<NewCardPage />);
  const firstName = () =>
    screen.getByLabelText(/First Name/) as HTMLInputElement;
  expect(firstName().value).toBe('Alice');
  fireEvent.change(firstName(), { target: { value: 'Alice draft' } });
  account = undefined;
  view.rerender(<NewCardPage />);
  expect(screen.queryByLabelText(/First Name/)).toBeNull();
  account = 'Bob';
  view.rerender(<NewCardPage />);
  expect(firstName().value).toBe('Bob');
  fireEvent.change(firstName(), { target: { value: 'Bob draft' } });
  account = 'Alice';
  view.rerender(<NewCardPage />);
  expect(firstName().value).toBe('Alice draft');
  clearDraft('Alice');
  expect(loadDraft('Bob')?.input.contact.firstName).toBe('Bob draft');
  expect(loadDraft(undefined)).toBeUndefined();
  expect(localStorage.getItem('monkeys_card_draft')).toBe(unowned);
});

it('resets a mounted gallery and editor immediately on account change', async () => {
  const get = vi.mocked(axiosInstance.get);
  get
    .mockResolvedValueOnce({ data: { cards: [card('Alice card')] } })
    .mockResolvedValueOnce({ data: { cards: [card('Bob card')] } });
  const gallery = () => (
    <CardsAuthGuard>
      <CardGallery />
    </CardsAuthGuard>
  );
  const view = render(gallery());
  await screen.findByText('Alice card');
  account = 'Bob';
  view.rerender(gallery());
  expect(screen.queryByText('Alice card')).toBeNull();
  await screen.findByText('Bob card');
  view.unmount();
  get
    .mockResolvedValueOnce({ data: card('Bob saved') })
    .mockRejectedValueOnce(new Error('Not found'));
  const edit = render(<EditCardPage />);
  await screen.findByDisplayValue('Bob saved');
  account = 'Alice';
  edit.rerender(<EditCardPage />);
  expect(screen.queryByDisplayValue('Bob saved')).toBeNull();
  await screen.findByText('Card not found');
});

it('duplicates the displayed card without a second read across identities', async () => {
  const source = card('Alice card');
  const get = vi
    .mocked(axiosInstance.get)
    .mockResolvedValue({ data: { cards: [source] } });
  const post = vi
    .mocked(axiosInstance.post)
    .mockResolvedValue({ data: source });
  render(
    <CardsAuthGuard>
      <CardGallery />
    </CardsAuthGuard>
  );
  fireEvent.click(await screen.findByText('Duplicate'));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/user/cards',
      expect.objectContaining({
        card_state: JSON.parse(source.card_state),
      })
    )
  );
  expect(get).not.toHaveBeenCalledWith('/user/cards/saved');
});

it('keeps an incomplete booking link in memory only and allows both standalone vCard downloads', () => {
  render(<NewCardPage />);
  const target = screen.getByLabelText('QR destination');
  fireEvent.change(target, { target: { value: 'link' } });
  const booking = () =>
    screen.getByLabelText(/booking link/) as HTMLInputElement;
  fireEvent.change(booking(), { target: { value: 'http://private.test' } });
  const downloads = screen.getAllByRole('button', { name: 'Download vCard' });
  expect(downloads).toHaveLength(2);
  for (const button of downloads) fireEvent.click(button);
  expect(downloadVCard).toHaveBeenCalledTimes(2);
  for (const button of screen.getAllByRole('button', {
    name: 'Download PNG',
  })) {
    expect(button.hasAttribute('disabled')).toBe(true);
  }
  expect(loadDraft(account)?.customization.qrLink).toBeUndefined();
  fireEvent.change(target, { target: { value: 'contact' } });
  fireEvent.change(target, { target: { value: 'link' } });
  expect(booking().value).toBe('http://private.test');
  fireEvent.change(booking(), { target: { value: 'https://example.org' } });
  expect(screen.getByText('Save').hasAttribute('disabled')).toBe(true);
  for (const button of downloads)
    expect(button.hasAttribute('disabled')).toBe(false);
  fireEvent.change(screen.getByLabelText(/First Name/), {
    target: { value: '' },
  });
  for (const button of downloads)
    expect(button.hasAttribute('disabled')).toBe(true);
});

it('persists only active, valid, normalized QR links in drafts and server writes', async () => {
  const post = vi.mocked(axiosInstance.post).mockResolvedValue({ data: {} });
  const put = vi.mocked(axiosInstance.put).mockResolvedValue({ data: {} });
  for (const [showQr, qrTarget, qrLink, expected] of [
    [true, 'link', ' https://EXAMPLE.org/book ', 'https://example.org/book'],
    [true, 'link', 'http://private.test'],
    [true, 'link', 'https://name:password@example.org'],
    [true, 'link', 'https:'],
    [true, 'contact', 'https://private.test'],
    [true, 'whatsapp', 'https://private.test'],
    [true, 'unsupported', 'https://private.test'],
    [false, 'link', 'https://private.test'],
  ] as const) {
    const state = createDefaultState();
    state.customization = JSON.parse(
      JSON.stringify({ ...state.customization, showQr, qrTarget, qrLink })
    );
    saveDraft(account, state);
    await createServerCard(state);
    await updateServerCard('saved', state);
    const writes = [post, put].map(
      (mock) =>
        (mock.mock.lastCall?.[1] as { card_state: CardState }).card_state
    );
    const draft = JSON.parse(localStorage.getItem(localStorage.key(0)!)!);
    for (const record of [...writes, draft]) {
      expect(record.customization.qrLink).toBe(expected);
      if (qrTarget === 'unsupported')
        expect(record.customization.qrTarget).toBeNull();
      if (!expected) expect(record.customization).not.toHaveProperty('qrLink');
    }
    expect(state.customization.qrLink).toBe(qrLink);
  }
});
