const test = require('node:test');
const assert = require('node:assert/strict');
const { datesByPlayer, streakEndingOn, currentStreak, standingsText } = require('../streaks.js');

const set = (...d) => new Set(d);

test('streak counts consecutive days back from a date', () => {
  const d = set('2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18');
  assert.equal(streakEndingOn(d, '2026-12-18'), 4);
  assert.equal(streakEndingOn(d, '2026-12-16'), 2);
  assert.equal(streakEndingOn(d, '2026-12-19'), 0);
});

test('a gap breaks the streak', () => {
  assert.equal(streakEndingOn(set('2026-12-14', '2026-12-16', '2026-12-17'), '2026-12-17'), 2);
});

test('streaks cross month and year boundaries', () => {
  assert.equal(streakEndingOn(set('2026-11-30', '2026-12-01'), '2026-12-01'), 2);
  assert.equal(streakEndingOn(set('2026-12-31', '2027-01-01'), '2027-01-01'), 2);
});

test('current streak survives until today is played', () => {
  const d = set('2026-12-16', '2026-12-17');
  assert.equal(currentStreak(d, '2026-12-18'), 2);  // not logged today yet
  d.add('2026-12-18');
  assert.equal(currentStreak(d, '2026-12-18'), 3);
  assert.equal(currentStreak(set('2026-12-15'), '2026-12-18'), 0);
  assert.equal(currentStreak(undefined, '2026-12-18'), 0);
});

test('datesByPlayer groups by uid', () => {
  const m = datesByPlayer([{ uid: 'a', date: '2026-12-17' }, { uid: 'a', date: '2026-12-18' }, { uid: 'b', date: '2026-12-18' }]);
  assert.deepEqual([...m.a].sort(), ['2026-12-17', '2026-12-18']);
  assert.equal(m.b.size, 1);
});

test('standings text: medals, shared ranks, streaks of 2+, link', () => {
  const ranked = [
    { uid: 'a', rank: 1, avg: 1.234 },
    { uid: 'b', rank: 2, avg: 2 },
    { uid: 'c', rank: 2, avg: 2 },
    { uid: 'd', rank: 4, avg: 12.5 },
  ];
  const names = { a: 'Ingrid', b: 'Magnus', c: 'Sofie', d: 'Henrik' };
  const streaks = { a: 5, b: 1, c: 2, d: 0 };
  const text = standingsText({
    title: 'Office League', dateLabel: 'Fri 18 Dec', ranked,
    nameOf: u => names[u], streakOf: u => streaks[u], url: 'https://example.com/',
  });
  assert.equal(text, [
    'Office League \u00b7 Fri 18 Dec',
    '\u{1F947} Ingrid 1.23\u00d7 \u{1F525}5',
    '\u{1F948} Magnus 2.00\u00d7',
    '\u{1F948} Sofie 2.00\u00d7 \u{1F525}2',
    '4. Henrik 12.50\u00d7',
    'https://example.com/',
  ].join('\n'));
});
