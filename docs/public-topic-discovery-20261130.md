# Public topic discovery repair

Problem: some existing topic URLs showed only one spelling of an article tag. Work-Life Balance exposed one of five eligible articles; India-US Relations exposed two of three. Public article tags absent from the separate category catalogue could also link to a 404.

The existing topic page and topic sitemap now use one public membership resolver. It includes equivalent case/space/hyphen variants and tags from eligible public articles. Original article text, tags, ownership, IDs and canonical URLs are untouched. Distinct symbolic tags such as C++ and C# are not merged. Unknown topics still return 404; registered empty topics retain their existing noindex page. Tag-only pages have no unsupported Follow action.

Topic metadata, body, article count and structured data share one request-scoped result. The source is the existing paginated public metadata feed. Incomplete, repeated or overlapping pages fail rather than becoming a false empty archive or false 404. Restricted/unavailable, group-only, draft, archived and scheduled entries remain excluded. There is no persistent cache of permission-sensitive article data and no new manually maintained topic route.

## Deployment

Frontend only. No database migration, new secret or environment setting. Existing API URL settings and the public metadata/category endpoints remain required. Deploy through the owner's usual PR and Netlify workflow. There is no backend or production content update in this branch.

After deployment, verify anonymous HTTP responses for /topics/work-life-balance, /topics/india-us-relations and /topics/workplace-culture; check expected original article links, one topic H1, canonical and robots directives. Check /topics/sitemap.xml includes only eligible nonempty topic destinations. Preserve unknown-topic 404s and private-content exclusions.

Then check Google's normal crawl timestamps and index verdicts for affected existing URLs. A local test, sitemap entry, deploy or live Google test is not evidence that Google's normal crawler has processed the release or that it has earned clicks.
