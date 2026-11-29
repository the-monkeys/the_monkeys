import { expect, it, vi } from 'vitest';

import NewOrganizationPage from './page';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect }));

it('keeps existing organization links working through the single group creation page', () => {
  NewOrganizationPage();
  expect(redirect).toHaveBeenCalledWith('/groups/new?organization=true');
});
