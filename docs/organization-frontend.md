# Organization frontend release notes

Planning issue: https://github.com/the-monkeys/monkeys_brain/issues/447

## Creation workflow

- The Create menu keeps its existing four options: Discussion, Post, Event and Group.
- Create Group opens `/groups/new`. Its Organization checkbox is off by default. Check it to create an organization; leave it off to create an ordinary group.
- Both choices use the same page, `GroupForm`, image upload and creation controller. Changing the checkbox preserves entered details.
- Organization directory links open `/groups/new?organization=true`, which is the same page with Organization selected.
- Existing `/organizations/new` links redirect there. There is no second organization creation form.
- `/organizations` provides public discovery, search and paging, plus signed-in My organizations. It is accessible from desktop and mobile navigation.
- Detail, edit, publishing, membership and invites reuse `/groups/:slug`. Existing management wording still says group.

This foundation does not include press releases, journal review, billing, domains or company login. The checkbox selects the type of a new draft; it does not convert existing saved groups or change their owners.

## Backward compatibility and privacy

Ordinary group APIs, URLs, permissions, age/reveal checks and free features remain available. Organization creation still uses the organization endpoint and its separate idempotency scope; it never silently falls back to creating an ordinary group. Retries with unchanged details retain their request key. Missing organization responses are rejected before the attempt is cleared.

The form requires a known signed-in account. Account changes remount the form, and late responses cannot upload, show a saved draft or navigate for a different account. Submission and the Organization checkbox stay locked during creation, image upload and navigation. Image upload failure does not discard a created draft. Existing group writes invalidate organization lists as well.

## Deployment

1. Deploy backend feature `e26d28150bae50f05abdb1aa9906c67ea7ef161f`: migration 000026, users service, all groups-service replicas, then gateway.
2. Deploy this frontend with its existing API URL settings. No new production secrets, DNS, payment settings or flags are needed.
3. Verify both checkbox states, the old creation-link redirect, public/personal listings, private drafts, publishing, membership/invites, image upload and sign-out/account switching in production.
4. The owner creates and merges PRs and handles production deployment.

Rollback keeps the organization marker, created data and backend privacy fixes. An older frontend can still read organizations as groups; do not delete records or roll back to vulnerable permission behavior.

## Local verification — November 30, 2026

- Missing-checkbox and malformed-response retry regressions failed before their respective corrections. Final focused coverage: 49 tests passed in 12 files, including both creation types, field preservation, duplicate-submission/retry protection, image failure, account switching, legacy redirect and existing headers/menus.
- Final optimized build, type check and changed-file lint passed.
- The full run completed with 2,607 passes and one failure: `creationMutations.test.tsx — does not display the previous account private verification request after switching accounts`. It timed out waiting for the new account's empty status; the immediate assertion that the old private request was absent passed. All 11 tests in that unchanged file passed in isolation. The original full-run failure is retained in the operations log, not reported as a green full suite. Two additional final regressions are covered by the 49-test focused run.
- Visible browser: four Create options; Create Group reaches the single form; checking/unchecking Organization preserves name/description; old organization creation URL redirects to this form with the box selected. Mobile/tablet/desktop checks used actual widths 354, 698 and 1705 with no document overflow. No creation form was submitted during browser review.
- Independent review found the malformed group response could clear its retry key early. A response validator and failing-then-passing regression fixed that finding. No other review findings.
- Protected unrelated frontend diff and staged mobile diff fingerprints remained unchanged. Temporary viewport settings were reset and the blank shared form was left open for owner UI review.

No PR or production deployment was made. Local demo accounts are excluded from production-user metrics; customer/revenue growth is not established by this local release.