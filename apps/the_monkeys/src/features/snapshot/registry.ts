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
    occasion: 'A founder profile or startup launch',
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
    occasion: 'An artist profile or album release',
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
    occasion: 'An editorial portrait or interview',
    masthead: 'Cover Story',
    color: '#ffd3cc',
    font: 'Times New Roman',
    align: 'right',
    name: 'Ada Blake',
    role: 'Creative director',
    headline: 'The art of doing less',
    secondary: 'A conversation about instinct, restraint and a fresh start',
  },
  {
    id: 'creator',
    label: 'The Creator',
    occasion: 'A photographer or filmmaker portfolio',
    masthead: 'OFF GRID',
    color: '#ff9a72',
    font: 'Arial',
    align: 'left',
    name: 'Kai Brooks',
    role: 'Photographer & filmmaker',
    headline: 'Moving beyond the frame',
    secondary: 'A year behind the lens of an independent film',
  },
  {
    id: 'lifestyle',
    label: 'Lifestyle',
    occasion: 'A travel journal or lifestyle feature',
    masthead: 'ROAM',
    color: '#fff3bb',
    font: 'Georgia',
    align: 'right',
    name: 'Liv James',
    role: 'Travel writer',
    headline: 'The slow way home',
    secondary: 'A summer on foot through the streets of Lisbon',
  },
  {
    id: 'professional',
    label: 'The Professional',
    occasion: 'A leadership profile or career milestone',
    masthead: 'THE BRIEF',
    color: '#b8e8ff',
    font: 'Arial',
    align: 'left',
    name: 'Neha Shah',
    role: 'Head of product',
    headline: 'The first 90 days as a leader',
    secondary: 'Listening to customers and building a team that lasts',
  },
  {
    id: 'graduate',
    label: 'The Graduate',
    occasion: 'A graduation announcement',
    masthead: 'GRADUATE',
    color: '#ffe1a0',
    font: 'Georgia',
    align: 'center',
    name: 'Alex Rivera',
    role: 'Computer science',
    headline: 'We made it',
    secondary: 'Four years, three friends and the start of something new',
  },
  {
    id: 'couple',
    label: 'The Couple',
    occasion: 'A wedding or engagement announcement',
    masthead: 'Together',
    color: '#ffefd9',
    font: 'Times New Roman',
    align: 'center',
    name: 'Asha & Veer',
    role: 'Jaipur, India',
    headline: 'A winter wedding',
    secondary: 'An evening of music under the stars',
  },
] as const;

export const getTemplateById = (id: string): SnapshotTemplate =>
  SNAPSHOT_TEMPLATES.find((t) => t.id === id) ?? SNAPSHOT_TEMPLATES[0];
