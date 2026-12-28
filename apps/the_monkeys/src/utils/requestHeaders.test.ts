import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('getAllRequestHeaders', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: undefined,
    });
  });

  it('does not generate browser identifiers for a server render', async () => {
    const { getAllRequestHeaders } = await import('./requestHeaders');
    vi.stubGlobal('window', undefined);
    try {
      expect(await getAllRequestHeaders()).toEqual({});
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('returns browser metadata without waiting for public IP discovery', async () => {
    const { getAllRequestHeaders } = await import('./requestHeaders');

    const headers = await Promise.race([
      getAllRequestHeaders(),
      new Promise<never>((_, reject) => {
        window.setTimeout(
          () => reject(new Error('request headers waited for public IP')),
          50
        );
      }),
    ]);

    expect(headers).not.toHaveProperty('X-Real-IP');
    expect(headers).toHaveProperty('X-User-Agent');
    expect(headers).toHaveProperty('X-Dark-Mode', '0');
  });
});
