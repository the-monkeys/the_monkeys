# Older article discovery verification â€” 2026-11-29

Base: main 1411943c195285efb7c3855ca71a24150d5b71cf.
Branch: codex/older-article-discovery-20261129.
Verified source commit: 21abedc179e9b517efd832c67395fcaeb640c3b6.
Remote source SHA and GorillaGigabytes author/committer association confirmed through the GitHub API. No PR created.

## Investigation and boundary

Google's stored inspections reported the older Kubernetes article as discovered/currently not indexed and two other valid public articles as unknown. All three returned anonymous HTTP 200 with self-canonical and index/follow metadata, appeared in the current successful sitemap, and had working article links from Kubernetes, Immigration and Cybersecurity topic pages. They were not proved orphaned. The historical November 23 coverage totals are URL counts across multiple route types, not current article counts.

A separate reproducible discovery gap exists in /topics/explore: only the first six topics in a category are rendered as links; Show All previously required JavaScript and had no navigable continuation. The correction gives that same control a same-route query href and a server-expanded category view. The existing inline toggle, default six-topic display, styles, category filtering, author content and backend remain intact. Only one exact catalog category may expand. Invalid, inherited-property and repeated parameter values stay collapsed. The normal directory canonical is retained for expansion variants.

This does not establish that this gap caused the current rolling 24-hour impression drop or the three sampled indexing states. No search-rank or registration gain is claimed.

## Local checks

- Initial existing topic suite: 10 passed across 3 files.
- Original regression reproduced missing href and missing seventh-topic server markup before implementation.
- Review identified stale shorter client catalogs losing the server continuation. Two regressions failed, then passed after preserving the maximum known server/client count.
- Final focused suite: 23 passed across 4 files.
- Full frontend suite: 2,580 passed across 285 files. The directory test includes all 13 final cases.
- Scoped lint: no warnings or errors.
- Final optimized Next.js 14.2.26 build: passed. The first build caught an optional page-function argument incompatible with Next's PageProps; corrected before the final build.
- Temporary generated tsconfig changes restored; dependency manifests, lockfile and compiler configuration are excluded from the commit.
- Independent reviewer: no remaining material findings after the stale-client correction.
- Browser on final optimized build: inline expand/collapse, direct expanded URL, category-letter filtering; screenshots inspected at actual CSS viewport widths 390, 768, 1440 with no horizontal overflow. Existing browser zoom was retained and viewport override reset.
- Raw local HTTP without JavaScript: collapsed directory contains continuation links; Business expansion includes NetworkingTools beyond the first six; General expansion increases unique topic links from 534 to 1,621 in this public catalog snapshot. Unknown and repeated expansion parameters retain 534 links. These are links, not visitors, registrations or indexed pages.
- All tested directory variants retain the same configured base canonical. This local checkout uses http://127.0.0.1:3000 as its configured canonical origin; the patch changes no deployment origin.
- Existing article/topic privacy and NSFW exclusions are covered in the full suite. No live authenticated account-editing, follow/unfollow writes or new-user/minor/adult account journeys were manually repeated.
- Browser JavaScript-disabled mode was not toggled; raw HTTP proves the server response without executing JavaScript.
- Original mobile staged diff SHA-1 remained 29f6832ec7b590c89102fc0f96300f490d616efc.
- Existing services 3101, 8189 and 8765 remained running; final build preview added on 127.0.0.1:3102. No containers/data/volumes were deleted.

## Release

Frontend only. No new configuration, dependency, backend deployment, migration, data rewrite or hardcoded topical route. User creates and merges the PR. After normal deployment, verify the server continuation on production, preserve the base canonical and check subsequent Google indexed crawl records. Local live tests do not prove incorporation in Google's search index.

Production registrations, active/returning people and revenue remain unverified. The work-session scorecard records this as one confirmed discovery defect fixed locally, not a deployed feature, traffic increase or paying client.
