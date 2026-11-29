# Public discovery and article availability release — 2026-11-30

The existing topic explorer now provides a crawlable continuation through all eligible public articles, including posts without tags. Article source outages return server errors instead of successful empty or noindex article pages.

## Behavior

- Public browsing filters the existing taxonomy to labels with eligible public articles before counts, compact previews, expanded HTML and JSON-LD. The hydrated full taxonomy is filtered by the same public allowlist. Full author registry responses, author autocomplete and free-text topic creation remain unchanged; the Add Topic author form retains the full category catalogue.
- Category heading links and known-category navigation use the explicit existing route variant `/topics/{slug}?view=category`. This view unions only the category's declared member labels and direct label, once per article. Its canonical and structured-data URL include the query parameter, and it offers no follow action. Existing literal-topic URLs and registered follow labels retain their previous meanings. The topic sitemap includes populated category variants with the same resolver.
- This is a public discovery projection, not a taxonomy migration or semantic classifier. It does not rewrite PostgreSQL topic IDs/categories/follows or authored strings, infer a sense from an ambiguous word, call an embedding model, or add a vector database. Unknown labels retain the existing asynchronous backend ingestion behavior; publishing has no new classification dependency.

- Retain the topic alias normalization and tag-only topic routes introduced on this branch. Follow controls appear only for exact registered topic labels; symbol-distinct topics retain separate identities.
- Append public article links to `/topics/explore`, 24 per page, with numbered and adjacent HTML navigation. Each continuation has its own canonical URL (`?postsPage=N`), matching Open Graph and structured-data identity. Existing category expansion URLs remain compatible.
- Reuse the complete anonymous public metadata collector and the existing canonical article URL helper. Protected, unavailable, non-public, draft, archived and scheduled entries remain excluded. No article text, tags, ownership or stored canonical identifiers are modified.
- Share directory metadata and body loads within a request; do not persist a private viewer response in public caches. Article-link prefetch is disabled to avoid fetching a catalogue of bodies merely by opening the directory.
- Invalid and out-of-range pagination returns 404. Incomplete or overlapping catalogue traversal, duplicate IDs within a page, inconsistent totals and malformed successful taxonomy responses fail strict discovery reads rather than publishing a partial successful archive. The pure legacy normalizers and author registry APIs remain unchanged.
- Public and viewer article reads reject failed service responses, network errors, invalid JSON, malformed blocks and wrong article identities. The seven-second article read timeout follows the existing crawler read bound. Next production HTTP must return 5xx for these failures. Genuine missing articles remain 404; 401/403 retain the existing client authentication refresh path. Authorized private viewer access and protected placeholders retain their existing gates.

Historical root article aliases now receive a permanent redirect only after the profile lookup definitively returns missing and the current complete anonymous catalogue confirms the article ID is eligible. Existing profiles take priority, unavailable profiles never trigger a fallback, protected/unpublished articles remain excluded, and the destination reuses the stored canonical article URL. Catalogue outages propagate instead of making a permanent missing-article decision. No blanket root redirect or noindex removal is applied.

## Verification

Use installed dependencies, without reinstalling:

```sh
node node_modules/vitest/vitest.mjs run src __tests__ --exclude '**/.next*/**' --maxWorkers=2 --minWorkers=1
node node_modules/next/dist/bin/next build
node scripts/verify-article-availability.mjs --dist .next --output /absolute/local/article-http.json
```

The HTTP harness starts and stops only its own Next and synthetic API servers (default ports 3096 and 3095). It verifies production HTTP status, readable healthy/member content, missing/auth behavior and absence of private Article schema. Its article fixtures do not call a real payment provider or modify production data.

Optional read-only catalogue snapshots permit a complete independent URL check:

```sh
node scripts/verify-article-availability.mjs --dist .next --catalogue /absolute/local/public-metadata.json --topic-catalogue /absolute/local/topic-catalogue.json --sitemap /absolute/local/root-sitemap.xml --output /absolute/local/release-http.json
```

The harness then checks every directory page, canonical, exact sitemap article URL union, one metadata traversal per render, anonymous catalogue requests, topic alias/tag-only route samples and out-of-range 404s. Keep snapshots and reports outside the public repository. When using an isolated `NEXT_DIST_DIR` locally, preserve existing build directories and restore any temporary TypeScript configuration byte-for-byte after building.

## Release activation

After the owner merges and deploys, verify the actual production responses for the base directory, a continuation, an untagged public article, the corrected topic aliases and tag-only routes. Confirm sitemap identities and protected exclusions remain intact. Local tests and a pushed branch establish release readiness; production deployment, Google recrawling, indexing and search-click outcomes require their own evidence. This release does not change topic indexing policy or request bulk recrawls.
