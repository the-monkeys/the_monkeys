import {
  cafeThemes,
  chooseTheme,
  splitQuestion,
} from '@/features/snapshot/lib/tableTalk';
import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';

it('has a locally packaged illustration pair for every theme', () => {
  expect(cafeThemes).toHaveLength(15);
  expect(new Set(cafeThemes.map((t) => t.id)).size).toBe(15);
  for (const t of cafeThemes)
    expect(existsSync('public/table-talk/' + t.id + '.webp')).toBe(true);
});

it.each([
  ['Your table gets one time machine.', 'time'],
  ['Past or future?', 'time'],
  ['Future of AI?', 'technology'],
  ['Could there be life on Mars?', 'space'],
  ['Science and SPACE exploration', 'space'],
  ['Cat or dog?', 'pets'],
  ['How to study efficiently?', 'learning'],
  ['Love or logic?', 'relationships'],
  ['How would you invest a million?', 'money'],
  ['Can we slow climate change?', 'environment'],
  ['Which scientific question?', 'science'],
  ['Chai or coffee?', 'cafe'],
  ['Would you rather travel by plane or by boat?', 'travel'],
  ['Football or cricket?', 'sports'],
  ['Favourite movies?', 'culture'],
  ['Early bird or night owl?', 'day-night'],
  ['Education for musicianship in a chair', 'curiosity'],
  ['Choose a side', 'curiosity'],
])('matches words in %s', (body, id) => expect(chooseTheme(body).id).toBe(id));

it('preserves the actual question and only contrasts short, single-choice pairs', () => {
  expect(
    splitQuestion('Your table gets one time machine. Past or future?', [])
  ).toEqual(['Your table gets one time machine.', 'Past', 'future?']);
  expect(splitQuestion('Which one?', ['Moon', 'Mars'])).toEqual([
    'Which one?',
    'Moon',
    'Mars',
  ]);
  expect(splitQuestion('Past or future?', ['Past', 'Future'])).toEqual([
    '',
    'Past',
    'future?',
  ]);
  expect(splitQuestion('Which one?', ['Moon', 'Mars', 'Venus'])).toBeNull();
  expect(splitQuestion('Tea or coffee?', ['Tea', 'Coffee', 'Both'])).toBeNull();
  expect(
    splitQuestion('Would you rather pay in time or money?', ['Time', 'Money'])
  ).toBeNull();
  expect(
    splitQuestion('Would you go back to the past or stay here?', [])
  ).toBeNull();
});
