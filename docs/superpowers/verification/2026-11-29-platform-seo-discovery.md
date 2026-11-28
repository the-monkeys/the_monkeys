# Platform SEO local verification

Verified source commit: 89c93a20a0f8d9ef580bc58622991560d956cdcc.
Branch: codex/platform-seo-discovery-20261129, based on main 2224b84f.

## Changes
- Select meaningful authored prose for article descriptions without changing stored documents, title/URL extraction or explicit SEO overrides.
- Rank existing public related-post candidates by distinct shared topics before the six-card cap, with stable ties and unchanged exclusion rules.
- Describe existing articles, discussions, groups, events and Studio accurately in homepage metadata; update existing discussion metadata and schema navigation. No new routes.
- Keep the readable article fallback until the existing reader is ready, including Strict Mode replay and late unmount cleanup. Final reader layout remains the existing one.
- Prepare optional, default-off GA4 with explicit visitor choice on the existing Cookie Policy page and optional environment-configured Bing verification. No new popup, footer redesign, dependency or backend API.

## Passed locally
- Full frontend suite: **2,567 tests across 284 files**.
- Optimized Next.js build: **passed**, retaining the original compiler configuration.
- Project lint: exit 0 with existing warnings in unrelated files; changed helper/components pass scoped lint without warnings.
- Independent review: initial Strict Mode finding fixed and regression-tested; no material remaining source-level findings.
- Regression tests reproduced the relevance-ordering failure, empty-reader initialization interval, Strict Mode delayed initialization, and inactive-configuration cookie cleanup before correction.
- Final optimized build inspected in the built-in browser, signed out through an anonymous read-only API proxy. Homepage and travel article fit at actual viewport widths **390, 768 and 1440** without page-level horizontal overflow. Reader initializes; original article URL and canonical path remain intact.
- Existing discussions, events and groups load with production canonical URLs and expected indexing metadata. Cookie Policy retains its normal appearance while GA is unavailable; no Google Analytics loader appears on local/public/settings checks. Settings remains noindex/nofollow and displays no owner email in the signed-out check.
- Configured Bing meta tag appears in the final local HTML.
- Separate mobile checkout HEAD, staged diff and unstaged diff match the preservation snapshot. Original tsconfig bytes and the preceding unrelated plan also match.

## Provider configuration, separate from website deployment
- Existing GA4 stream enhanced measurement was switched off. Google Signals and property-level user-provided data collection were already off and were not enabled.
- The separate tag capability for automatic user-provided email, phone, name/address detection was disabled and published as version 2. Its live status and disabled public SDK configuration were verified independently. No earlier data leak was established.
- Bing lists the site, but ownership is still **not verified**: production does not yet contain the new tag. No DNS changes or Search Console import permissions were added.
- PageSpeed was used as an external diagnostic, not installed as a tracker. One production mobile lab run scored 64 with LCP 9.5s and CLS 0.013; desktop scored 59 with LCP 3.4s and CLS 0.001. No CrUX field dataset was available. Large image delivery remains a measured bottleneck; the reader change does not establish a site-wide speed improvement.

## Not verified or not released
- No website code was deployed. No PR was created or merged. Backend contracts, stored user data and Docker deployment configuration are unchanged.
- Real Google SDK network payloads after consent on the canonical production host require a controlled post-deployment check before wider activation. SDK automatic session/device/engagement events are documented in [the deployment guide](../../analytics-deployment.md). GA remains off without both configuration and explicit visitor opt-in.
- The opt-in control is tested in component tests; its enabled canonical-host appearance/traffic is not a completed live-browser production test. Local hosts intentionally cannot enable tracking.
- New-account, signed-in minor/adult, and unrelated account-editing journeys were not manually repeated for this SEO change. Existing automated privacy, media, crawler, ownership and age-gate tests are included in the full passing suite.
- Ranking, CTR and traffic gains have not been measured. Search Console clicks, Clarity sessions, GA pageviews and actual unique people remain distinct measurements.
- No data, volumes or images were deleted. The task's local preview and read-only proxy remain running; unrelated services were not stopped.

## GitHub account exception
GitHub confirms the source commit author and committer are GorillaGigabytes. However, the initial remote branch-creation activity was recorded as daveaugustus: a command-scoped remote URL override retained the original SSH destination alongside HTTPS. This violated the requested account restriction and was disclosed. Subsequent publication uses one explicit HTTPS destination with GorillaGigabytes credentials, and its recorded actor must be checked. No Dave-authored or Dave-committed source commit was created.
