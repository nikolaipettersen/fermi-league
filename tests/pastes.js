// Share-text pastes the parser must handle. To add one, copy fermi.gg's
// "Copy Text" output into a new entry and list the three per-question
// multipliers it should yield, in order.
//
// The "fermi.gg format" entries were written by hand to match the share
// text fermi.gg's own code builds (checked against the site's script on
// 2026-12-18), not copied from someone's clipboard:
//
//   Fermi · No. <n>
//   01 <↑|↓|=> <factor>×     (two spaces instead of an arrow if unknown)
//   02 ...
//   03 ...
//   ─────────
//   <score>× score · top <p>%   (" · top p%" left out when unknown)
//   <https://fermi.gg/daily>
//
// Factors under 10 show 2 decimals, under 100 show 1, and anything else is
// a whole number with commas ("1,347×"). The score is the geometric mean
// of the factors, each capped at 1000×.
const lines = (...l) => l.join('\n');

exports.pastes = [
  {
    name: 'fermi.gg format: typical day',
    text: lines(
      'Fermi \u00b7 No. 5',
      '01 \u2193 1.45\u00d7',
      '02 \u2191 2.18\u00d7',
      '03 \u2193 2.31\u00d7',
      '\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500',
      '1.94\u00d7 score \u00b7 top 8%',
      '<https://fermi.gg/daily>',
    ),
    expect: [1.45, 2.18, 2.31],
  },
  {
    name: 'fermi.gg format: exact answer, one-decimal factors, no top %',
    text: lines(
      'Fermi \u00b7 No. 12',
      '01 = 1.00\u00d7',
      '02 \u2193 34.0\u00d7',
      '03 \u2193 27.5\u00d7',
      '\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500',
      '9.78\u00d7 score',
      '<https://fermi.gg/daily>',
    ),
    expect: [1, 34, 27.5],
  },
  {
    name: 'fermi.gg format: big miss with a thousands separator',
    text: lines(
      'Fermi \u00b7 No. 20',
      '01 \u2191 312\u00d7',
      '02 \u2193 1.30\u00d7',
      '03 \u2191 1,347\u00d7',
      '\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500',
      '74.0\u00d7 score \u00b7 top 41%',
      '<https://fermi.gg/daily>',
    ),
    expect: [312, 1.3, 1347],
  },
  {
    name: 'fermi.gg format: no arrows, factor over the 1000x cap',
    text: lines(
      'Fermi \u00b7 No. 33',
      '01  5,000\u00d7',
      '02  2.50\u00d7',
      '03  1.01\u00d7',
      '\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500',
      '13.6\u00d7 score \u00b7 top 97%',
      'fermi.gg',
    ),
    expect: [5000, 2.5, 1.01],
  },
  {
    name: 'labels lost in a chat app: falls back and drops the score line',
    text: lines(
      'Fermi \u00b7 No. 20',
      '312\u00d7',
      '1.30\u00d7',
      '1,347\u00d7',
      '74.0\u00d7 score \u00b7 top 41%',
    ),
    expect: [312, 1.3, 1347],
  },
  {
    name: 'one line, score first, labels lost',
    text: 'Fermi \u00b7 No. 5 \u2014 1.94\u00d7 score: 1.45\u00d7 2.18\u00d7 2.31\u00d7',
    expect: [1.45, 2.18, 2.31],
  },
];
