# Platform SEO Discovery Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Improve automatic descriptions, relevant related-content discovery and existing feature-page metadata across Monkeys without editing authors' records.
**Architecture:** Reuse pure metadata and public recommendation helpers. No backend contract, authored-record persistence, route or layout redesign. Later measurement extension is optional and consent-based.
**Tech Stack:** Next.js 14, TypeScript, Vitest.
**Spec:** docs/superpowers/specs/2026-11-29-platform-seo-discovery.md

## Global Constraints
Preserve authored content, canonical URLs, identity/ownership, timestamps, public safety/age rules, design and staged mobile work. No new routes, dependencies or production content writes; optional analytics and provider settings are covered by the authorized extension. Commit/push as GorillaGigabytes only; no PR.

## Review Focus
- Legacy title/URL semantics and explicit SEO description overrides.
- Private, draft, scheduled, future and restricted candidates remain excluded before ranking.
- Repeated/case-varied tags cannot inflate relevance; ties remain stable; input is not mutated.
- Description selection works across subjects, malformed blocks and heading-only posts.
- Search/social/schema copy describes visible product capabilities without changing UI or asserting rankings.

### Task 1: Automatic descriptions
Files: apps/the_monkeys/src/lib/postSeoContent.ts; apps/the_monkeys/__tests__/src/lib/postSeoContentDiscovery.test.ts.
- [x] Prior RED reproduced section-heading selection and malformed-block failures.
- [x] Retain the minimal prose-selection change already carried from the preceding SEO branch.
- [x] Expand regression fixtures beyond monitoring to travel, business and culture; verify preservation and existing metadata/slug tests.

### Task 2: Relevant public recommendations
Files: apps/the_monkeys/src/lib/publicRelatedPosts.ts; apps/the_monkeys/__tests__/src/lib/publicRelatedPosts.test.ts.
- [x] Add real helper tests for relevance ranking before the cap, stable ties, duplicate tags, input preservation and safety exclusions.
- [x] Run the focused test and confirm the expected missing-ranking failure.
- [x] Rank filtered normalized candidates by distinct shared tags with stable ties; retain six-result cap.
- [x] Run helper and anonymous API recommendation tests.

### Task 3: Existing platform metadata
Files: apps/the_monkeys/src/lib/landingPageSeo.ts; apps/the_monkeys/src/lib/landingPageSeo.test.ts; apps/the_monkeys/src/app/discussions/page.tsx.
- [x] Update accurate platform copy and add existing Discussions/Studio schema navigation; preserve canonical, robots, organization and social links.
- [x] Run metadata tests and existing discussion SEO privacy tests.

### Task 4: Final verification and publication to branch
- [x] Run relevant regression suites, full frontend suite, lint and isolated optimized build; retain logs outside tracked source.
- [x] Check local rendered metadata, related links, representative subjects and responsive layout; do not write production data.
- [x] Request one final independent code review and resolve material findings.
- [x] Compare preservation baseline including staged mobile checkout and original tsconfig bytes.
- [x] Commit relevant files and push the feature branch as GorillaGigabytes. No PR or deployment.
- [x] Report observed results, changes, limits and rollout measurement; do not claim ranking gains from local tests.

### Scope extension: reader initialization and optional measurement
- [x] Reproduce missing readable fallback and Strict Mode/delayed destroy regression.
- [x] Preserve existing fallback through initialization, stale-callback handling, and late-unmount cleanup; focused tests pass.
- [x] Independent review identifies and clears the lifecycle finding.
- [x] Read existing Clarity data, preserve all-host view, separately record sessions with a production visit; no data deleted.
- [x] Run PageSpeed mobile baseline; retain actual result and image-delivery limitation.
- [x] Add Bing site without broadening Google Search Console permissions; retain verification tag for optional configuration.
- [x] Disable GA4 enhanced measurement in the existing stream before controlled collection is enabled.
- [x] Complete optional GA4 client, Cookie Policy opt-in, environment-configured Bing verification and focused tests.
- [x] Review measurement privacy/deduplication/revocation and default-off compatibility.
- [x] Run final full suite, lint, build and browser checks of the exact combined source, then commit/push relevant files only.

Local completion is supported by source commit 89c93a20, the verification record below, and remote commit/actor checks. Production deployment, Bing ownership confirmation and canonical-host GA SDK traffic verification remain owner release steps.
