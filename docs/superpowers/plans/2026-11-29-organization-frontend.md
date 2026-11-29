# Organization frontend implementation plan
> For agentic workers: execute inline using superpowers:executing-plans and test-driven-development.

Goal: complete organization discovery, creation and existing member management navigation.
Architecture: additive Next pages, typed organization API, viewer-scoped TanStack queries under groups invalidation prefix; reuse GroupForm/GroupCard and canonical group management.
Tech stack: existing Next 14, React 18, TypeScript, TanStack Query, Vitest.
Spec: docs/superpowers/specs/2026-11-29-organization-frontend.md

## Global constraints
Original checkout only; four unrelated local edits and staged mobile checkout preserved.
No author-content, identity, default group behavior or dependency changes.
Fresh branch codex/organization-frontend-20261129 starts at origin/main 1eda437592bf0b0faf037b146250bbc0e4a61e55.
User raises PR/deploys; GorillaGigabytes author/committer.

## Tasks
- [x] 1. Test API envelopes/auth/idempotency, viewer isolation and group invalidation. Implement src/services/organizations/organizationsApi.ts and src/hooks/organizations/useOrganizationQueries.ts.
- [x] 2. Test directory search/pagination, errors, signed-out and account-change behavior. Implement src/app/organizations/page.tsx and OrganizationsPageClient.tsx, reuse gated GroupCard; link from GroupsPageClient.
- [x] 3. Test draft creation through upload failures, retries, pending/failed auth and duplicate submits. Implement src/app/organizations/new/page.tsx, optional GroupForm wording; ordinary form default assertions.
- [ ] 4. Run focused and full tests, lint/build/types, local browser responsive checks and independent whole-branch review. Record real backend integration limitations. Verify preserved fingerprints, commit and push exact paths. Update scorecard/handoff.

## Review focus
Late responses after logout/account switch; stale membership after group writes; old server 404/503 must not create groups; upload failure must never duplicate drafts; mobile overflow and restricted content thumbnails.

## Ledger
Plan identity: docs/superpowers/plans/2026-11-29-organization-frontend.md
Pre-flight: organization API GroupItem envelopes match existing GroupForm/GroupCard. Group-prefixed caches consume existing invalidateAfterGroupWrite. No duplicate detail URLs.
Ruling: reuse canonical /groups/:slug pages, rather than creating competing organization detail routes, to retain existing membership/moderation/metadata behavior. Management wording remains the existing group wording.
Protected unrelated diff: a452141e3f66710c2595c1f8462b02a8e50fe01f.
Protected staged mobile diff: 29f6832ec7b590c89102fc0f96300f490d616efc.

Tasks 1-3: 20 focused tests pass. Two additional regressions failed before correction: stale authentication rendering and malformed create responses. Late-account create continuation also failed before synchronous identity guard. Lint and production build/type-check pass. Independent reviewer Ampere found no actionable issues. Synthetic local browser flow and responsive 390/768/1440 checks complete. Full-suite result pending.

Final local verification: 2,600 tests in 290 files passed, exit 0. Optimized build/type-check and changed-production-file lint passed. No actionable independent review findings or deferred minors. Browser fixture limitation and release order are documented in docs/organization-frontend.md. Four unrelated frontend edits and staged mobile fingerprints verified unchanged. Ready for exact-path commit/push; final delivery status is recorded in the operations scorecard.
