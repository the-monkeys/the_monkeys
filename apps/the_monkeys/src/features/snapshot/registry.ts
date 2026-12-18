import { editorialSerif } from './templates/EditorialForbes';
import { editorialPortrait } from './templates/EditorialPortrait';
import { instagramCarousel } from './templates/InstagramCarousel';
import { linkedinShare } from './templates/LinkedInShare';
import { quoteCard } from './templates/QuoteCard';
import { storyVertical } from './templates/StoryVertical';
import { threadCover } from './templates/ThreadCover';
import { xShare } from './templates/XShare';
import { SnapshotTemplate } from './types';

export const SNAPSHOT_TEMPLATES: SnapshotTemplate[] = [
  editorialPortrait,
  editorialSerif,
  quoteCard,
  threadCover,
  instagramCarousel,
  xShare,
  linkedinShare,
  storyVertical,
];

export const DEFAULT_TEMPLATE_ID = editorialPortrait.id;

// Magazine layouts share a variable-size canvas, separate from fixed-size snapshots.
export const MAGAZINE_TEMPLATES = [
  {
    id: 'founder',
    label: 'The Founder',
    masthead: 'MONKEYS',
    color: '#ffdb98',
    font: 'Georgia',
    align: 'left',
    name: 'Eli West',
    role: 'Founder & photographer',
    headline: 'Building a studio from scratch',
    secondary: 'The first ten clients and the power of a personal project',
  },
  {
    id: 'spotlight',
    label: 'Spotlight',
    masthead: 'SPOTLIGHT',
    color: '#e4ff63',
    font: 'Arial',
    align: 'center',
    name: 'Mira Lin',
    role: 'Artist & producer',
    headline: 'A sound of her own',
    secondary: 'From bedroom recordings to a sold-out show',
  },
  {
    id: 'cover-story',
    label: 'Cover Story',
    masthead: 'Cover Story',
    color: '#ffd3cc',
    font: 'Times New Roman',
    align: 'right',
    name: 'Ada Blake',
    role: 'Creative director',
    headline: 'The art of doing less',
    secondary: 'A conversation about instinct, restraint and a fresh start',
  },
] as const;

export const getTemplateById = (id: string): SnapshotTemplate =>
  SNAPSHOT_TEMPLATES.find((t) => t.id === id) ?? SNAPSHOT_TEMPLATES[0];
