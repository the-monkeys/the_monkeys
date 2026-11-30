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
