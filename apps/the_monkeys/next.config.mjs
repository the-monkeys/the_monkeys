import createMDX from '@next/mdx';

/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx'],
  // Isolates production/CI builds from the dev server's cache when
  // NEXT_DIST_DIR is set (e.g. NEXT_DIST_DIR=.next-prod npx next build).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  output: process.env.DOCKER_BUILD ? 'standalone' : undefined,
  // Bundle the discussion renderer's assets without making it call our CDN.
  webpack(config, { nextRuntime }) {
    if (nextRuntime === 'edge') {
      config.module.rules.push({
        test: /\.(svg|ttf)$/,
        resourceQuery: /^\?inline$/,
        type: 'asset',
        parser: { dataUrlCondition: () => true },
      });
    }
    return config;
  },
  // Keep local headline polls off the catch-all route while Next compiles pages.
  async rewrites() {
    const api = process.env.NEXT_PUBLIC_API_URL_V2 || '';
    if (
      process.env.NODE_ENV !== 'development' ||
      !/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/api\/v2\/?$/.test(api)
    )
      return [];
    return {
      beforeFiles: [
        {
          source: '/api/v2/orbiter/headlines',
          destination: api.replace(/\/$/, '') + '/orbiter/headlines',
        },
      ],
    };
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    // Ratings can change after publication. Next 14 serves optimizer cache
    // before app policy; disable it so historical cached URLs return 404.
    unoptimized: true,
    domains: ['monkeys.support', 'dev.themonkeys.site'],
    qualities: [80, 100],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'monkeys.support',
      },
      {
        protocol: 'https',
        hostname: 'dev.monkeys.support',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '8081',
      },
    ],
  },
  experimental: {
    missingSuspenseWithCSRBailout: false,
  },
};

const withMDX = createMDX({});

export default withMDX(nextConfig);
