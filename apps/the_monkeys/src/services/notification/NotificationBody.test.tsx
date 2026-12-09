import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { NotificationBody } from './NotificationBody';

it('keeps notification destinations on the current application', () => {
  const html = renderToStaticMarkup(
    <NotificationBody
      notif={{
        notification_id: 'community-update',
        channel: 'in_app',
        priority: 'normal',
        status: 'read',
        created_at: '2026-12-05T00:00:00Z',
        content: {
          title: 'Community update',
          body: '{{actor_name}} shared {{blog_title}} for {{event_title}} in {{group_name}}',
          data: {
            actor_name: 'ananya-rao',
            blog_id: 'community-handovers',
            blog_title: 'Community project handovers',
            event_slug: 'community-meetup',
            event_title: 'Community meetup',
            group_slug: 'community-builders',
            group_name: 'Community builders',
          },
        },
      }}
    />
  );
  const doc = new DOMParser().parseFromString(html, 'text/html');
  expect(
    Array.from(doc.querySelectorAll('a'), (link) => link.getAttribute('href'))
  ).toEqual([
    '/ananya-rao',
    '/blog/community-handovers',
    '/events/community-meetup',
    '/groups/community-builders',
  ]);
});
