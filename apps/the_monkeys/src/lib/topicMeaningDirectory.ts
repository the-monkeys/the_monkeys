import { publicTopicIndex, sameTopicSpelling } from '@/lib/publicTopics';
import { topicSenseCandidates } from '@/lib/topicSenses';
import type { MetaBlog } from '@/services/blog/blogTypes';
import { topicToSlug } from '@/utils/topicUtils';

export interface TopicMeaningLink {
  topic: string;
  label: string;
  category: string;
  href: string;
  postCount: number;
}

// Only already verified public assignments become links; no inference or tag edits.
export function buildTopicMeaningDirectory(
  labels: string[],
  posts: MetaBlog[]
): Record<string, TopicMeaningLink[]> {
  const index = publicTopicIndex(labels, posts);
  return Object.fromEntries(
    labels.flatMap((label) => {
      const slug = topicToSlug(label);
      const topic = index.get(slug);
      if (!topic || !sameTopicSpelling(topic.name, label)) return [];
      const meanings = topicSenseCandidates(topic.name, topic.posts).map(
        (sense) => ({
          topic: label,
          label: sense.label,
          category: sense.category,
          href: `/topics/${slug}?sense=${sense.slug}`,
          postCount: sense.posts.length,
        })
      );
      return meanings.length ? [[label, meanings]] : [];
    })
  );
}
