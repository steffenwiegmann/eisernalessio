// Vergleicht Autodarts-Daten eines Turniers mit js/data.js (ändert nichts).
//   node compare.js <pfad/js/data.js> <ad-N.json>
const { loadData, loadAutodarts, side, pairUp, avg, r2 } = require('./lib');

const [, , dataPath, adPath] = process.argv;
if (!dataPath || !adPath) { console.error('Aufruf: node compare.js js/data.js ad-N.json'); process.exit(1); }
const D = loadData(dataPath);
const ad = loadAutodarts(adPath);
const t = D.tournaments.find((x) => x.nr === ad.nr);
if (!t) { console.error('Turnier ' + ad.nr + ' nicht in data.js'); process.exit(1); }
const so = /single\s*out/i.test(t.mode || '');

console.log(`===== EA Masters ${ad.nr} (${t.date}, ${so ? 'Single Out' : 'Double Out'}) – ${ad.matches.length} Autodarts-Matches =====\n`);
const { pairs, leftover } = pairUp(t, ad);
let diffCount = 0;
for (const { m, k, a } of pairs) {
  const head = `${(k + '                ').slice(0, 16)} ${m.p1} – ${m.p2} ${m.s1}:${m.s2}`;
  if (!a) { console.log(`  !! ${head}: kein passendes Autodarts-Match`); diffCount++; continue; }
  const A = side(a, m.p1), B = side(a, m.p2);
  const a1 = avg(A.pts, A.darts), a2 = avg(B.pts, B.darts);
  const d = [];
  if (m.a1 != null && r2(a1) !== m.a1.toFixed(2)) d.push(`a1 ${m.a1} → ${r2(a1)}`);
  if (m.a2 != null && r2(a2) !== m.a2.toFixed(2)) d.push(`a2 ${m.a2} → ${r2(a2)}`);
  if (!so && m.c1 && m.c1 !== `${A.coHit}/${A.coAtt}`) d.push(`c1 ${m.c1} → ${A.coHit}/${A.coAtt}`);
  if (!so && m.c2 && m.c2 !== `${B.coHit}/${B.coAtt}`) d.push(`c2 ${m.c2} → ${B.coHit}/${B.coAtt}`);
  if (m.d1 != null && m.d1 !== A.pts - B.pts) d.push(`d1 ${m.d1} → ${A.pts - B.pts}`);
  if (m.n1 != null && m.n1 !== A.darts) d.push(`n1 ${m.n1} → ${A.darts}`);
  if (m.n2 != null && m.n2 !== B.darts) d.push(`n2 ${m.n2} → ${B.darts}`);
  diffCount += d.length ? 1 : 0;
  console.log(`  ${head}  Ø ${r2(a1)}/${r2(a2)}  Darts ${A.darts}/${B.darts}${so ? '' : `  CO ${A.coHit}/${A.coAtt} ${B.coHit}/${B.coAtt}`}${a.merged ? '  (aus ' + a.ids.length + ' Fragmenten)' : ''}  ${d.length ? 'ABWEICHUNG: ' + d.join(', ') : 'ok'}`);
}
if (leftover.length) {
  console.log('\n  Nicht zugeordnete Autodarts-Matches (gehören evtl. nicht zum Turnier):');
  leftover.forEach((a) => console.log('   ', a.t.slice(0, 16), a.ids.join('+'), Object.entries(a.p).map(([n, v]) => `${n} ${v[0]}`).join(' – ')));
}

// Turnier-Summen je Spieler (nur zugeordnete Matches)
const P = {};
for (const { a } of pairs) {
  if (!a) continue;
  for (const n of Object.keys(a.p)) {
    const s = side(a, n);
    const o = P[n] || (P[n] = { darts: 0, pts: 0, coHit: 0, coAtt: 0, sc: [0, 0, 0, 0], hs: 0, hco: 0, minDarts: null });
    o.darts += s.darts; o.pts += s.pts; o.coHit += s.coHit; o.coAtt += s.coAtt;
    s.sc.forEach((v, i) => { o.sc[i] += v; });
    o.hs = Math.max(o.hs, s.hs); o.hco = Math.max(o.hco, s.hco);
    if (s.minDarts != null && (o.minDarts == null || s.minDarts < o.minDarts)) o.minDarts = s.minDarts;
  }
}
console.log('\n  Spieler    | Ø Website → Autodarts | Darts | Checkout Website → AD | HS | HCO | Shortest | 60+ 100+ 140+ 180');
const mark = (w, v) => (w == null ? `– → ${v}` : w === v ? `${v}` : `${w} ≠ ${v}`);
for (const n of t.placements) {
  const o = P[n];
  const s = (t.stats || []).find((x) => x.p === n) || {};
  if (!o) { console.log(`  ${n}: keine Autodarts-Daten`); continue; }
  const av = r2(avg(o.pts, o.darts));
  const coWeb = s.coHit != null ? s.coHit + '/' + s.coAtt : null;
  const co = so ? '(Single Out)' : `${coWeb || '–'} → ${o.coHit}/${o.coAtt} (${(100 * o.coHit / (o.coAtt || 1)).toFixed(1)} %)${coWeb && coWeb !== o.coHit + '/' + o.coAtt ? ' ≠' : ''}`;
  console.log(`  ${(n + '          ').slice(0, 10)} | ${s.avg != null ? s.avg.toFixed(2) : '–'} → ${av}${s.avg != null && s.avg.toFixed(2) !== av ? ' ≠' : ''} | ${o.darts} | ${co} | ${mark(s.hs, o.hs)} | ${mark(s.hco, o.hco)} | ${mark(s.minDarts, o.minDarts)} | ${o.sc.join(' ')}`);
}
console.log(`\n${diffCount ? diffCount + ' Match(es) mit Abweichungen' : 'Alle Matches stimmen überein'}.`);
