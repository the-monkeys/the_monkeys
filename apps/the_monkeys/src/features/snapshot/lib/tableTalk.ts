// The order breaks ties between equally good matches. Editions belong to the
// artwork, so they stay the same across discussions and print runs.
export const cafeThemes = [
  {
    id: 'time',
    name: 'Time travel',
    match:
      /\b(time (travel|machine)s?|dinosaurs?|prehistoric|past or future|future or past|jurassic)\b/i,
  },
  {
    id: 'space',
    name: 'Space',
    match:
      /\b(space|aliens?|astronauts?|universe|mars|planets?|galax(y|ies)|astronomy|black holes?|cosmos|moon)\b/i,
  },
  {
    id: 'technology',
    name: 'Technology',
    match:
      /\b(technology|tech|ai|artificial intelligence|computers?|robots?|microchips?|coding|software|internet|machines?)\b/i,
  },
  {
    id: 'relationships',
    name: 'Relationships',
    match:
      /\b(love|relationships?|dating|marriage|heart|romance|friendships?)\b/i,
  },
  {
    id: 'money',
    name: 'Money',
    match:
      /\b(money|salary|invest(ing|ments?)?|savings?|wealth|finance|stocks?|banking|cash|budget)\b/i,
  },
  {
    id: 'environment',
    name: 'Environment',
    match:
      /\b(climate|forests?|pollution|nature|trees?|environment|emissions?|sustainability|global warming)\b/i,
  },
  {
    id: 'learning',
    name: 'Learning',
    match:
      /\b(learn(ing)?|stud(y|ying)|schools?|exams?|reading|books?|colleges?|students?|teachers?)\b/i,
  },
  {
    id: 'science',
    name: 'Science',
    match:
      /\b(science|scientific|physics|experiments?|research|chemistry|biology|quantum|lab|discovery)\b/i,
  },
  {
    id: 'cafe',
    name: 'Café',
    match:
      /\b(coffee|cafe|tea|chai|espresso|croissants?|breakfast|food|meals?|lunch|dinner)\b/i,
  },
  {
    id: 'pets',
    name: 'Pets',
    match: /\b(cats?|dogs?|pets?|kittens?|pupp(y|ies))\b/i,
  },
  {
    id: 'travel',
    name: 'Travel',
    match:
      /\b(travel(ling|ing)?|flights?|ships?|planes?|trips?|holidays?|vacations?|sailing|journey)\b/i,
  },
  {
    id: 'sports',
    name: 'Sports',
    match:
      /\b(sports?|football|soccer|tennis|cricket|basketball|athletes?|olympics|troph(y|ies))\b/i,
  },
  {
    id: 'culture',
    name: 'Film & music',
    match: /\b(music|cinema|songs?|films?|albums?|movies?|concerts?)\b/i,
  },
  {
    id: 'day-night',
    name: 'Day & night',
    match:
      /\b(sunrise|sunset|night|sleep|mornings?|evenings?|early bird|midnight)\b/i,
  },
  { id: 'curiosity', name: 'Curiosity', match: /.*/ },
];

export function chooseTheme(question: string) {
  const words = question
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-\s]+/g, ' ');
  return cafeThemes.find((t) => t.match.test(words))!;
}

export type CafeCardData = {
  question: string;
  poll: boolean;
  choices: string[] | null;
  qr: string;
};

// A multi-select poll or a poll with more than two choices is never an either/or.
export function splitQuestion(question: string, choices: string[] | null) {
  if (!choices || choices.length > 2) return null;
  const pair =
    /^(?:(.+[.!?]) )?([\w'-]+(?: [\w'-]+)?) or ([\w'-]+(?: [\w'-]+)?\?)$/.exec(
      question
    );
  if (pair) return [pair[1] || '', pair[2], pair[3]];
  // Don't repeat both options when the author already wrote them in the prompt.
  if (
    choices.length === 2 &&
    choices.every((s) => s && s.length <= 18) &&
    !question.toLowerCase().includes(choices.join(' or ').toLowerCase())
  )
    return [question, ...choices];
  return null;
}
