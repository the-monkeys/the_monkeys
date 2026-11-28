# Optional GA4 and Bing deployment

## Scope and design

The existing Cookie Policy page owns the unobtrusive Google Analytics choice. There is no banner, popup or footer change. The root layout mounts one client controller. The browser stores only `granted` or `denied` under `monkeys.analytics-consent.v1` in localStorage. Missing, malformed or inaccessible consent means off; a storage failure locks analytics off until a fresh document. Same-tab notifications and cross-tab storage events update both the controller and controls. The visitor controls contain no configuration details and are hidden when unavailable.

The application emits only manual `page_view` calls. An allowlist maps public routes to fixed section URLs and titles: article details become `https://monkeys.com.co/blog` / `Articles`; event, group, discussion and topic details likewise use their section. Only Studio landing pages are included; editors, individual snapshots/cards, profile URLs, auth, settings, library, manage/admin routes, personalized feeds, search and unknown routes are excluded. Raw pathname equality is held only in controller memory to count distinct detail pages without duplicate rerenders, StrictMode mounts or query/hash changes. It is never sent to Google or stored in consent.

Global `page_location`, `page_path`, `page_title` and `page_referrer` are sanitized before the loader, and fixed values are also supplied to config and each event. External referrers contain only an origin; internal and recognized account/auth referrers are omitted. The loader has `referrerPolicy=no-referrer`. No application user ID, author text, form values, actual slug, account ID, query or hash is added. Signals and ad personalization are disabled; ad consent stays denied. Automatic link decoration/incoming linker acceptance are disabled. No conversions are included. Existing Microsoft Clarity behavior and cookies are unchanged; this control applies only to this GA4 integration.

## Provider change already completed by parent

On 2026-11-29, the parent operator reported changing the exact **Monkeys Blog** property **499335312**, web stream **11780674527**, measurement ID **G-FSD66F2P61**: enhanced measurement had been enabled for Page views, Scrolls, Outbound clicks and four additional items. The operator switched enhanced measurement **off**, confirmed the dialog and observed the switch at 0 with only standard Page views listed. Before the change, the provider showed no received data in 48 hours and no GA tag was found on the checked live homepage. This is a recorded parent-performed provider modification, not a change performed by this patch.

Keep enhanced measurement off, including browser-history page changes, forms, site search, outbound links, scrolling, videos and downloads. The client also uses `send_page_view:false`. Do not add another GA/GTM loader, custom automatic event rule, linked advertising destination or provider feature that collects unsanitized URLs/content. Review existing Google Signals, advertising/personalization, user-provided-data collection and any tag destinations before activation; this patch configures no new destination and makes no further provider changes.


## Additional provider privacy restriction

On 2026-11-29 the operator verified that Google Signals and property-level user-provided data collection were already off. Separately, the Google tag's user-provided-data capabilities and automatic email, phone, name/address detection had been enabled. Those options were unchecked and saved; the single setting change was published as tag version 2. Google's confirmation page displayed an error, so publication was checked independently against the public tag configuration: the user-provided-data module reports vtp_isEnabled:false and the prior automatic field selections are absent. This confirms the effective configuration restriction, not a claim that earlier data leaked or that SDK network behavior has been tested.

Keep this capability off as well as enhanced measurement. Leave NEXT_PUBLIC_GA_PROPERTY_REVIEWED=false for releases without the canonical-host consent/network checks below. No website code has been deployed by this provider-setting change.

## Activation and environment

All example values default off. With absent/invalid configuration there is no new GA loader or Bing tag; the existing Clarity integration continues independently. GA is allowed only for `NODE_ENV=production` and exact browser hostnames `monkeys.com.co` or `www.monkeys.com.co`. Preview, localhost and staging hosts remain off even with opt-in. Runtime deployment/configuration changes require a new production build/release and fresh document; public environment values can be inlined by Next.js and metadata is prerendered.

For the existing property, the optional deployment values are:

```dotenv
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-FSD66F2P61
NEXT_PUBLIC_GA_PROPERTY_REVIEWED=true
BING_SITE_VERIFICATION=1DBA5E18DF4743EACE5F47EFB5B1DE7C
```

These are public identifiers, not secrets. They belong in deployment configuration, not hardcoded application source. The GA ID must match `G-` plus ten uppercase alphanumeric characters. Bing must be exactly 32 hexadecimal characters and is read only by server metadata into `verification.other['msvalidate.01']`. Missing/unsafe values are omitted. The Bing token was supplied by the parent for the business account; verification remains pending until the deployed metadata is present and the owner confirms it in Bing. No Search Console import or OAuth scope expansion was performed.

The separate `NEXT_PUBLIC_GA_PROPERTY_REVIEWED` switch is deliberately false by default. The provider restrictions above are confirmed at configuration level. Keep this false for the initial metadata-only release. For a reviewed measurement release, enable it for controlled canonical-host consent/network verification after considering the SDK limits below; every visitor remains off until opting in. If that verification fails, withdraw consent and disable the switch in the next release. The visitor must still explicitly choose Enable analytics on `/cookies`; setting environment values alone does not grant consent.

## Limits and release verification

**The GA JavaScript SDK cannot promise exclusively page_view records.** Google may generate `first_visit`, `session_start` and `user_engagement` and collect basic device/network/session metadata after opt-in, even with enhanced measurement disabled. The app issues no other manual events and sanitizes global context for those automatic SDK events, but it cannot audit or constrain every future behavior of remotely served Google JavaScript. If strictly page_view-only collection or a stronger no-third-party-code guarantee is required, leave the review switch false. A different transport would require separate design/review; no new service or backend is introduced here. See Google's [automatic-event documentation](https://developers.google.com/analytics/devguides/collection/ga4/events) and [manual pageview guidance](https://developers.google.com/analytics/devguides/collection/ga4/views).

On private-route transitions the controller synchronously sets `ga-disable-MEASUREMENT_ID=true`, replaces global page context with a generic home label, and denies analytics storage. Revoking consent does the same immediately and expires visible `_ga`, `_ga_*`, `_gid` and `_gat*` cookies on host-only/canonical domain variants and current ancestor paths; Clarity cookies and essential site cookies are preserved. JavaScript cannot delete HttpOnly cookies, cookies scoped to unrelated paths/domains, data already received by Google or recall an in-flight request. A loaded third-party SDK remains in memory until reload, though this controller disables collection. If legacy GA cookies exist beyond these scopes, clear those specific GA cookies using browser site-data controls. A failed revoke write still turns collection off in the current document; other tabs cannot receive a failed storage write. Refreshing a document can restore an older persisted grant in that exceptional case, so browser storage controls are the fallback. No historic provider data is deleted, filtered or backfilled.

The parent owns the full suite, production build, real-browser/network checks and independent review. Before activating a release, verify in a clean canonical production browser that no GA script, GA request or new GA cookie appears before explicit opt-in; only one loader appears after it; payload context is coarse for two different article/event/group routes; query/hash and StrictMode do not duplicate views; and private navigation and same/cross-tab revocation stop collection. Verify cookies are removed and no late page_view is queued if consent is revoked while the loader is pending. Inspect automatic SDK requests too, not only the application queue. Preview hosts must stay off. Confirm the Bing meta tag separately after deployment.

Reported traffic is **consented, observed GA traffic**, not all real visitors, and does not recover previous unmeasured visits. This patch is neither a production activation nor evidence of increased traffic, and makes no blanket legal-compliance claim. The owner creates the PR and performs the production release; local verification and publishing the feature branch do not deploy website code.
