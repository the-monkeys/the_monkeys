import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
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
  'keeps the existing form and adjusts only organization wording=%s',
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
        name: organization ? 'Organization name' : 'Group name',
      })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Public/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Private/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Unlisted/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create draft' })).toBeTruthy();
  }
);
