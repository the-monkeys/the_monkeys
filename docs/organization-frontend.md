# Organization frontend release notes

Related planning issue: https://github.com/the-monkeys/monkeys_brain/issues/447

## What this release adds
- /organizations: search, public discovery, paging and a signed-in My organizations list.
- /organizations/new: create an organization draft through the organization API, with logo/cover upload and a link to recover a saved draft.
- Organizations is reachable directly from the desktop sidebar and mobile navigation drawer. The signed-in Create menu includes Create Organization, which opens /organizations/new directly. Groups also links to the directory.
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

## Navigation correction reviewed on 2026-11-30

A newly registered user could not find Organizations from the feed or Create menu. Create Group opened the ordinary group form; reaching the organization directory through its Back link was an inappropriate detour.

The shared Create menu now links directly to organization creation, and the shared desktop sidebar/mobile drawer links directly to the organization directory. The icon-only mobile Create trigger has an accessible name. All four original creation destinations and the three-item group-scoped menu remain unchanged. This correction adds no backend, environment, content, ownership or permission changes; the backend deployment prerequisites above still apply. Organization form redesign is separate and awaits the owner's screen-by-screen review.

Verification:
- Regression before the correction: four missing-navigation assertions failed; the group-scoped compatibility assertion passed.
- Focused organization and navigation run: 25 tests passed.
- Full frontend run: 2,604 tests passed; the existing `supports arrow navigation plus Home and End without wrapping past the last item` test failed because it still expected Create Group to be the last item. Its expectation was corrected for Create Organization; the final 14-test menu/navigation rerun passed. This is not a claim that the original full run exited successfully.
- Optimized build and type check passed; changed source/test files pass lint and formatting checks.
- Visible browser with the actual local Go backend: feed > Create > Create Organization opens the organization form; desktop Organizations opens the directory; mobile/tablet drawer selection opens the directory and closes the drawer; mobile Create reaches the organization form. No forms were submitted and no organization/group was created during this correction.
- Checked actual browser widths 354, 698 and 1705; document scroll width matched client width at sampled pages. Temporary viewport settings were reset, and the feed's corrected Create menu was left open for owner review.
- Independent review identified outdated menu expectations, which were corrected and retested; no other actionable findings.
- Protected unrelated frontend diff and staged mobile diff fingerprints matched their original values after the build.

The owner creates/merges the pull request and deploys. No production deployment was performed.