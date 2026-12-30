import {
  discussionQuoteFontSize,
  estimateDiscussionLines,
} from '../lib/discussionTextFit';
import type { SnapshotInput } from '../types';
import { BRAND_URL } from './_shared';

// 12 pixels per millimetre. Keep a legible excerpt on long threads.
function cardText(body: string) {
  const text = body.trim().replace(/\s+/g, ' ');
  const chars = Array.from(text);
  if (estimateDiscussionLines(text, 36, 600) <= 9) return text;
  let end = Math.min(chars.length - 1, 200);
  while (
    end > 1 &&
    estimateDiscussionLines(chars.slice(0, end).join('') + '…', 36, 600) > 9
  )
    end -= 6;
  const excerpt = chars.slice(0, end).join('');
  return (
    excerpt
      .slice(
        0,
        excerpt.lastIndexOf(' ') > end * 0.75
          ? excerpt.lastIndexOf(' ')
          : undefined
      )
      .trimEnd() + '…'
  );
}

export function DiscussionCafeCard({
  input,
  logo,
  qr,
  poll,
}: {
  input: SnapshotInput;
  logo: string;
  qr: string;
  poll: boolean;
}) {
  const text = cardText(input.quote || input.title);
  const handle = input.author?.username;
  const accent = '#EF4936';
  return (
    <div
      style={{
        display: 'flex',
        width: 1080,
        height: 660,
        fontFamily: 'DM Sans',
        color: '#201C19',
        backgroundColor: '#FFFCF4',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 696,
          padding: 48,
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            fontSize: 38,
            fontWeight: 600,
            letterSpacing: -1.5,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} width={54} height={54} alt='' />
          Monkeys
        </div>
        <div
          style={{
            display: 'flex',
            fontWeight: 600,
            fontSize: discussionQuoteFontSize(text, 600, 394, 68),
            lineHeight: 1.15,
            letterSpacing: -1.3,
            wordBreak: 'break-word',
          }}
        >
          {text}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            fontSize: 25,
            color: '#66574E',
          }}
        >
          <div style={{ width: 50, height: 6, backgroundColor: accent }} />
          {handle ? '@' + handle : 'Monkeys community'}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 384,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#FFE4D6',
          borderLeft: '2px dashed #D6987E',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            marginBottom: 34,
            fontWeight: 600,
            fontSize: 22,
            letterSpacing: 3,
          }}
        >
          <svg
            width='52'
            height='52'
            viewBox='0 0 48 48'
            fill='none'
            stroke={accent}
            strokeWidth='3'
            strokeLinecap='round'
          >
            <path d='M6 18h29v7a14.5 14.5 0 0 1-29 0zM35 19h3a6 6 0 0 1 0 12h-4M4 43h35M15 12c4-5-5-5-1-10M25 12c4-5-5-5-1-10' />
          </svg>
          COFFEE BREAK
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} width={324} height={324} alt='' />
        <div
          style={{
            display: 'flex',
            marginTop: 26,
            fontWeight: 600,
            fontSize: 38,
            letterSpacing: -1,
          }}
        >
          {poll ? 'Scan to vote' : 'Scan to join in'}
        </div>
        <div style={{ display: 'flex', fontSize: 24, marginTop: 6 }}>
          {BRAND_URL}
        </div>
      </div>
    </div>
  );
}
