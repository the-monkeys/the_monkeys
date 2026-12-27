import type { Headline } from '@/lib/orbiterHeadlines';

// Local illustrative photographs, licensed under https://unsplash.com/license.
// None depict a specific incident or come from the publishers' captures.
const library = {
  books: ['A stack of colourful books', 'Claudia Wolff', 'MiJTU6lqksg'],
  seoul: ['Seoul at night across the Han River', 'Hengfei Yang', 'ZjAaDghST0w'],
  steel: ['Sparks from a metal cutter', 'Howard R Wheeler', 'oD0yErYWRJY'],
  forest: ['Misty mountains and green forest', 'Tom Wood', '13tliU3-JsA'],
  sport: ['A football goal', 'Jason Leung', '-l1izAh_4GU'],
  sea: [
    'Offshore oil platform at sunset off Huntington Beach',
    'Arvind Vallabh',
    'rqWWhKzVCaU',
  ],
  cash: ['A ten-rupee coin on Indian banknotes', 'rupixen', 'LGM0PPU9Q4U'],
  market: [
    'A trader reviewing market charts',
    'Jakub Żerdzicki',
    '-DWqOL_d91I',
  ],
  network: ['Wiring inside a data centre', 'Eric Stoynov', 'k27hkqXuveo'],
  kyiv: ['A view across the river in Kyiv', 'Oleksii Tsaryuk', 'rfkY0H3D-6I'],
  gold: ['Gold bullion', 'Scottsdale Mint', 'QxHfNyWy1Xo'],
  world: ['The Earth at night', 'Mara F', 'tZdFQvqJuQQ'],
  mumbai: [
    'Mumbai seen across the Arabian Sea',
    'Yogesh Rahamatkar',
    'nQDZOimV-Mg',
  ],
  bank: ['Columns of the Bank of California', 'Leo_Visions', 'mtYs85dFFkI'],
  trade: ['Cranes at a container terminal', 'Patryk Jasiński', 'BQSsGu0he24'],
};

function subject({ category, headline }: Headline): keyof typeof library {
  if (/\b(books?|reading|schools?|education|libraries)\b/i.test(headline))
    return 'books';
  if (/\b(south korea|seoul|kospi)\b/i.test(headline)) return 'seoul';
  if (/\b(steel|metalworking)\b/i.test(headline)) return 'steel';
  if (/\b(football|soccer|premier league|fifa)\b/i.test(headline))
    return 'sport';
  if (category === 'Environment') return 'forest';
  if (/\b(oil|crude|rosebank|offshore gas)\b/i.test(headline)) return 'sea';
  if (/\b(ukraine|kyiv)\b/i.test(headline)) return 'kyiv';
  if (/\bgold\b/i.test(headline)) return 'gold';
  if (/\b(rupee|aadhaar|gst|pan card)\b/i.test(headline)) return 'cash';
  if (/\b(ai|cyber\w*|chips?|software)\b/i.test(headline)) return 'network';
  if (/\b(imports?|exports?|shipping|trade|tariffs?)\b/i.test(headline))
    return 'trade';
  switch (category) {
    case 'Banking':
      return 'bank';
    case 'Markets':
    case 'Personal Finance':
      return 'market';
    case 'Technology':
      return 'network';
    case 'Economy':
    case 'Business':
      return /\b(india|indian|mumbai)\b/i.test(headline) ? 'mumbai' : 'trade';
    default:
      return 'world';
  }
}

export function photograph(story: Headline) {
  if (story.image_url?.startsWith('https://') && story.image_credit) {
    return {
      src: story.image_url,
      alt: '',
      credit: story.image_credit,
      attribution: null,
    };
  }
  const key = subject(story);
  const [alt, name, id] = library[key];
  return {
    src: '/orbiter/' + key + '.webp',
    alt,
    credit: name + ' / Unsplash',
    attribution: 'https://unsplash.com/photos/' + id,
  };
}
