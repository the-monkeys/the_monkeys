import axiosInstance from '@/services/api/axiosInstance';
import axiosInstanceNoAuth from '@/services/api/axiosInstanceNoAuth';
import { afterEach, expect, it, vi } from 'vitest';

import {
  createOrganization,
  listMyOrganizations,
  listOrganizations,
} from './organizationsApi';

const body = { name: 'College', visibility: 'private' as const };
afterEach(() => vi.restoreAllMocks());
it('creates only through the organization API with an idempotency header', async () => {
  const post = vi
    .spyOn(axiosInstance, 'post')
    .mockResolvedValue({ data: { organization: { slug: 'college' } } });
  expect(await createOrganization(body, 'attempt-1')).toEqual({
    organization: { slug: 'college' },
  });
  expect(post).toHaveBeenCalledWith(
    '/organizations',
    body,
    expect.objectContaining({ headers: { 'Idempotency-Key': 'attempt-1' } })
  );
});
it('uses public discovery filters and an authenticated mine endpoint without a supplied user', async () => {
  const publicRead = vi
    .spyOn(axiosInstanceNoAuth, 'get')
    .mockResolvedValue({ data: { organizations: [], total: 0 } });
  const mine = vi
    .spyOn(axiosInstance, 'get')
    .mockResolvedValue({ data: { organizations: [], total: 0 } });
  await listOrganizations({ q: 'College', limit: 20, offset: 20 });
  expect(publicRead).toHaveBeenCalledWith(
    '/organizations',
    expect.objectContaining({ params: { q: 'College', limit: 20, offset: 20 } })
  );
  await listMyOrganizations({ limit: 20, offset: 0 });
  expect(mine).toHaveBeenCalledWith(
    '/organizations/mine',
    expect.objectContaining({ params: { limit: 20, offset: 0 } })
  );
});
it.each([404, 503])(
  'does not downgrade creation to ordinary groups when backend returns %s',
  async (status) => {
    const error = { response: { status } };
    const post = vi.spyOn(axiosInstance, 'post').mockRejectedValue(error);
    await expect(createOrganization(body, 'retry')).rejects.toBe(error);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe('/organizations');
  }
);

it('rejects a malformed successful create before the idempotency attempt can be cleared', async () => {
  vi.spyOn(axiosInstance, 'post').mockResolvedValue({
    data: { message: 'created' },
  });
  await expect(createOrganization(body, 'same-attempt')).rejects.toThrow();
});
