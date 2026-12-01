# Publishing and preservation verification — 1 December 2026

## Changes

The editor now captures pending debounced text, waits for the final ordered save
acknowledgement, and checks the backend's actual Publish capability before
publishing or scheduling. Controls use the native inert property while submission
is pending. Later autosaves and reconnect writes cannot overtake publication;
failed submissions resume the connection without losing the current document.
The existing gateway authorization remains enforced, including the 404 fallback
for older gateways without the additive readiness endpoint.

## Evidence

- The full frontend run covered 296 files / 2,898 tests: 2,896 passed and two
  failed. One local HTTP test was denied loopback access by the test sandbox;
  the new editor fixture lacked a faithful live block list. Both were resolved.
- The five-file rerun passed all 98 tests, including the failed files and the
  publication, draft access, offline, save failure and reconnect regressions.
- After correcting the editing lock's React/DOM typing, all 61 affected editor,
  publication drawer, topic picker and group publication scope tests passed.
- The final TypeScript check and production build passed with an isolated build
  config. The original app tsconfig was preserved. Lint passed with existing
  warnings after formatting the test fixture with the app's configuration.
- Against the rebuilt frontend and backend, a fresh eight-block article
  (luqc9h) with the new topic Community Project Handovers published from one
  browser click. The proxy recorded exactly one publish POST, status 200.
  The saved article retained its owner, all eight blocks and its final paragraph,
  and rendered on the article page. No native API publish or UI retry was used.
- The earlier second article lxd9so also published on its first click. The earlier
  initial article failure remains recorded: two 401 responses preceded its first
  saved-draft acknowledgement; later retries succeeded.
- All 729 original article snapshots and every original row in the seven
  PostgreSQL baseline tables remained unchanged. Separate mobile staged and
  unstaged diffs, branch head, stashes and original app tsconfig were preserved.

## Paired release

Backend PR: https://github.com/the-monkeys/monkeys_brain/pull/453

Deploy its matching discussions/groups/blog services and gateway before this
frontend. Production follows the existing GitHub Actions image build after merge,
then service-scoped Docker Compose pulls/restarts using the production .env.
The frontend Compose service is app. Production PostgreSQL runs directly on the
server, outside Docker; retain its existing connection and data directory. Keep
the existing Elasticsearch/MinIO deployments and data unchanged. Topics/categories
are still PostgreSQL records.

Model activation remains optional and separate; keep TOPIC_SEMANTICS_ENABLED=false
until the production pinned embedding endpoint and reviewed definitions are ready.
The paid-organization stashes and staged mobile work are excluded from these PRs.
External-provider and production journeys are not certified by these local checks.
The interrupted broader permission matrix remains an explicit verification bound.

No production registration or organic-click gain is claimed. Production user
current/previous totals and net increment remain unverified. This release does
not establish or guarantee 100,000 organic search clicks per month.
