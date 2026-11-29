import { IP_LOCATION_STORAGE_KEY } from '@/lib/ipLocationCache';
import axiosInstance from '@/services/api/axiosInstance';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import NewGroupPage from './page';

const { push, toast } = vi.hoisted(() => ({ push: vi.fn(), toast: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
}));
vi.mock('@the-monkeys/ui/hooks/use-toast', () => ({
  useToast: () => ({ toast }),
}));
let qc: QueryClient;
const adapter = axiosInstance.defaults.adapter;
let requests: { url: string; key: unknown }[];
let finishUpload: (() => void) | undefined;
let failUpload = false;
let failCreate = false;
const renderPage = (organization = true) =>
  render(
    <QueryClientProvider client={qc}>
      <NewGroupPage
        searchParams={organization ? { organization: 'true' } : {}}
      />
    </QueryClientProvider>
  );
beforeEach(() => {
  qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData(['auth'], { account_id: 'owner', username: 'owner' });
  requests = [];
  finishUpload = undefined;
  failUpload = false;
  failCreate = false;
  push.mockReset();
  toast.mockReset();
  sessionStorage.setItem(
    IP_LOCATION_STORAGE_KEY,
    JSON.stringify({
      city: '',
      country: '',
      countryName: '',
      latitude: 0,
      longitude: 0,
    })
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = () => 'blob:logo';
      static revokeObjectURL = () => {};
    }
  );
  axiosInstance.defaults.adapter = async (config) => {
    requests.push({
      url: config.url!,
      key: config.headers.get('Idempotency-Key'),
    });
    let data: unknown = {};
    if (config.url === '/organizations') {
      if (failCreate) throw new Error('Unavailable');
      data = { organization: { slug: 'new-college' } };
    } else if (config.url === '/groups') {
      data = { group: { slug: 'new-community' } };
    } else if (config.url === '/groups/new-college/images/logo') {
      await new Promise<void>((resolve) => {
        finishUpload = resolve;
      });
      if (failUpload) throw new Error('Upload failed');
      data = { url: '/groups/new-college/logo.png' };
    } else if (config.url !== '/groups/new-college')
      throw new Error('Unexpected ' + config.url);
    return { config, data, headers: {}, status: 200, statusText: 'OK' };
  };
});
afterEach(() => {
  cleanup();
  qc.clear();
  axiosInstance.defaults.adapter = adapter;
  sessionStorage.removeItem(IP_LOCATION_STORAGE_KEY);
  vi.unstubAllGlobals();
});
it.each([false, true])(
  'creates one organization draft and uses existing management even with upload failure=%s',
  async (fails) => {
    failUpload = fails;
    renderPage();
    fireEvent.change(document.querySelector('[name="name"]')!, {
      target: { value: 'College' },
    });
    fireEvent.change(document.querySelector('input[type="file"]')!, {
      target: {
        files: [new File(['logo'], 'logo.png', { type: 'image/png' })],
      },
    });
    const button = screen.getByRole('button', { name: 'Create draft' });
    const form = button.closest('form')!;
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    await waitFor(() => expect(finishUpload).toBeTypeOf('function'));
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(
      (
        screen.getByRole('checkbox', {
          name: 'Organization',
          exact: true,
        }) as HTMLInputElement
      ).disabled
    ).toBe(true);
    fireEvent.submit(form);
    expect(requests.filter((r) => r.url === '/organizations')).toHaveLength(1);
    expect(requests[0].key).toBeTruthy();
    await act(async () => finishUpload!());
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/groups/new-college/manage')
    );
    fireEvent.submit(form);
    expect(requests.filter((r) => r.url === '/organizations')).toHaveLength(1);
    if (fails)
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Organization created, but an image upload failed',
        })
      );
  }
);
it('keeps an uncertain creation retry on the same key and never creates a normal group', async () => {
  failCreate = true;
  renderPage();
  fireEvent.change(document.querySelector('[name="name"]')!, {
    target: { value: 'College' },
  });
  const button = screen.getByRole('button', { name: 'Create draft' });
  const form = button.closest('form')!;
  fireEvent.submit(form);
  await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
  expect(document.activeElement).toBe(screen.getByRole('alert'));
  expect((button as HTMLButtonElement).disabled).toBe(false);
  failCreate = false;
  fireEvent.submit(form);
  await waitFor(() => expect(push).toHaveBeenCalled());
  expect(requests).toHaveLength(2);
  expect(requests[0].key).toBe(requests[1].key);
  expect(requests.every((r) => r.url === '/organizations')).toBe(true);
});
it('requires known signed-in identity before showing the form', () => {
  qc.setQueryData(['auth'], null);
  renderPage();
  expect(document.querySelector('form')).toBeNull();
  expect(screen.getByRole('link', { name: 'Sign in' })).toBeTruthy();
  expect(requests).toHaveLength(0);
});

it('does not navigate or upload for a different account after an in-flight create', async () => {
  let finishCreate!: () => void;
  axiosInstance.defaults.adapter = async (config) => {
    await new Promise<void>((resolve) => {
      finishCreate = resolve;
    });
    return {
      config,
      data: { organization: { slug: 'old-account-draft' } },
      headers: {},
      status: 200,
      statusText: 'OK',
    };
  };
  renderPage();
  fireEvent.change(document.querySelector('[name="name"]')!, {
    target: { value: 'College' },
  });
  fireEvent.submit(
    screen.getByRole('button', { name: 'Create draft' }).closest('form')!
  );
  await waitFor(() => expect(finishCreate).toBeTypeOf('function'));
  act(() =>
    qc.setQueryData(['auth'], { account_id: 'other', username: 'other' })
  );
  await act(async () => finishCreate());
  expect(push).not.toHaveBeenCalled();
  expect(screen.queryByText('Open saved organization draft')).toBeNull();
});

it('uses one form and preserves entered details when Organization is checked and unchecked', async () => {
  renderPage(false);
  const choice = screen.getByRole('checkbox', {
    name: 'Organization',
    exact: true,
  }) as HTMLInputElement;
  expect(choice.checked).toBe(false);
  fireEvent.change(screen.getByRole('textbox', { name: 'Name', exact: true }), {
    target: { value: 'Cedarbridge Labs' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: 'About' }), {
    target: { value: 'Research notes and team discussions.' },
  });
  fireEvent.click(choice);
  expect(choice.checked).toBe(true);
  expect(
    (
      screen.getByRole('textbox', {
        name: 'Name',
        exact: true,
      }) as HTMLInputElement
    ).value
  ).toBe('Cedarbridge Labs');
  fireEvent.click(choice);
  expect(choice.checked).toBe(false);
  expect(
    (
      screen.getByRole('textbox', {
        name: 'Name',
        exact: true,
      }) as HTMLInputElement
    ).value
  ).toBe('Cedarbridge Labs');
  expect(
    (
      screen.getByRole('textbox', {
        name: 'About',
      }) as HTMLTextAreaElement
    ).value
  ).toBe('Research notes and team discussions.');
  fireEvent.submit(
    screen.getByRole('button', { name: 'Create draft' }).closest('form')!
  );
  await waitFor(() =>
    expect(push).toHaveBeenCalledWith('/groups/new-community/manage')
  );
  expect(requests.filter((r) => r.url === '/groups')).toHaveLength(1);
  expect(requests.some((r) => r.url === '/organizations')).toBe(false);
});

it('creates an organization from the ordinary group page when the checkbox is selected', async () => {
  renderPage(false);
  fireEvent.change(screen.getByRole('textbox', { name: 'Name', exact: true }), {
    target: { value: 'Cedarbridge Labs' },
  });
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'Organization', exact: true })
  );
  fireEvent.submit(
    screen.getByRole('button', { name: 'Create draft' }).closest('form')!
  );
  await waitFor(() =>
    expect(push).toHaveBeenCalledWith('/groups/new-college/manage')
  );
  expect(requests.filter((r) => r.url === '/organizations')).toHaveLength(1);
  expect(requests.some((r) => r.url === '/groups')).toBe(false);
});

it('retains the group retry key when a successful response is missing its saved draft link', async () => {
  let count = 0;
  axiosInstance.defaults.adapter = async (config) => {
    requests.push({
      url: config.url!,
      key: config.headers.get('Idempotency-Key'),
    });
    return {
      config,
      data:
        ++count === 1
          ? { group: {} }
          : { group: { slug: 'recovered-community' } },
      headers: {},
      status: 200,
      statusText: 'OK',
    };
  };
  renderPage(false);
  fireEvent.change(screen.getByRole('textbox', { name: 'Name', exact: true }), {
    target: { value: 'Cedarbridge Labs' },
  });
  const form = screen
    .getByRole('button', { name: 'Create draft' })
    .closest('form')!;
  fireEvent.submit(form);
  await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
  expect(document.activeElement).toBe(screen.getByRole('alert'));
  expect(push).not.toHaveBeenCalled();
  fireEvent.submit(form);
  await waitFor(() =>
    expect(push).toHaveBeenCalledWith('/groups/recovered-community/manage')
  );
  expect(requests).toHaveLength(2);
  expect(requests[0].key).toBeTruthy();
  expect(requests[1].key).toBe(requests[0].key);
});

it('preserves group-specific errors when Organization is unchecked', async () => {
  axiosInstance.defaults.adapter = async () => {
    throw {
      isAxiosError: true,
      message: 'Unavailable',
      response: { status: 503, data: { error: 'Group creation unavailable' } },
    };
  };
  renderPage(false);
  fireEvent.change(screen.getByRole('textbox', { name: 'Name', exact: true }), {
    target: { value: 'Cedarbridge Labs' },
  });
  fireEvent.submit(
    screen.getByRole('button', { name: 'Create draft' }).closest('form')!
  );
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toBe(
      'Group creation unavailable'
    )
  );
});
