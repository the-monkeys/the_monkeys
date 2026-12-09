# Broader public-content discovery implementation plan

> Execute the approved scoped work on the existing branches; parent integrates disjoint workers.

**Goal:** Remove confirmed discovery gaps across articles, discussions, events and groups.
**Architecture:** Read-only extraction and complete anonymous pagination reuse existing services and components. Legacy identity and publishing remain untouched.
**Tech stack:** Go, Elasticsearch, Next.js, TypeScript, Vitest.
**Spec:** ../specs/2026-11-30-broader-public-discovery.md

## Tasks
- [x] Backend: regression tests for native search titles and bounded structured prose; implement nonmutating search/excerpt extraction; preserve catalogue identity and author description precedence. Files: searchdoc/*, blog database public_catalog*.
- [x] Sitemaps and feeds: reproduce capped pages; use supported page size, declared totals, bounded completeness/error checks and public exclusions. Correct RSS dates; omit unsupported performer. Files: seoCatalog, event/group sitemaps, event feed, seoSchema and tests.
- [x] Discussions: add the ID-only anonymous backend export in batches of 1,000, with shared moderation checks and additive RPC; test standalone/public-group scope, repeated cursor/outage/privacy cases; use the export with strict completeness and an older-backend 404 fallback. The normal site feed already includes public groups, so avoid redundant group scans. Add a real older-page URL while retaining incremental button behavior. Files: discussionPageData, discussions page/sitemap, DiscussionListClient and tests.
- [x] Article presentation: test Markdown-only and mixed documents, malformed input, source equality, author-description precedence and frozen canonical URLs; safely include readable prose in existing SEO extraction. Files: postSeoContent and tests.
- [x] Public directories: add existing-style next/previous anchors with server-readable continuation; preserve search/location/radius/date/type/topic filters and member tabs. Test page boundaries, filter reset, privacy and responsive behavior. Files: event/group directory pages/components and directoryPageData/tests.
- [ ] Integrate: independent review of changed boundaries; focused tests, types/lint, full frontend suite and isolated production build; affected Go packages. Inbuilt-browser checks with main local Compose data, desktop/mobile/tablet. Verify source data and protected mobile checkout unchanged.
- [ ] Delivery: update operations scorecard and configuration/rollout notes, commit and push exact changes using GorillaGigabytes; no PR, no deploy. Report tested/pushed versus unverified production/crawl/growth status.

## Review focus
Malformed/tied/repeated pagination must not silently publish partial sitemaps. Private/unavailable records remain excluded. Cursor requests never receive member cookies for sitemap collection. Markdown code and unsafe HTML never become misleading descriptions. Existing canonical URLs and publication flow remain unchanged.
