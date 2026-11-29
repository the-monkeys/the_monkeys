# Older article discovery fix

Goal: repair the confirmed JavaScript-only expansion boundary in the existing topic directory, without editing articles or changing the default design.

Evidence: the three sampled older articles return 200, self-canonical, index/follow and are linked by their existing topic pages. Their missing indexing is not proved to be a code defect. The directory exposes only six topic links per category and no crawlable continuation; Show All is a client-only button. Google cannot reliably discover the remaining topic links by clicking that button.

Approach: retain six topics in each collapsed category. Give the existing Show All control an ordinary same-route query link that server-renders the requested catalog category expanded. JavaScript keeps the existing inline toggle when the complete category is loaded; otherwise the link remains a working fallback. Bound expansion to one exact catalog key; retain the base canonical and existing privacy exclusions. Pass counts with the compact initial catalog so the fallback is present before the client request finishes. No new route, service, dependency or content record.

- [x] Add a failing server-rendered continuation test and expanded-state tests.
- [x] Add the minimal directory-state helper and pass bounded expansion/counts through the existing page/client/list.
- [x] Verify inline expand/collapse, loading failure, modified clicks, invalid/repeated query values, immutable catalog and unchanged collapsed markup.
- [x] Run discovery/privacy regressions, full frontend tests, lint and production build; inspect desktop/tablet/mobile and server response locally.
- [ ] Review the diff independently, verify mobile staging unchanged, then commit/push as GorillaGigabytes. User creates PR.

Not a claim: this does not establish the cause of the current 24-hour impression drop or guarantee indexing. Indexed crawl records predate PR #815; latest data is preliminary.
