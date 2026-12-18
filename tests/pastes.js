// Share-text pastes the parser must handle. To add one, copy fermi.gg's
// "Copy Text" output into a new entry and list the three per-question
// multipliers it should yield, in order.
//
// NOTE: the entries marked "reconstructed" follow the layout described in
// parse.js and the fermi.gg results card (Fermi No. 005: overall 1.94x,
// Top 8%) but were not copied from the site. Replace them with genuine
// pastes when you have some.
exports.pastes = [
  {
    name: 'reconstructed: standard labeled share text',
    text: [
      'Fermi No. 005 \u00b7 1.94\u00d7',
      'Top 8%',
      '01  1.45\u00d7',
      '02  2.18\u00d7',
      '03  2.31\u00d7',
      'fermi.gg',
    ].join('\n'),
    expect: [1.45, 2.18, 2.31],
  },
  {
    name: 'reconstructed: labeled with emoji and summary last',
    text: [
      'Fermi No. 012',
      '01 \ud83d\udfe9 1.08\u00d7',
      '02 \ud83d\udfe8 3.40\u00d7',
      '03 \ud83d\udfe5 27.5\u00d7',
      'Overall 4.66\u00d7',
    ].join('\n'),
    expect: [1.08, 3.4, 27.5],
  },
  {
    name: 'reconstructed: labels stripped by a chat app, summary first',
    text: 'Fermi No. 005 1.94\u00d7 Top 8%\n1.45\u00d7\n2.18\u00d7\n2.31\u00d7\nfermi.gg',
    expect: [1.45, 2.18, 2.31],
  },
  {
    name: 'reconstructed: big misses in the hundreds',
    text: 'Fermi No. 020 \u2014 52.0x\n01  312x\n02  1.30x\n03  347x',
    expect: [312, 1.3, 347],
  },
];
