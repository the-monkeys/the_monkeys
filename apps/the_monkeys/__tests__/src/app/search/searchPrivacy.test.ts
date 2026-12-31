// @vitest-environment node
import { GET } from '@/app/api/[[...path]]/route';
import { fetcher, fetcherV2 } from '@/services/fetcher';
import { afterEach, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/services/api/axiosInstanceNoAuth', () => ({ default: { get } }));
vi.mock('@/services/api/axiosInstanceNoAuthV2', () => ({ default: { get } }));
vi.mock('@/services/api/axiosInstance', () => ({ default: {} }));
vi.mock('@/services/api/axiosInstanceV2', () => ({ default: {} }));
vi.mock('next/headers', () => ({ cookies: () => new Map() }));
vi.mock('@/constants/api', () => ({
  API_URL: 'http://api.example.test/api/v1',
  API_URL_V2: 'http://api.example.test/api/v2',
}));

const url = 'user/search?search_term=private%40example.test';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each(['ERR_CANCELED', 'ERR_NETWORK'])(
  'keeps search URLs and request details out of the browser console on %s',
  async (code) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = { code, config: { url } };
    get.mockRejectedValue(error);
    await expect(fetcherV2(url)).rejects.toBe(error);
    await expect(fetcher(url)).rejects.toBe(error);
    expect(log).not.toHaveBeenCalled();
  }
);

it.each([true, false])(
  'keeps search details out of proxy errors (aborted=%s)',
  async (aborted) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const controller = new AbortController();
    const req = new Request('http://web.example.test/api/v2/' + url, {
      signal: controller.signal,
    });
    if (aborted) controller.abort();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error(url)));
    const res = await GET(req);
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('private');
    if (aborted) expect(log).not.toHaveBeenCalled();
    else expect(log.mock.calls).toEqual([['API proxy request failed']]);
  }
);
