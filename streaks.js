// Fermi League: daily streaks and the shareable standings text.
// Pure functions with no DOM or Firebase, so tests/streaks.test.js can run
// them in Node. Dates are 'YYYY-MM-DD' strings in the player's local time,
// the same format scores are stored with.

function streakShiftDate(ds, delta) {
  const [y, m, d] = ds.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
}

// Map of player uid -> Set of dates they logged a score.
function datesByPlayer(scores) {
  const out = {};
  scores.forEach(s => { (out[s.uid] = out[s.uid] || new Set()).add(s.date); });
  return out;
}

// Consecutive days with a score, counting back from `date` (inclusive).
// 0 if there's no score on `date` itself.
function streakEndingOn(dates, date) {
  let n = 0;
  while (dates && dates.has(date)) { n++; date = streakShiftDate(date, -1); }
  return n;
}

// A player's live streak as of `today`. Not having logged yet today
// doesn't break it: it still counts through yesterday until midnight.
function currentStreak(dates, today) {
  if (!dates) return 0;
  return dates.has(today) ? streakEndingOn(dates, today) : streakEndingOn(dates, streakShiftDate(today, -1));
}

// Short plain text for a group chat. `ranked` is dailyRank() output
// (sorted, with shared ranks on ties); names and streaks are lookups by uid.
function standingsText({ title, dateLabel, ranked, nameOf, streakOf, url }) {
  const medals = { 1: '\u{1F947}', 2: '\u{1F948}', 3: '\u{1F949}' };
  const lines = [title + ' \u00b7 ' + dateLabel];
  ranked.forEach(r => {
    const s = streakOf(r.uid);
    lines.push(
      (medals[r.rank] || r.rank + '.') + ' ' + nameOf(r.uid) + ' ' + r.avg.toFixed(2) + '\u00d7' +
      (s >= 2 ? ' \u{1F525}' + s : '')
    );
  });
  if (url) lines.push(url);
  return lines.join('\n');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { datesByPlayer, streakEndingOn, currentStreak, standingsText, streakShiftDate };
}
