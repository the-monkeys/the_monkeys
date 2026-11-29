# Organization frontend
Owner approved proceeding after the backend foundation. Use the existing original frontend checkout; do not touch the separate mobile checkout.

## Scope
Add an Organizations directory with search, pagination, public discovery and a signed-in My organizations view. Add organization draft creation through the new organization API. Reuse the existing group detail, editing, publishing, membership and invitation screens. An organization has one saved community and existing /groups/:slug URLs remain canonical.

## Decisions
Reuse GroupForm with optional organization wording; ordinary group defaults stay unchanged. Add a link from Groups without editing global navigation or mobile changes. Use group-prefixed viewer-scoped query keys so existing group writes refresh organization lists too. Only /organizations/mine supplies the personal list. Loading or failed authentication must not expose old account data or enable creation.
No ordinary-group fallback on unavailable organization APIs. Handle unavailable service and retry clearly. Preserve creation idempotency, single-flight requests, and a recoverable existing draft if image upload fails. Group moderation and age gates remain in force.

## Exclusions
No new billing, prices, press releases, company login, domains, research workflow, verified business claims, changes to author content, ownership or free rights. No frontend replacement of server access checks. Existing staff management terminology may still say group because it is the same community.

## Release
Backend migration 000026, users, groups and gateway feature must precede frontend activation. Existing frontend/group APIs remain compatible. User creates PR and deploys. Commit/push only as GorillaGigabytes.
