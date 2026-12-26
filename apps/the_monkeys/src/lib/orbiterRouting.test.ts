import { afterEach, expect, it, vi } from 'vitest';

import config from '../../next.config.mjs';

afterEach(() => vi.unstubAllEnvs());

it('avoids route compilation only for the local public Orbiter feed', async () => {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('NEXT_PUBLIC_API_URL_V2', 'http://127.0.0.1:18081/api/v2/');
  expect(await config.rewrites?.()).toEqual({
    beforeFiles: [
      {
        source: '/api/v2/orbiter/headlines',
        destination: 'http://127.0.0.1:18081/api/v2/orbiter/headlines',
      },
    ],
  });

  vi.stubEnv('NODE_ENV', 'production');
  expect(await config.rewrites?.()).toEqual([]);
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('NEXT_PUBLIC_API_URL_V2', 'https://example.org/api/v2');
  expect(await config.rewrites?.()).toEqual([]);
});
