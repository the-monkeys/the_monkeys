import { publicSitemapResponse } from '@/lib/sitemapXml';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Promise<Response> {
  return publicSitemapResponse(request, 'topics');
}
