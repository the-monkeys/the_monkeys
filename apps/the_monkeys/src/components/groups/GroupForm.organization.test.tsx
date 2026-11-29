import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { GroupForm } from './GroupForm';

vi.mock('@/hooks/groups/useGroupQueries', () => ({
  useUploadGroupImage: () => ({ isPending: false }),
}));
vi.mock('@/components/geo/PlacePin', () => ({ PlacePin: () => null }));
let qc: QueryClient;
beforeEach(() => {
  qc = new QueryClient();
});
afterEach(() => {
  cleanup();
  qc.clear();
});
it.each([false, true])(
  'uses the same concise creation form for organization=%s',
  (organization) => {
    render(
      <QueryClientProvider client={qc}>
        <GroupForm
          organization={organization}
          submitLabel='Create draft'
          onSubmit={vi.fn()}
        />
      </QueryClientProvider>
    );
    expect(
      screen.getByRole('textbox', {
        name: 'Name',
      })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Public/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Private/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Unlisted/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create draft' })).toBeTruthy();
  }
);

it.each([false, true])(
  'keeps optional values after closing details for organization=%s',
  async (organization) => {
    const submit = vi.fn();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <GroupForm
          organization={organization}
          submitLabel='Create draft'
          onSubmit={submit}
        />
      </QueryClientProvider>
    );
    const details = container.querySelector('details')!;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')?.textContent).toBe(
      'Optional details'
    );
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Name', exact: true }),
      { target: { value: 'Cedarbridge Research Circle' } }
    );
    fireEvent.change(
      screen.getByRole('textbox', { name: 'About', exact: true }),
      { target: { value: 'Research and student projects.' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /^Private/ }));
    details.open = true;
    fireEvent.change(
      screen.getByRole('textbox', { name: 'City', exact: true }),
      { target: { value: 'Bengaluru' } }
    );
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Topics', exact: true }),
      { target: { value: 'Research, Engineering' } }
    );
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Logo image', exact: true }),
      { target: { value: '/research-logo.png' } }
    );
    details.open = false;
    fireEvent.submit(container.querySelector('form')!);
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(submit.mock.calls[0][0]).toMatchObject({
      name: 'Cedarbridge Research Circle',
      description: 'Research and student projects.',
      visibility: 'private',
      city: 'Bengaluru',
      topics: ['research', 'engineering'],
      logo_image: '/research-logo.png',
    });
  }
);

it('preserves an existing private group and its saved optional fields on edit', async () => {
  const submit = vi.fn();
  const group = {
    slug: 'cedarbridge',
    name: 'Cedarbridge Research Circle',
    description: 'Research notes',
    visibility: 'private',
    city: 'Bengaluru',
    region: 'Karnataka',
    country: 'India',
    timezone: 'Asia/Kolkata',
    topics: ['research'],
    logo_image: '/logo.png',
    cover_image: '/cover.png',
    latitude: 12.97,
    longitude: 77.59,
  } as import('@/services/groups/groupsTypes').GroupItem;
  const { container } = render(
    <QueryClientProvider client={qc}>
      <GroupForm group={group} submitLabel='Save changes' onSubmit={submit} />
    </QueryClientProvider>
  );
  expect(screen.getByRole('textbox', { name: 'Group name' })).toBeTruthy();
  expect(
    screen
      .getByRole('button', { name: /^Private/ })
      .getAttribute('aria-pressed')
  ).toBe('true');
  fireEvent.submit(container.querySelector('form')!);
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  expect(submit.mock.calls[0][0]).toMatchObject({
    name: group.name,
    description: group.description,
    visibility: 'private',
    city: group.city,
    region: group.region,
    country: group.country,
    timezone: group.timezone,
    topics: group.topics,
    logo_image: group.logo_image,
    cover_image: group.cover_image,
    latitude: group.latitude,
    longitude: group.longitude,
  });
});
