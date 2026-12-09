# Broader public discovery verification - 1 December 2026

This extends the existing semantic-topic branches. It is a local engineering release, not proof of production deployment, indexing or traffic growth.

## Verified scope

- Complete bounded event/group sitemap traversal, approved discussion ID export and real public directory continuation.
- Native and older structured article formats project readable prose without editing author content, original tags, catalogue titles or canonical URLs.
- Valid record dates in event feeds; unsupported performer claims removed.
- Anonymous moderation checks are shared; member cookies cannot expand sitemap discovery. Older API 404 fallback preserves compatibility; failures are not empty successful catalogues.
- Final live-discovered regression: protobuf may omit an empty list while retaining total. These responses hydrate correctly; an out-of-range public page is rejected, while a fully masked page with a valid total can continue. Personal event tabs retain their separate behavior.

## Evidence

- Full frozen frontend run: 295 files, 2,877 tests passed. The earlier failed full run is retained, not replaced.
- After the final empty-response correction: all 50 affected directory SSR, hydration and boundary tests passed. This narrower run follows the full suite; the complete suite was not rerun after that last correction.
- Twelve affected Go packages passed. After the final Markdown excerpt correction, both affected packages (searchdoc and blog database) passed again. Search body code indexing is unchanged; hidden markup and fences do not become fallback excerpts.
- Type check passed; lint exited 0 with existing warnings. Final optimized build and HTTP/browser receipt are recorded in the delivery handoff after completion.
- Independent reviews covered anonymous export, pagination, Markdown boundaries and the final empty-response fix.
- Local original data comparison: 729 articles and 2,472 topic rows, zero changed author records or original topics. Local demo content is excluded from production metrics.
- Protected mobile staged diff hash: 29f6832ec7b590c89102fc0f96300f490d616efc. Original app tsconfig SHA256: 47e6e391e8375343b88ca0c6730e35f17691f034f710c72e40759d2e8ab72c0c.
- Real inbuilt-browser checks: model search to distinct AI/fashion choices and full article, category filters, event search/Everywhere, group search/detail and personal-event sign-in. Actual CSS widths 390/768/1440 had no horizontal page overflow. Large-page navigation is covered by fixtures because the local collections contain fewer than one full page.

## Remaining operational checks

Follow public-discovery-rollout-20261130.md and the backend topic-semantics-operations.md. The broader extension adds no secret/migration. Earlier semantic activation still needs its additive migration, reviewed definitions, protected pinned English model, dedicated vector alias and private worker settings. It stays opt-in. Deploy discussions before gateway, then blog/frontend. Verify production behavior and Google crawl timestamps after the owner deploys.

The earlier GSC snapshot was 322 impressions and 2 clicks. Current production registrations, previous registrations, increment, returning users and revenue remain unverified. No new outreach or production reindex occurred in this extension. No 100,000-click result or forecast is established.

## Final build and local runtime receipt

The final isolated optimized build passed. All five sitemap routes returned valid XML (root 457 URLs, topics 2,002, events 5, groups 5, discussions 8 in this local dataset). Out-of-range event/group page 2 returned 404 with noindex; personal event and filtered directory variants retained their indexing restrictions.

A later serial browser recheck encountered local infrastructure stalls: Elasticsearch logged 10-17 second GC pauses, host free RAM was about 714 MiB, and metadata requests could exceed 30 seconds. No release-code regression was established from that evidence. The original local records still compared unchanged. Only the existing local Monkeys Elasticsearch container was restarted with its same named volume, 1 GiB heap and configuration; no other products were changed. Final live button recheck remains pending that local recovery and is not claimed complete by this receipt. Production was not touched.

## Fresh Compose verification follow-up — 1 December 2026

The earlier blocked recheck above is historical. After the owner authorized stopping Freightly and Orbiter, their ten containers were stopped, retained and checked for unchanged storage mounts. Other products stayed running. Fresh discussions, gateway and blog app containers used the existing restored PostgreSQL, Elasticsearch and MinIO data services; those datastore container IDs and storage mounts stayed unchanged. No backup was imported over the existing dataset.

The final browser run exposed and corrected two frontend gaps:

- A successfully cached taxonomy could hide a newly published multiword topic for an hour. Registry reads now use no-store. The existing background topic creation flow remains unchanged.
- The route error button reset the boundary without requesting fresh server output. It now refreshes the current route and resets inside one transition. The existing URL, design and home link remain intact.

The stale-topic regression failed before the fix (1 failed / 14 passed) and passed after it. The combined final focused run passed 52 tests in five files, covering taxonomy, public topic filtering, meaning discovery, directory discovery and route retry. The isolated optimized build passed after these source changes, including type checking. The earlier full 2,877-test run and the later 50-test directory run remain separate historical evidence. After both final fixes, the complete frontend regression suite was rerun: 2881 tests across 295 files passed. A read-only review found no blocker in the taxonomy change; its tradeoff is one fresh public taxonomy request per render rather than retaining a one-hour response.

Real inbuilt-browser checks covered restored landing content, search, populated alphabet filters, empty search, AI/fashion meaning separation, full readers, existing multiword topics, event/group filters, event detail and sign-in gates, community mixed content/about/members, and discussion cursors/nested replies. Topics was visually checked at actual CSS widths 390, 768 and 1440 without horizontal page overflow. The viewport override was reset. Local event/group datasets are smaller than one full page; larger continuation boundaries remain fixture-tested.

An existing fictional local Mira account created and published “Notes from our reading circle” through the normal editor. Existing “Model notes” autocomplete worked. The new multiword “Cedarbridge reading circle” was automatically created in PostgreSQL under General and became visible in Explore after the stale-read fix. Its literal topic route opened the new article. Moving only this new test article back to draft through the UI removed its now-empty topic from public Explore and restored the public article count from 442 to 441. The test record remains a draft, not deleted. Local outbound email was disabled/blackholed. No original author record was edited.

With a temporary operator-only local API503 injection, the built page showed its existing error UI. Removing the injection and clicking Try again recovered the directory without a manual reload or URL change. The injection and fetch diagnostics were then removed from the running preview, and both AI/fashion meaning-to-full-reader flows passed again normally. No failure-injection code is included in the application branch.

After the final normal restart, all five sitemaps again returned valid XML: root 457 URLs, topics 2,002, events 5, groups 5 and discussions 8. Out-of-range public event/group page 2 returned 404/noindex. Personal Hosting remained noindex/nofollow; arbitrary filter pages remained noindex/follow. The 503/500 observations during local pressure are retained as failures in the evidence history, not marked as successful responses.

The post-recovery comparison found zero changes across all 729 original article records and 2,472 original topic rows. A separate final comparison also confirmed the legacy topics field and author lists unchanged across all 729 original articles. The new local demonstration record/topic are additive and excluded from production counts. The protected mobile staged diff hash and original tsconfig hash above were verified unchanged again. Monkeys datastore containers and mounts remain intact. The local semantic worker remains enabled with batch 5 / interval 3,600 seconds to reduce repeat work on this constrained machine; these local test limits are not a production tuning recommendation.

Scope limitation: Studio article preview/template controls passed, but PNG download completion was not established by a saved file/receipt, and live external X import was not exercised. Neither is claimed as a passed export/provider test. These unchanged provider/export paths are separate from this discovery release. Formal journal workflows, payments, paid organizations, deployment, production semantic activation, new production users and organic-click gains are not completed by this local smoke test.

Final lint of the four changed frontend source/test files passed with no warnings or errors.
