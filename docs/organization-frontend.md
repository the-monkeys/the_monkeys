# Organization frontend release notes

Related planning issue: https://github.com/the-monkeys/monkeys_brain/issues/447

## What this release adds
- /organizations: search, public discovery, paging and a signed-in My organizations list.
- /organizations/new: create an organization draft through the organization API, with logo/cover upload and a link to recover a saved draft.
- Groups links to the new directory.
- Organizations use the existing /groups/:slug pages for details, edit, publish, membership and invites. Existing management wording still says group. There is one saved community, not a duplicate company record.

This is a foundation, not organization-owned article bylines, editorial approval, paid subscriptions, press releases, research journals, domains or external company login.

## Backward compatibility
Ordinary group API calls, forms, URLs, management controls, age/reveal gates and free features are retained. Existing personal accounts create organizations; ownership and author content are unchanged. Public discovery only consumes the new organization directory; personal organizations use /organizations/mine and viewer-scoped query keys. Existing group writes invalidate organization lists too.

Creation uses a separate organization idempotency scope and retains keys after uncertain failures. Missing organization responses reject before clearing the attempt. Late responses cannot continue uploads or navigation under a different account. Authentication failures hide new screens rather than showing previous account data. Older backends returning 404/501/503 show an unavailable message; no ordinary group is silently created.

## Deployment
1. Deploy backend feature e26d28150bae50f05abdb1aa9906c67ea7ef161f using its documented migration and service order: migration 000026; users service; all groups replicas; gateway.
2. Deploy this frontend branch using the existing API URL settings. No new secrets, DNS, domains, payment credentials or environment flags are introduced.
3. In production, verify signed-out public listing; signed-in creation; private draft visibility; publish; membership/invites; image upload; sign-out/account switch. These production checks are still pending.
4. The owner creates and merges PRs and handles production deployment.

Rollback: old frontend can still read organizations as existing groups. Keep the backend organization marker and privacy fixes; do not delete created records or use a vulnerable backend rollback.

## Verification recorded on 2026-11-29
- 20 focused organization/form tests pass.
- Changed production files pass Next lint with no warnings/errors.
- Optimized Next 14.2.26 build and its type check pass.
- Independent read-only whole-feature review: no actionable findings.
- Browser: built production frontend against a loopback-only synthetic HTTP service. Checked public versus personal/private listing, create private draft, redirect to existing management, publish and members. Checked search empty state.
- Responsive browser checks: actual inner widths 390 and 768 for the create form and 1440 for directory, plus narrow directory/management at 433. DOM scroll widths stayed within client width at checked sizes. The existing app shell/design is reused.
- The local HTTP service is a contract fixture, not the actual Go backend. Combined real-backend browser integration and production activation are not yet verified.
- Full regression suite: 2,600 tests passed in 290 files; exit 0 (Vitest 2.1.9, 683.40 seconds). Command: node node_modules/vitest/vitest.mjs run --maxWorkers=2 --minWorkers=1.

Protected unrelated tracked edits were preserved, including the original frontend tsconfig; only Next's known generated include was removed by restoring the exact pre-build bytes. Separate staged mobile fixes remain untouched.
