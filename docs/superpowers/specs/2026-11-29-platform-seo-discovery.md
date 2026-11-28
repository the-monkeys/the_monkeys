# Platform SEO discovery design

Improve discovery of existing and future public Monkeys posts across subjects without one-off topic routes or stored-content updates. Reuse the current article metadata and recommendation paths. Homepage and discussion metadata must accurately describe the existing platform features.

## Constraints
- Preserve authored wording, stored tags, IDs, canonical URLs, ownership and timestamps.
- Preserve private/draft/scheduled/NSFW filtering and age gates. No crawler policy change.
- No new routes, services, database fields or dependencies. The later measurement extension permits optional GA4 with explicit opt-in on the existing Cookie Policy page; no automatic popup or homepage redesign.
- Preserve current layouts and responsive behavior; recommendation count remains six.
- Preserve unrelated changes and the separate staged mobile checkout.
- Commit and push verified changes as GorillaGigabytes; do not create or merge a PR or deploy production.

## Behavior
Article descriptions use the first meaningful non-heading prose block, retaining explicit SEO overrides and established fallback. Existing title extraction remains unchanged because it defines legacy URLs. Related posts rank by distinct shared normalized tags; duplicates cannot inflate relevance; ties retain catalog order. All public safety exclusions happen before ranking and the six-result cap. Homepage search and social metadata cover articles/posts, discussions, groups, events and Studio using factual copy; schema navigation reflects existing visible links. Discussion metadata describes real thread participation.

## Verification and measurement
Exercise unrelated topics, legacy/malformed blocks, explicit description overrides, canonical stability, no input mutation, excluded private/draft/future/restricted posts, recommendation caps and stable ties. Run focused and full frontend tests, lint, optimized build and a local browser check of representative public pages and responsive widths. Independently review the final diff. Compare preservation snapshots before commit.

Search Console baseline: 65 Google Web Search clicks and 15,623 impressions, October 29 through November 27, 2026; recent data provisional. GA4 returned no rows and the expected tag was absent on the checked homepage; total monthly visitors are unknown. Do not equate search impressions with visits. No first-page or traffic guarantee: compare clicks, impressions, CTR and query/page positions by topic and content type after release using completed comparable windows. Local checks establish software behavior, not search outcomes.

## Authorized scope extension: reader performance and measurement
The user subsequently requested URL-performance fixes and all three measurement tools: repair existing GA4, add Bing Webmaster Tools and use PageSpeed Insights. Preserve readable article fallback until the existing reader is ready; support Strict Mode, stale callbacks and late initialization cleanup without changing the completed reader design. Tests reproduce the missing-fallback gap and Strict Mode failure before fixes. This addresses a code-level empty-reader interval, not every historical Clarity performance score.

GA4 must remain off without configuration and explicit visitor opt-in. Limit it to production hosts and coarse public page categories. Never send authored content, raw URL slugs/query/hash, user/profile/account IDs, emails, phone numbers, form contents or private routes. Keep Google advertising/Signals off. Consent can be withdrawn; existing Cookie Policy link exposes the control without a new banner. Existing Clarity is unchanged. Bing verification is optional configuration and remains pending until its tag is deployed. No new paid tools, advertising spend, domain/DNS changes or deployment.

Provider state: enhanced measurement was disabled in the existing Monkeys GA4 stream so automatic forms/search/outbound/history events cannot defeat controlled page-view metadata. No data had been received in the previous 48 hours. The existing tag is not yet live. Bing site was added but is not verified. PageSpeed mobile baseline on production: performance64, LCP9.5s, CLS0.013 in one simulated slow-4G run; no field dataset. Large image downloads remain a separate measured bottleneck and are not fixed by this reader change.
