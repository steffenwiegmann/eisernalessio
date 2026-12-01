// Gemeinsame Logik für compare.js und patch.js
const fs = require('fs');
const vm = require('vm');

// Autodarts-Name (klein) → Spitzname auf der Website. Unbekannte Namen: erster Buchstabe groß.
const ALIAS = { katsche1709: 'Katsche' };
const nameOf = (n) => ALIAS[n] || n.charAt(0).toUpperCase() + n.slice(1);

function loadData(dataPath) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(dataPath, 'utf8'), ctx);
  return ctx.window.EA_DATA;
}

// ad.json: { nr, merge: [[id, id, …]], matches: [{ id, t, out, p: { name: [legs, darts, punkte, coHit, coAtt, s60, s100, s140, s170, s180, hs, hco, minDarts] } }] }
// Liefert „virtuelle“ Matches: Fragmente aus merge sind zusammengefasst.
function loadAutodarts(adPath) {
  const ad = JSON.parse(fs.readFileSync(adPath, 'utf8'));
  const norm = (m) => ({ ids: [m.id], t: m.t, p: Object.fromEntries(Object.entries(m.p).map(([n, v]) => [nameOf(n), v])) });
  const byId = Object.fromEntries(ad.matches.map((m) => [m.id, norm(m)]));
  const used = new Set();
  const out = [];
  for (const group of ad.merge || []) {
    const parts = group.map((id) => byId[id]).filter(Boolean);
    if (!parts.length) continue;
    const p = {};
    for (const part of parts) for (const [n, v] of Object.entries(part.p)) {
      const a = p[n] || (p[n] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, null]);
      for (let i = 0; i <= 9; i++) a[i] += v[i];
      a[10] = Math.max(a[10], v[10]); a[11] = Math.max(a[11], v[11]);
      if (v[12] != null && (a[12] == null || v[12] < a[12])) a[12] = v[12];
    }
    group.forEach((id) => used.add(id));
    out.push({ ids: group, t: parts[0].t, p, merged: true });
  }
  ad.matches.filter((m) => !used.has(m.id)).forEach((m) => out.push(norm(m)));
  out.sort((a, b) => (a.t < b.t ? -1 : 1));
  return { nr: ad.nr, matches: out };
}

// Werte eines Spielers in einem (virtuellen) Match
function side(m, name) {
  const v = m.p[name];
  return { legs: v[0], darts: v[1], pts: v[2], coHit: v[3], coAtt: v[4], sc: [v[5], v[6], v[7] + v[8], v[9]], hs: v[10], hco: v[11], minDarts: v[12] };
}

// Ordnet die Matches aus data.js (Gruppe, Entscheidungsspiel, Endrunde) den Autodarts-Matches zu.
// Gleiche Paarung + gleiches Ergebnis, in zeitlicher Reihenfolge; zusammengefasste Fragmente nur über die Paarung.
function pairUp(t, ad) {
  const list = [
    ...(t.groupMatches || []).map((m) => ({ m, k: 'Gruppe' })),
    ...(t.groups || []).flatMap((g) => (g.tiebreak || []).map((m) => ({ m, k: 'Entscheidung' }))),
    ...(t.knockout || []).filter((m) => m.p1 && m.p2).map((m) => ({ m, k: m.round }))
  ];
  const used = new Set();
  const pairs = list.map(({ m, k }) => {
    const c = ad.matches.find((a) => !used.has(a) && a.p[m.p1] && a.p[m.p2] &&
      (a.merged || (a.p[m.p1][0] === m.s1 && a.p[m.p2][0] === m.s2)));
    if (c) used.add(c);
    return { m, k, a: c || null };
  });
  const leftover = ad.matches.filter((a) => !used.has(a));
  return { pairs, leftover };
}

const avg = (pts, darts) => (darts ? (pts * 3) / darts : null);
// Kaufmännisch auf 2 Stellen (36,925 → 36,93; toFixed allein würde wegen Gleitkomma abrunden)
const r2 = (x) => (x == null ? '–' : (Math.round(Number((x * 100).toFixed(6))) / 100).toFixed(2));

module.exports = { loadData, loadAutodarts, side, pairUp, avg, r2, nameOf, ALIAS };
