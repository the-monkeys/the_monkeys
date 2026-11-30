import { OG_IMAGE, normalizeSeoText } from '@/lib/seo';
import type { Block } from '@/services/blog/blogTypes';
import { Lexer } from 'marked';

function textFromBlock(block?: Block): string {
  if (!block?.data) return '';
  if (typeof block.data.text === 'string') return block.data.text;
  if (Array.isArray(block.data.items)) return block.data.items.join(', ');
  if (typeof block.data.caption === 'string') return block.data.caption;
  return '';
}

// Published title extraction above is intentionally unchanged: it also defines legacy URLs.
function listText(value: unknown, depth = 0): string {
  if (depth > 8) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value))
    return value
      .map((item) => listText(item, depth + 1))
      .filter(Boolean)
      .join(' ');
  if (!value || typeof value !== 'object') return '';
  const item = value as { content?: unknown; items?: unknown };
  return [
    typeof item.content === 'string' ? item.content : '',
    listText(item.items, depth + 1),
  ]
    .filter(Boolean)
    .join(' ');
}

/** Read prose only; never render Markdown or alter the saved document. */
function markdownText(value: unknown, headings: boolean): string {
  if (typeof value !== 'string' || !value.trim()) return '';
  let remaining = 32768;
  function literal(value: string): string {
    const text = value.slice(0, remaining);
    remaining -= text.length;
    // The shared HTML normalizer runs later. Preserve literal Markdown text
    // (including generic type names) across that existing normalization step.
    return text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function read(value: unknown, depth = 0, inline = false): string {
    if (remaining <= 0 || depth > 32 || !value) return '';
    if (Array.isArray(value))
      return value
        .map((item) => read(item, depth + 1, inline))
        .filter(Boolean)
        .join(inline ? '' : ' ');
    if (typeof value !== 'object') return '';
    const token = value as Record<string, unknown>;
    if (['code', 'def', 'space', 'hr'].includes(String(token.type))) return '';
    if (token.type === 'br') return ' ';
    if (token.type === 'html') {
      let html = typeof token.text === 'string' ? token.text : '';
      if (!headings)
        html = html.replace(/<h([1-6])\b[^>]*>[\s\S]*?<\/h\1\s*>/gi, '');
      return literal(
        html
          .replace(/<(?:br|hr)\b[^>]*>/gi, ' ')
          .replace(/<\/(?:p|div|li|tr|td|th|blockquote|h[1-6])\s*>/gi, ' ')
          .replace(/<[^>]*>/g, '')
      );
    }
    if (token.type === 'heading' && !headings) return '';
    if (token.type === 'list') return read(token.items, depth + 1);
    if (token.type === 'table')
      return [read(token.header, depth + 1), read(token.rows, depth + 1)]
        .filter(Boolean)
        .join(' ');
    if (Array.isArray(token.tokens))
      return read(
        token.tokens,
        depth + 1,
        !['blockquote', 'list_item'].includes(String(token.type))
      );
    if (typeof token.text !== 'string') return '';
    return literal(token.text);
  }
  try {
    // Inline HTML is tokenized as separate tags and text. Remove hidden element
    // contents before lexing so their text cannot become a search description.
    const source = value
      .slice(0, 32768)
      .replace(/<(script|style)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, '');
    return read(Lexer.lex(source, { gfm: true }));
  } catch {
    return '';
  }
}

function bodyTextFromBlock(block: Block): string {
  if (block.type === 'markdown')
    return markdownText(block.data?.markdown, true);
  if (block.type === 'list') return listText(block.data?.items);
  if (block.type === 'table') {
    const rows: unknown = block.data?.content;
    return Array.isArray(rows)
      ? rows
          .filter(Array.isArray)
          .flat()
          .filter((cell): cell is string => typeof cell === 'string')
          .join(' ')
      : '';
  }
  return textFromBlock(block);
}

// Blocks are already normalized plain text. Do not interpret literal brackets
// as HTML a second time when applying the final description/body length bound.
function proseSnippet(text: string, max: number): string {
  return normalizeSeoText(
    text.replace(/</g, '&lt;').replace(/>/g, '&gt;'),
    max
  );
}

/** Preserve published metadata semantics. Never apply editor normalization here. */
export function getPostSeoContent(document: unknown) {
  const data = document as { blocks?: Block[] } | null | undefined;
  const blocks = (Array.isArray(data?.blocks) ? data.blocks : []).filter(
    (block) => block && typeof block === 'object'
  );
  const titleBlock =
    blocks.find((block) => block.type === 'header' && textFromBlock(block)) ||
    blocks.find((block) => textFromBlock(block));
  const textBlocks = blocks
    .filter((block) =>
      ['paragraph', 'quote', 'list', 'header', 'table', 'markdown'].includes(
        block.type
      )
    )
    .map((block) => normalizeSeoText(bodyTextFromBlock(block), 500))
    .filter(Boolean);
  // Descriptions summarize the author's prose, not a section heading. Keep the
  // separate title/body paths unchanged because they also define legacy URLs.
  const descriptionBlocks = blocks
    .filter((block) =>
      ['paragraph', 'quote', 'list', 'table', 'markdown'].includes(block.type)
    )
    .map((block) =>
      normalizeSeoText(
        block.type === 'markdown'
          ? markdownText(block.data?.markdown, false)
          : bodyTextFromBlock(block),
        500
      )
    )
    .filter(Boolean);
  const meaningfulDescription =
    descriptionBlocks.find(
      (text) =>
        text !== normalizeSeoText(textFromBlock(titleBlock), 500) &&
        text.length >= 40
    ) ||
    descriptionBlocks.find(
      (text) => text !== normalizeSeoText(textFromBlock(titleBlock), 500)
    );
  const imageBlock = blocks.find(
    (block) =>
      block.type === 'image' && typeof block.data?.file?.url === 'string'
  );
  return {
    title: normalizeSeoText(textFromBlock(titleBlock), 100) || 'Published Post',
    description:
      proseSnippet(meaningfulDescription || '', 160) ||
      'Read this community post on Monkeys.',
    image:
      typeof imageBlock?.data?.file?.url === 'string'
        ? imageBlock.data.file.url
        : OG_IMAGE,
    articleBody: proseSnippet(textBlocks.join(' '), 5000),
  };
}
