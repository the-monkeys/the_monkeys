/** Controlled Next production-HTTP regression. Only local synthetic article data.
 * Usage: node scripts/verify-article-availability.mjs --dist .next-release --output ABS_JSON
 * Runs its own server/fixture ports; stops only the processes it creates.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const option = (name, fallback) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const dist = option('--dist', '.next');
const port = Number(option('--port', '3096'));
const fixturePort = Number(option('--fixture-port', '3095'));
const output = option('--output', '');
const cwd = process.cwd();
const cataloguePath = option('--catalogue', '');
const topicCataloguePath = option('--topic-catalogue', '');
const sitemapPath = option('--sitemap', '');
const catalogue = cataloguePath
  ? JSON.parse(await readFile(cataloguePath, 'utf8'))
  : null;
const topicCatalogue = topicCataloguePath
  ? JSON.parse(await readFile(topicCataloguePath, 'utf8'))
  : null;
const expectedUrls = sitemapPath
  ? Array.from(
      (await readFile(sitemapPath, 'utf8')).matchAll(/<loc>([^<]+)<\/loc>/g),
      (match) => match[1].replaceAll('&amp;', '&')
    ).filter((url) => url.includes('/blog/'))
  : [];
const publicRequests = [];
let catalogueMode = 'healthy';
const excludedID = catalogue?.blogs.find(
  (post) => !expectedUrls.some((url) => url.endsWith('-' + post.blog_id))
)?.blog_id;
const legacyRoots =
  catalogue && expectedUrls.length
    ? [
        'the-engineering-problems-docker-solves-bf3iqt',
        'understanding-multi-tenant-architecture-a-simple-guide-nsctmp',
        'profile-wins-bf3iqt',
        'controlled-hidden-' + excludedID,
        'missing-auditunknown',
      ]
    : [];

const ids = [
  'audithealthy',
  'audit503',
  'audit500',
  'auditnetwork',
  'auditmalformed',
  'auditinvalid',
  'auditwrong',
  'audit401',
  'audit403',
  'audit404',
  'auditprotected',
  'auditprivate',
];
const publicPost = (id) => ({
  blog_id: id,
  owner_account_id: '',
  is_draft: false,
  published_time: '2026-01-01T00:00:00Z',
  tags: [],
  blog: {
    time: 1,
    blocks: [
      {
        id: 'heading',
        type: 'header',
        data: { text: 'Controlled public article', level: 1 },
      },
      {
        id: 'paragraph',
        type: 'paragraph',
        data: {
          text: 'Controlled readable article body for HTTP verification.',
        },
      },
    ],
  },
});
const fixture = createServer((req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost');
  if (catalogue && requestUrl.pathname.endsWith('/blog/meta-feed')) {
    publicRequests.push({
      path: requestUrl.pathname,
      authorized: !!req.headers.authorization,
    });
    if (req.headers.authorization) {
      res.writeHead(500).end();
      return;
    }
    const offset = Number(requestUrl.searchParams.get('offset') || '0');
    const limit = Number(requestUrl.searchParams.get('limit') || '500');
    if (catalogueMode !== 'healthy') {
      const selected = catalogue.blogs.filter((post) =>
        expectedUrls.some((url) => url.endsWith('-' + post.blog_id))
      );
      let blogs =
        catalogueMode === 'duplicate'
          ? [selected[0], selected[0]]
          : [selected[offset === 0 ? 0 : 1]];
      let total = catalogueMode === 'duplicate' || offset === 0 ? 2 : 1;
      if (catalogueMode === 'invalid-total') {
        blogs = [selected[0]];
        total = '462';
      }
      if (catalogueMode === 'unidentified-row') {
        blogs = [selected[0], {}];
        total = 2;
      }
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ blogs, total_blogs: total }));
      return;
    }

    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        ...catalogue,
        blogs: catalogue.blogs.slice(offset, offset + limit),
      })
    );
    return;
  }
  if (topicCatalogue && requestUrl.pathname.endsWith('/user/category')) {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(topicCatalogue));
    return;
  }
  const rootName = decodeURIComponent(requestUrl.pathname.split('/').pop());
  if (
    requestUrl.pathname.includes('/user/public/') &&
    legacyRoots.includes(rootName)
  ) {
    if (rootName === 'profile-wins-bf3iqt') {
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          username: rootName,
          first_name: 'Controlled',
          last_name: 'Profile',
          bio: 'Existing public profile',
          topics: [],
        })
      );
    } else res.writeHead(404).end('{}');
    return;
  }
  const id = requestUrl.pathname.split('/').pop();
  if (!ids.includes(id)) {
    res.writeHead(404).end();
    return;
  }
  if (id === 'auditnetwork') {
    req.socket.destroy();
    return;
  }
  if (
    ['audit503', 'audit500', 'audit401', 'audit403', 'audit404'].includes(id)
  ) {
    res
      .writeHead(Number(id.slice(5)), { 'Content-Type': 'application/json' })
      .end('{}');
    return;
  }
  if (
    id === 'auditprivate' &&
    req.headers.authorization !== 'Bearer local-member-token'
  ) {
    res.writeHead(404).end('{}');
    return;
  }
  res.setHeader('Content-Type', 'application/json');
  if (id === 'auditmalformed') {
    res.end('{');
    return;
  }
  if (id === 'auditinvalid') {
    res.end(JSON.stringify({ blog_id: id, blog: { blocks: {} } }));
    return;
  }
  const post = publicPost(id);
  if (id === 'auditwrong') post.blog_id = 'different';
  if (id === 'auditprotected') {
    post.content_unavailable = true;
    post.is_nsfw = true;
    post.blog.blocks = [];
  }
  if (id === 'auditprivate') {
    post.audience = 'group_only';
    post.blog.blocks[0].data.text = 'Controlled members-only article';
  }
  res.end(JSON.stringify(post));
});
const temp = await mkdtemp(path.join(tmpdir(), 'monkeys-article-http-'));
let child;
let logs = '';
const results = [];
let exitCode = 0;
try {
  await new Promise((resolve, reject) => {
    fixture.once('error', reject);
    fixture.listen(fixturePort, '127.0.0.1', resolve);
  });
  const preload = path.join(temp, 'fixture-fetch.cjs');
  await writeFile(
    preload,
    `const original = global.fetch;
const ids = new Set(${JSON.stringify(ids)});
const legacyRoots = new Set(${JSON.stringify(legacyRoots)});
global.fetch = (input, options) => {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  let url;
  try { url = new URL(raw); } catch { return original(input, options); }
  if ((url.pathname.includes('/blog/') && ids.has(url.pathname.split('/').pop())) || (${!!catalogue} && url.pathname.endsWith('/blog/meta-feed')) || (${!!topicCatalogue} && url.pathname.endsWith('/user/category')) || (url.pathname.includes('/user/public/') && legacyRoots.has(decodeURIComponent(url.pathname.split('/').pop())))) {
    const local = new URL(url.pathname + url.search, 'http://127.0.0.1:${fixturePort}');
    return original(local, options);
  }
  return original(input, options);
};\n`
  );
  child = spawn(
    process.execPath,
    [
      '--require',
      preload,
      require.resolve('next/dist/bin/next'),
      'start',
      '-p',
      String(port),
      '-H',
      '127.0.0.1',
    ],
    {
      cwd,
      env: { ...process.env, NEXT_DIST_DIR: dist, NSFW_SEO_ENABLED: '0' },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  child.stdout.on('data', (chunk) => {
    logs += chunk;
  });
  child.stderr.on('data', (chunk) => {
    logs += chunk;
  });
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null)
      throw new Error('Preview exited before ready: ' + logs.slice(-2000));
    try {
      const response = await fetch(
        `http://127.0.0.1:${port}/blog/controlled-audithealthy`,
        { signal: AbortSignal.timeout(3000) }
      );
      await response.arrayBuffer();
      if (response.status === 200) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert(ready, 'Controlled preview did not become ready');
  const cases = [
    ...[
      'audit503',
      'audit500',
      'auditnetwork',
      'auditmalformed',
      'auditinvalid',
      'auditwrong',
    ].map((id) => ({ id, serviceError: true })),
    {
      id: 'audithealthy',
      status: 200,
      body: 'Controlled readable article body',
    },
    { id: 'audit404', status: 404 },
    { id: 'audit401', status: 200 },
    { id: 'audit403', status: 200 },
    { id: 'auditprotected', status: 200, noSchema: true },
    { id: 'auditprivate', status: 404, noSchema: true },
    {
      id: 'auditprivate',
      status: 200,
      cookie: 'mat=local-member-token',
      body: 'Controlled members-only article',
      noSchema: true,
    },
  ];
  for (const test of cases) {
    const response = await fetch(
      `http://127.0.0.1:${port}/blog/controlled-${test.id}`,
      {
        headers: test.cookie ? { Cookie: test.cookie } : {},
        signal: AbortSignal.timeout(20000),
      }
    );
    const html = await response.text();
    const errors = [];
    if (
      test.serviceError
        ? response.status < 500 || response.status >= 600
        : response.status !== test.status
    )
      errors.push('unexpected HTTP status');
    if (test.body && !html.includes(test.body))
      errors.push('expected readable body absent');
    if (test.noSchema && html.includes('"@type":"Article"'))
      errors.push('private Article JSON-LD exposed');
    results.push({
      id: test.id,
      authenticated: !!test.cookie,
      status: response.status,
      expected: test.serviceError ? '5xx' : test.status,
      errors,
      passed: errors.length === 0,
    });
  }
  if (catalogue && topicCatalogue && expectedUrls.length) {
    const expectedPaths = new Set(
      expectedUrls.map((url) => new URL(url).pathname)
    );
    const allPaths = [];
    const pageCount = Math.ceil(expectedPaths.size / 24);
    for (let page = 1; page <= pageCount; page++) {
      const route =
        page === 1 ? '/topics/explore' : `/topics/explore?postsPage=${page}`;
      const beforeRequests = publicRequests.length;
      const started = Date.now();
      const response = await fetch(`http://127.0.0.1:${port}${route}`, {
        signal: AbortSignal.timeout(20000),
      });
      const html = await response.text();
      const paths = Array.from(
        html.matchAll(/<a\b[^>]*href="([^"#]+)"/g),
        (match) => match[1].replaceAll('&amp;', '&')
      ).filter((href) => href.startsWith('/blog/'));
      if (output && (page === 1 || page === pageCount)) {
        await writeFile(
          output.replace(/\.json$/, `.directory-${page}.html`),
          html
        );
      }
      allPaths.push(...paths);
      const canonical = /<link[^>]*rel="canonical"[^>]*href="([^"]+)"/
        .exec(html)?.[1]
        .replaceAll('&amp;', '&');
      const errors = [];
      if (response.status !== 200) errors.push('directory did not return 200');
      if (canonical !== 'https://monkeys.com.co' + route)
        errors.push('pagination canonical mismatch');
      if (paths.some((href) => !expectedPaths.has(href)))
        errors.push('non-eligible or changed article URL');
      if (publicRequests.length - beforeRequests !== 1)
        errors.push('metadata/body did not share one catalogue read');
      results.push({
        route,
        status: response.status,
        canonical,
        articleLinks: paths.length,
        metadataRequests: publicRequests.length - beforeRequests,
        elapsedMs: Date.now() - started,
        htmlBytes: Buffer.byteLength(html),
        errors,
        passed: errors.length === 0,
      });
    }
    const seen = new Set(allPaths);
    const missing = Array.from(expectedPaths).filter((href) => !seen.has(href));
    results.push({
      check: 'complete independent production-sitemap coverage',
      expected: expectedPaths.size,
      linked: allPaths.length,
      unique: seen.size,
      missing,
      passed:
        !missing.length &&
        allPaths.length === expectedPaths.size &&
        seen.size === expectedPaths.size,
    });
    for (const route of [
      `/topics/explore?postsPage=${pageCount + 1}`,
      '/topics/explore?postsPage=0',
    ]) {
      const response = await fetch(`http://127.0.0.1:${port}${route}`);
      await response.arrayBuffer();
      results.push({
        route,
        status: response.status,
        expected: 404,
        passed: response.status === 404,
      });
    }
    for (const [topic, expectedCount] of [
      ['work-life-balance', 5],
      ['india-us-relations', 3],
      ['workplace-culture', 1],
      ['rust', 1],
      ['tech', 7],
      ['tech?view=category', 46],
      ['technology', 10],
      ['technology?view=category', 54],
      ['science', 5],
      ['science?view=category', 41],
    ]) {
      const route = `/topics/${topic}`;
      const response = await fetch(`http://127.0.0.1:${port}${route}`);
      const html = await response.text();
      const paths = new Set(
        Array.from(
          html.matchAll(/<a\b[^>]*href="(\/blog\/[^"]+)"/g),
          (match) => match[1]
        )
      );
      const canonical = /<link[^>]*rel="canonical"[^>]*href="([^"]+)"/
        .exec(html)?.[1]
        .replaceAll('&amp;', '&');
      const expectedCanonical = 'https://monkeys.com.co' + route;
      results.push({
        route,
        status: response.status,
        canonical,
        expectedCanonical,
        articleLinks: paths.size,
        expectedCount,
        passed:
          response.status === 200 &&
          paths.size === expectedCount &&
          canonical === expectedCanonical,
      });
    }
    for (const root of legacyRoots) {
      const response = await fetch(`http://127.0.0.1:${port}/${root}`, {
        redirect: 'manual',
        signal: AbortSignal.timeout(20000),
      });
      const html = await response.text();
      const isAlias = legacyRoots.indexOf(root) < 2;
      const expected = isAlias
        ? 308
        : root === 'profile-wins-bf3iqt'
          ? 200
          : 404;
      const articleID = root.split('-').pop();
      const expectedPath = isAlias
        ? new URL(expectedUrls.find((url) => url.endsWith('-' + articleID)))
            .pathname
        : null;
      const location = response.headers.get('location');
      const target = location
        ? new URL(location, `http://127.0.0.1:${port}`).pathname
        : null;
      const canonical = /<link[^>]*rel="canonical"[^>]*href="([^"]+)"/.exec(
        html
      )?.[1];
      results.push({
        route: '/' + root,
        status: response.status,
        expected,
        location,
        target,
        expectedPath,
        canonical,
        passed:
          response.status === expected &&
          (isAlias ? target === expectedPath : !location) &&
          (root === 'profile-wins-bf3iqt'
            ? canonical === 'https://monkeys.com.co/' + root
            : true),
      });
    }
    for (const mode of [
      'duplicate',
      'changing-total',
      'invalid-total',
      'unidentified-row',
    ]) {
      catalogueMode = mode;
      for (const route of [
        '/topics/explore',
        '/topics/tech?view=category',
        '/' + legacyRoots[0],
      ]) {
        const response = await fetch(`http://127.0.0.1:${port}${route}`, {
          redirect: 'manual',
          signal: AbortSignal.timeout(20000),
        });
        await response.arrayBuffer();
        results.push({
          check: 'incomplete catalogue HTTP',
          mode,
          route,
          status: response.status,
          expected: '5xx',
          passed: response.status >= 500 && response.status < 600,
        });
      }
    }
    catalogueMode = 'healthy';
    results.push({
      check: 'anonymous catalogue requests',
      total: publicRequests.length,
      authorized: publicRequests.filter((row) => row.authorized).length,
      passed: publicRequests.every((row) => !row.authorized),
    });
  }
  if (results.some((row) => !row.passed)) exitCode = 1;
} catch (error) {
  exitCode = 1;
  results.push({ harnessError: String(error) });
} finally {
  if (child && child.exitCode === null) {
    child.kill();
    await Promise.race([
      new Promise((resolve) => child.once('exit', resolve)),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  }
  fixture.closeAllConnections();
  await new Promise((resolve) => fixture.close(resolve));
  const report = {
    observed_utc: new Date().toISOString(),
    dist,
    mode: 'controlled local synthetic API; no production article requests or changes',
    cases: results,
    passed: exitCode === 0,
  };
  if (output) {
    await writeFile(output, JSON.stringify(report, null, 2) + '\n');
    await writeFile(output.replace(/\.json$/, '.server.log'), logs);
  }
  console.log(JSON.stringify(report, null, 2));
  const resolvedTemp = path.resolve(temp);
  assert(
    resolvedTemp.startsWith(path.resolve(tmpdir()) + path.sep) &&
      path.basename(resolvedTemp).startsWith('monkeys-article-http-'),
    'Refuse cleanup outside the created temporary fixture directory'
  );
  await rm(resolvedTemp, { recursive: true, force: true });
}
process.exitCode = exitCode;
