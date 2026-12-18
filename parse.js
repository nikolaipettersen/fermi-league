// Fermi League: parsing fermi.gg share text. Kept free of DOM and Firebase
// so it can run both in the browser (loaded before app.js, which uses the
// globals below) and under plain Node for the tests in tests/.

// fermi.gg's overall score caps each factor at 1000x before averaging.
const FERMI_FACTOR_CAP = 1000;

// Geometric mean with each factor held to 1..1000x: matches how fermi.gg
// itself combines the three multiplier scores, so a 5,000x miss counts as
// 1000x here too.
function avg3(a, b, c) {
  const f = v => Math.min(FERMI_FACTOR_CAP, Math.max(1, v));
  return Math.cbrt(f(a) * f(b) * f(c));
}

function parseFermiText(text) {
  // fermi.gg writes misses of 1000x or more with en-US thousands separators
  // ("1,347\u00d7"). Drop those commas so the number parses as one value.
  text = text.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');

  // Preferred path: fermi.gg's own share format labels each score's line
  // "01", "02", "03", e.g. "01  5.09×". This is unambiguous, so try it
  // before falling back to guesswork.
  const labeled = [];
  // (?!\.?\d) stops the "0?[1-3]" label from matching the leading digit of
  // an unrelated decimal number (e.g. the "1" in a "1.84x" summary line).
  const lineRe = /^\s*0?[1-3](?!\.?\d)\D{0,4}?(\d+\.?\d*)\s*[\u00d7x]/gim;
  let lm;
  while ((lm = lineRe.exec(text)) !== null) {
    const v = parseFloat(lm[1]);
    if (v >= 1 && v < 100000) labeled.push(v);
  }
  if (labeled.length === 3) return { q1: labeled[0], q2: labeled[1], q3: labeled[2] };

  // Fallback for anything pasted in a different shape: collect every
  // multiplier-looking number, then try to spot which one is a summary
  // (avg3 of the other three, the way fermi.gg computes its overall
  // score) so we can discard it.
  // [ \t] (not \s) keeps these from crossing a line break and picking up
  // the next line's question-number label as if it were a score.
  const mult = [];
  let m, p1 = /(\d+\.?\d*)[ \t]*[\u00d7x]/gi;
  while ((m = p1.exec(text)) !== null) { const v = parseFloat(m[1]); if (v >= 1 && v < 100000) mult.push(v); }
  let p2 = /[\u00d7x][ \t]*(\d+\.?\d*)/gi;
  while ((m = p2.exec(text)) !== null) { const v = parseFloat(m[1]); if (v >= 1 && v < 100000) mult.push(v); }

  const uniq = [], seen = new Set();
  for (const v of mult) { const k = v.toFixed(4); if (!seen.has(k)) { seen.add(k); uniq.push(v); } }

  if (uniq.length >= 4) {
    // Relative tolerance: fermi.gg rounds displayed values, so absolute
    // tolerance breaks down once numbers get into the hundreds.
    for (let i = 0; i < uniq.length; i++) {
      const c = uniq[i], rest = uniq.filter((_, j) => j !== i);
      for (let a = 0; a < rest.length - 2; a++)
        for (let b = a + 1; b < rest.length - 1; b++)
          for (let cc = b + 1; cc < rest.length; cc++) {
            const mean = avg3(rest[a], rest[b], rest[cc]);
            const tolerance = Math.max(0.02, mean * 0.01);
            if (Math.abs(mean - c) < tolerance) return { q1: rest[a], q2: rest[b], q3: rest[cc] };
          }
    }
    // No summary identified: assume the per-question scores come first
    // and whatever trails them is the summary (matches fermi.gg's layout).
    return { q1: uniq[0], q2: uniq[1], q3: uniq[2] };
  }
  if (uniq.length === 3) return { q1: uniq[0], q2: uniq[1], q3: uniq[2] };
  return null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { avg3, parseFermiText };
}
