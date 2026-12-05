# Broader public-content discovery release — 30 November 2026

## Approved direction
Extend the existing semantic-topics frontend and backend branches. Improve discovery across the existing catalogue, not just Grafana. No new trend routes, author-content edits, new dependencies or production changes. The user creates PRs and deploys.

## Evidence and scope
- Public metadata returns 465 local rows: 1 sensitive and 23 unavailable records are correctly excluded. Do not weaken exclusions.
- Event/group sitemap callers request 200 but the API caps such requests to 20; collectors stop early.
- Public discussion discovery reads only one page per scope and a 200-ID ceiling. Older discussions have no server-readable continuation.
- Event/group public directories expose only the first 12/30 entries.
- Native titles and structured list/table/Markdown prose are inconsistently extracted for search presentation.
- Event RSS incorrectly uses event start as publication date; event schema invents performers from organizers.

## Invariants
Keep legacy title-derived canonical URLs, stored slugs, RSS GUIDs, authored SEO descriptions, author text/tags, ownership, moderation, private group membership, existing filters and design. Do not change publication write paths. Model remains optional, English-only and asynchronous. Preserve unrelated staged mobile fixes and other products' containers.

## Growth and acceptance
Technical completion means complete bounded public traversal, usable continuation, accurate metadata and regression-tested privacy. It does not establish search demand or 100,000 clicks. Rolling Search Console snapshot is 322 impressions and 2 clicks; production registration baseline and increment are unknown. Record deployed/crawled/click outcomes separately after the user deploys. Use existing query evidence across Studio, writing, Go, architecture and travel; no invented traffic estimates.
