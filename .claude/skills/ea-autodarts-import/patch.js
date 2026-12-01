// Trägt Autodarts-Werte in die Match-Zeilen eines Turniers in js/data.js ein.
//   node patch.js <pfad/js/data.js> <ad-N.json>
// Setzt a1/a2, n1/n2, sc1/sc2, bei Double Out c1/c2 und korrigiert d1 (falls vorhanden).
// stats und Gruppen-diff werden NICHT angefasst – Werte dafür liefert compare.js.
const fs = require('fs');
const { loadData, loadAutodarts, side, pairUp, avg, r2 } = require('./lib');

const [, , dataPath, adPath] = process.argv;
if (!dataPath || !adPath) { console.error('Aufruf: node patch.js js/data.js ad-N.json'); process.exit(1); }
const D = loadData(dataPath);
const ad = loadAutodarts(adPath);
const t = D.tournaments.find((x) => x.nr === ad.nr);
if (!t) { console.error('Turnier ' + ad.nr + ' nicht in data.js'); process.exit(1); }
const so = /single\s*out/i.test(t.mode || '');
const { pairs } = pairUp(t, ad);
const missing = pairs.filter((p) => !p.a);
if (missing.length) { console.error('Abbruch – nicht zugeordnet:', missing.map((p) => `${p.m.p1}–${p.m.p2}`).join(', ')); process.exit(1); }

// Paare je Abschnitt in Datenreihenfolge
const section = (k) => (k === 'Gruppe' ? 'groupMatches' : k === 'Entscheidung' ? 'tiebreak' : 'knockout');
const queue = { groupMatches: [], tiebreak: [], knockout: [] };
pairs.forEach((p) => queue[section(p.k)].push(p));

const lines = fs.readFileSync(dataPath, 'utf8').split('\n');
const start = lines.findIndex((l) => l.trim() === `nr: ${ad.nr},`);
let end = lines.findIndex((l, i) => i > start && /^\s*nr: \d+,/.test(l.trim()));
if (end < 0) end = lines.length;
let cur = null, changed = 0;
for (let i = start; i < end; i++) {
  const L = lines[i];
  const sec = L.match(/^\s*(groupMatches|tiebreak|knockout): \[/);
  if (sec) { cur = sec[1]; continue; }
  if (!cur || !/p1: '/.test(L)) continue;
  const mm = L.match(/p1: '([^']+)',\s*p2: '([^']+)',\s*s1: (\d+), s2: (\d+)/);
  if (!mm) continue;
  const [, p1, p2, s1, s2] = mm;
  const idx = queue[cur].findIndex((p) => p.m.p1 === p1 && p.m.p2 === p2 && p.m.s1 === +s1 && p.m.s2 === +s2);
  if (idx < 0) { console.warn('Zeile ohne Zuordnung:', L.trim()); continue; }
  const { a } = queue[cur].splice(idx, 1)[0];
  const A = side(a, p1), B = side(a, p2);
  let body = L.replace(/,\s*(a1|a2|c1|c2|n1|n2|sc1|sc2): ('[^']*'|\[[^\]]*\]|[\d.-]+)/g, '');
  if (/d1: -?\d+/.test(body)) body = body.replace(/d1: -?\d+/, `d1: ${A.pts - B.pts}`);
  const add = `, a1: ${r2(avg(A.pts, A.darts))}, a2: ${r2(avg(B.pts, B.darts))}` +
    (so ? '' : `, c1: '${A.coHit}/${A.coAtt}', c2: '${B.coHit}/${B.coAtt}'`) +
    `, n1: ${A.darts}, n2: ${B.darts}, sc1: [${A.sc.join(', ')}], sc2: [${B.sc.join(', ')}]`;
  const next = body.replace(/ \}(,?)\s*$/, `${add} }$1`);
  if (next !== L) { lines[i] = next; changed++; }
}
const rest = Object.values(queue).flat();
if (rest.length) console.warn('Nicht in data.js gefunden:', rest.map((p) => `${p.m.p1}–${p.m.p2}`).join(', '));
fs.writeFileSync(dataPath, lines.join('\n'));
console.log(`${changed} Match-Zeilen in EA Masters ${ad.nr} aktualisiert. Jetzt stats/diff anhand von compare.js prüfen.`);
