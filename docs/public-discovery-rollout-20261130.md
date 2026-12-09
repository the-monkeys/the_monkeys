# Public discovery rollout and growth checks — 30 November 2026

## What this release changes

- Public event and group sitemaps traverse supported pages, preserve moderation exclusions, and fail rather than claim that an interrupted catalogue is complete.
- Public discussion discovery uses a new anonymous ID-only export. Normal discussion feeds remain at 20 rows. The export returns at most 1,000 approved IDs, checks existing anonymous moderation/media rules, and uses timestamp/ID cursor ordering. Cookies never grant it additional access.
- Older discussion pages have a real link as well as the existing incremental browsing behavior. Public event/group directories gain Previous/Next links that preserve their filters. Non-curated filter URLs stay out of the index; personal event tabs keep their own access and indexing rules.
- Read-only article extraction supports native search titles and nested lists/tables/Markdown. Existing catalogue titles and legacy URL helpers are intentionally preserved. Author-supplied SEO descriptions retain precedence.
- Event RSS and sitemap dates use actual record timestamps, not scheduled event dates. Event organizers are not invented as performers.

## Deployment order and configuration

1. Deploy the matching discussions service before the gateway, then deploy the blog service and frontend from their tested branches. The new RPC is additive: older clients continue using the existing RPCs. A new gateway paired with an older discussions service returns 503 on the new export instead of a false empty success.
2. The new public export is `GET /api/v1/discussions/public-catalog`, with an optional `before_id`. It returns `discussion_ids` and an optional `next_cursor`. Existing anonymous read limits stay at 120 requests/minute. Do not bypass moderation or raise that limit for this release.
3. No new migration, secret, payment key or embedding-model setting is required for this broader discovery extension. Keep the existing production API origins and `NEXT_PUBLIC_LIVE_URL=https://monkeys.com.co`. Model activation for the earlier semantic-topic feature is separate; follow `topic-semantics-operations.md` in the backend repository.
4. The frontend falls back to the older anonymous 20-row feed only when the new endpoint is absent (404). The site feed already includes public-group discussions. Other export errors remain failures, not fallback permission bypasses or partial successful sitemaps.
5. Keep protected proxy/API access and the existing normal deployment/backups. This release does not install advertising, change pricing or alter authored content/tags.

## Existing search records

Catalogue excerpts improve immediately on read. Stored search projections discussed below are Monkeys internal search fields, not Google's index; public HTML descriptions and sitemap improvements do not require rewriting them. Stored search projections for existing documents require an explicit refresh; ordinary subsequent writes use the improved extractor. Do not bulk-republish articles to trigger it.

The existing `scripts/reindex_blogs_v3` tool can dry-run a source-to-fresh-index plan. Its normal Apply path also normalizes derived root titles/tags, so **do not apply or swap aliases blindly under the no-content/tag-change requirement**. Preserve originals and resolve concurrent writes before any separately reviewed index cutover. No production reprojection is included or claimed here.

## Verify after deployment

- Check ordinary article, topic, group, event and discussion routes without signing in. Confirm canonical URLs, server-rendered links and content, and excluded private/restricted items.
- Check all five advertised sitemaps. A genuine empty collection is valid; a failed/incomplete collection must not become an empty 200 response.
- Check the public discussion export contains only approved IDs, has correct continuation, ignores member cookies and fails closed on policy/service errors.
- Check event/group Next and Previous, Everywhere scope, search/category/location filters, and personal event tabs. Check mobile/tablet layouts and keyboard use.
- Keep the original Search Console baseline. Compare finalized like-for-like dates separately from the recent rolling 24-hour report. Confirm later crawl timestamps independently; an accepted indexing request is not a completed crawl.

## Growth evidence and immediate priorities

The verified rolling Search Console snapshot was 322 impressions and 2 clicks. In the specific Nov26–27 versus recent Nov28–29 comparison, nearly all net lost page-row impressions came from two Grafana articles while their average positions stayed broadly similar. The recent comparison is incomplete, and its root cause remains unconfirmed; no whole-site technical-collapse conclusion is justified.

Google URL Inspection on 30 November confirms these five separate opportunities are indexed with matching canonicals: Studio X screenshot generator, India tourism, multi-tenant architecture, AI-detector bias, and the Go backend roadmap. The architecture and AI-detector pages have recorded crawls after the earlier merged release. These are recorded statuses, not new live-crawl tests.

Prioritize actual query/page pairs already observed: X screenshot generator (50 impressions/1 click, position 7.2 in the checked period), Go/backend roadmap variants, beginner multi-tenant architecture, AI-detector fairness and India tourism. These small samples are evidence for where to inspect intent and distribution; they do not support a 100,000-click forecast. Preserve user articles; propose changes to authors separately if content needs updating. Promote relevant existing pieces through the retained college/community directory within the established contact and recipient restrictions. Count direct/referral visitors separately from organic search clicks.

Production registered users (current/previous/increment), active/returning users, paying customers and revenue remain unverified. Local fixtures and passing tests do not change those totals. No new outreach was sent during this engineering extension.

## Explicit operating bounds

A discussion-export request stops with an error if moderation/services fail, its 30-second deadline expires or more than 10,000 candidates must be scanned. It never reports a partial scan as complete or emits a restricted continuation ID. The current sitemap capacity is 50,000 approved discussion IDs; beyond that, a separate sitemap-sharding change is required. Existing category creation, multiword topics and author publishing remain unchanged.

## Local editor setup verified in the fresh smoke test

Keep existing frontend signing configuration compatible with the backend JWT signer: the current `/api/v1/auth/ws-token` route verifies the login cookie using `NEXTAUTH_SECRET`. Do not rotate signing keys for this release or copy local keys into production. Configure the WebSocket bases to the actual gateway route families: the V2 editor uses `/api/v2/blog/draft/:id`, so its base ends at `/api/v2`, not `/api/v1/v2`. Local API/WSS origins were tested at 127.0.0.1:8081; retain the correct protected production origins in deployment. These are existing configuration requirements, not new credentials introduced by the discovery extension.

Public taxonomy reads now fetch the current category registry on each server render so newly published multiword topics are not hidden behind an hour-old response. PostgreSQL remains the taxonomy source; this change neither rewrites topics nor changes creation during publishing. The normal new-topic consumer still assigns General. Only populated topics appear in the public directory.
