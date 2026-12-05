import type { TopicSense } from '@/services/blog/blogTypes';

export const MAX_TOPIC_SENSES = 32;
// Permissive wire bound covers the registry's Unicode rune/UTF-8 budgets.
const MAX_TOPIC_SENSE_TEXT_UNITS = 640;

export function isTopicSenseSlug(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 96 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
  );
}

function boundedText(value: unknown, limit: number): value is string {
  return (
    typeof value === 'string' &&
    !!value.trim() &&
    value.length <= limit &&
    !/[\u0000-\u001f\u007f]/.test(value)
  );
}

// Optional provider metadata must never make the legacy public catalogue fail.
export function normalizeTopicSenses(value: unknown): TopicSense[] | undefined {
  if (!Array.isArray(value) || !value.length || value.length > MAX_TOPIC_SENSES)
    return undefined;
  const ids = new Map<string, string>();
  const slugs = new Map<string, string>();
  const result: TopicSense[] = [];
  for (const row of value) {
    if (
      !row ||
      typeof row !== 'object' ||
      !boundedText(row.id, 128) ||
      !isTopicSenseSlug(row.slug) ||
      !boundedText(row.label, MAX_TOPIC_SENSE_TEXT_UNITS) ||
      !boundedText(row.category, MAX_TOPIC_SENSE_TEXT_UNITS) ||
      !boundedText(row.topic_label, MAX_TOPIC_SENSE_TEXT_UNITS) ||
      !Number.isSafeInteger(row.topic_id) ||
      row.topic_id <= 0
    )
      return undefined;
    const sense: TopicSense = {
      id: row.id,
      slug: row.slug,
      label: row.label,
      category: row.category,
      topic_id: row.topic_id,
      topic_label: row.topic_label,
    };
    const signature = JSON.stringify(sense);
    const idKey = JSON.stringify([sense.topic_id, sense.id]);
    const slugKey = JSON.stringify([sense.topic_id, sense.slug]);
    if (
      (ids.has(idKey) && ids.get(idKey) !== signature) ||
      (slugs.has(slugKey) && slugs.get(slugKey) !== signature)
    )
      return undefined;
    if (!ids.has(idKey)) result.push(sense);
    ids.set(idKey, signature);
    slugs.set(slugKey, signature);
  }
  return result;
}
