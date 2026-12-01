/*
 * Kontrollrechnung für ein EA-Masters-Turnier in js/data.js.
 *   node check.js <pfad/zu/js/data.js> <nr>
 * Gibt FEHLER (muss geklärt werden) und HINWEISE (prüfen) aus. Ändert nichts.
 */
const fs = require('fs');
const [, , file, nrArg] = process.argv;
if (!file || !nrArg) { console.error('Aufruf: node check.js js/data.js <nr>'); process.exit(2); }
const window = {};
eval(fs.readFileSync(file, 'utf8'));
const D = window.EA_DATA;
const t = D.tournaments.find((x) => x.nr === Number(nrArg));
if (!t) { console.error(`Turnier ${nrArg} nicht in data.js`); process.exit(2); }

const errors = [], hints = [];
const err = (m) => errors.push(m), hint = (m) => hints.push(m);
const isNum = (v) => typeof v === 'number' && isFinite(v);
const r2 = (v) => Math.round(v * 100) / 100;

// --- Grunddaten
['date', 'host', 'venue', 'mode', 'placements'].forEach((k) => { if (!t[k]) err(`Feld fehlt: ${k}`); });
if (t.date && !/^\d{4}-\d{2}-\d{2}$/.test(t.date)) err(`Datum nicht im Format JJJJ-MM-TT: ${t.date}`);
const prev = D.tournaments.find((x) => x.nr === t.nr - 1);
if (prev && t.host !== prev.placements[0]) hint(`Ausrichter ${t.host} ist nicht der Vorjahressieger ${prev.placements[0]} (Regel: Sieger richtet aus) – gewollt?`);
if (prev && t.date <= prev.date) err(`Datum ${t.date} liegt nicht nach Masters ${prev.nr} (${prev.date})`);

const P = t.placements || [];
const known = new Set(Object.keys(D.players || {}));
P.forEach((p) => { if (!known.has(p)) err(`Spieler „${p}“ fehlt in players (Schreibweise? neuer Spieler → Eintrag anlegen)`); });
if (new Set(P).size !== P.length) err('Doppelter Name in placements');
const inT = (p) => P.includes(p);

const allMatches = [
  ...(t.groupMatches || []).map((m) => ({ ...m, _w: 'Gruppe' })),
  ...(t.groups || []).flatMap((g) => (g.tiebreak || []).map((m) => ({ ...m, _w: `Entscheidung ${g.name}` }))),
  ...(t.knockout || []).filter((m) => m.p1).map((m) => ({ ...m, _w: m.round }))
];
allMatches.forEach((m, i) => {
  const tag = `${m._w}: ${m.p1}–${m.p2}`;
  [m.p1, m.p2].forEach((p) => { if (!inT(p)) err(`${tag}: ${p} steht nicht in placements`); });
  if (!isNum(m.s1) || !isNum(m.s2) || m.s1 === m.s2) err(`${tag}: Ergebnis ${m.s1}:${m.s2} ungültig`);
  if (m.bo && Math.max(m.s1, m.s2) !== Math.ceil(m.bo / 2)) err(`${tag}: ${m.s1}:${m.s2} passt nicht zu Best of ${m.bo}`);
  if (isNum(m.d1) && Math.sign(m.d1) !== Math.sign(m.s1 - m.s2) && m.s1 + m.s2 === 1) hint(`${tag}: Vorzeichen d1 (${m.d1}) passt nicht zum Sieger`);
  [1, 2].forEach((k) => {
    const c = m['c' + k];
    if (c != null && !/^\d+\/\d+$/.test(c)) err(`${tag}: c${k} „${c}“ nicht im Format Treffer/Versuche`);
    if (c && /Double Out/.test(t.mode)) {
      const hit = Number(c.split('/')[0]), att = Number(c.split('/')[1]);
      if (hit > m['s' + k] || hit > att) err(`${tag}: c${k} ${c} – mehr Treffer als gewonnene Legs (${m['s' + k]}) oder Versuche`);
      else if (hit < m['s' + k]) hint(`${tag}: c${k} ${c} – weniger Treffer als gewonnene Legs (${m['s' + k]}); nur ok, wenn Daten fehlen (notes)`);
    }
    const sc = m['sc' + k];
    if (sc != null && !(Array.isArray(sc) && sc.length === 4 && sc.every(isNum))) err(`${tag}: sc${k} muss [60+,100+,140+,180] sein`);
    const a = m['a' + k];
    if (a != null && (!isNum(a) || a < 10 || a > 120)) hint(`${tag}: Average a${k} = ${a} unplausibel`);
  });
  if (/Single Out/.test(t.mode) && (m.c1 || m.c2)) hint(`${tag}: Checkouts bei Single Out eingetragen`);
});

// --- Gruppen
(t.groups || []).forEach((g) => {
  const names = g.standings.map((s) => s.p);
  const gm = (t.groupMatches || []).filter((m) => names.includes(m.p1) && names.includes(m.p2));
  if (!gm.length) { hint(`${g.name}: keine Gruppenspiele erfasst`); return; }
  const n = names.length;
  const pairs = n * (n - 1) / 2;
  if (gm.length % pairs) err(`${g.name}: ${gm.length} Spiele – kein Vielfaches von ${pairs} (jeder gegen jeden)`);
  const agg = Object.fromEntries(names.map((p) => [p, { gw: 0, gl: 0, lw: 0, ll: 0, d: 0, dAll: true }]));
  gm.forEach((m) => {
    const A = agg[m.p1], B = agg[m.p2];
    A.lw += m.s1; A.ll += m.s2; B.lw += m.s2; B.ll += m.s1;
    if (m.s1 > m.s2) { A.gw++; B.gl++; } else { B.gw++; A.gl++; }
    if (isNum(m.d1)) { A.d += m.d1; B.d -= m.d1; } else { A.dAll = B.dAll = false; }
  });
  g.standings.forEach((s) => {
    const a = agg[s.p];
    if (s.legs && s.legs !== `${a.lw}-${a.ll}`) err(`${g.name} ${s.p}: Legs ${s.legs} laut Tabelle, ${a.lw}-${a.ll} laut Spielen`);
    if (s.games && s.games !== `${a.gw}-${a.gl}`) err(`${g.name} ${s.p}: Games ${s.games} laut Tabelle, ${a.gw}-${a.gl} laut Spielen`);
    if (isNum(s.diff) && a.dAll && s.diff !== a.d) err(`${g.name} ${s.p}: Differenz ${s.diff} laut Tabelle, ${a.d} laut Spielen`);
  });
  // Reihenfolge: nach Siegen, dann Legdifferenz (Gleichstand → tiebreak/Hinweis)
  const key = (p) => [agg[p].gw, agg[p].lw - agg[p].ll];
  for (let i = 1; i < names.length; i++) {
    const [w0, l0] = key(names[i - 1]), [w1, l1] = key(names[i]);
    if (w1 > w0 || (w1 === w0 && l1 > l0)) hint(`${g.name}: ${names[i]} steht hinter ${names[i - 1]}, hat aber mehr Siege/bessere Legdifferenz – Tiebreak/Diff prüfen`);
    if (w1 === w0 && l1 === l0 && !g.tiebreak) hint(`${g.name}: ${names[i - 1]} und ${names[i]} gleichauf (Siege und Legs) – Entscheidung über Differenz oder tiebreak?`);
  }
});

// --- Endrunde ↔ Platzierungen
const ko = t.knockout || [];
const win = (m) => (m.s1 > m.s2 ? m.p1 : m.p2), lose = (m) => (m.s1 > m.s2 ? m.p2 : m.p1);
const fin = ko.find((m) => m.round === 'Finale');
if (!fin) hint('Kein Finale in knockout');
else if (fin.p1) {
  if (win(fin) !== P[0]) err(`Finalsieger ${win(fin)} ≠ placements[0] ${P[0]}`);
  if (lose(fin) !== P[1]) err(`Finalverlierer ${lose(fin)} ≠ placements[1] ${P[1]}`);
}
[3, 5, 7].forEach((pl) => {
  const m = ko.find((x) => x.round === `Spiel um Platz ${pl}`);
  if (m && m.p1) {
    if (win(m) !== P[pl - 1]) err(`Spiel um Platz ${pl}: Sieger ${win(m)} ≠ placements[${pl - 1}] ${P[pl - 1]}`);
    if (lose(m) !== P[pl]) err(`Spiel um Platz ${pl}: Verlierer ${lose(m)} ≠ placements[${pl}] ${P[pl]}`);
  }
});
const hfs = ko.filter((m) => m.round === 'Halbfinale' && m.p1);
if (fin && fin.p1 && hfs.length === 2) {
  const w = hfs.map(win).sort().join(), f = [fin.p1, fin.p2].sort().join();
  if (w !== f) err(`Finalisten ${f} ≠ Halbfinalsieger ${w}`);
}

// --- Statistiken (Blatt 2) gegen Matches (Blatt 3)
const S = t.stats || [];
S.forEach((s) => { if (!inT(s.p)) err(`stats: ${s.p} nicht in placements`); });
P.forEach((p) => {
  const s = S.find((x) => x.p === p);
  if (!s) { if (S.length) hint(`stats: kein Eintrag für ${p}`); return; }
  const ms = allMatches.filter((m) => m.p1 === p || m.p2 === p).map((m) => (m.p1 === p
    ? { a: m.a1, n: m.n1, c: m.c1, sc: m.sc1 } : { a: m.a2, n: m.n2, c: m.c2, sc: m.sc2 }));
  if (!ms.length) return;
  if (ms.every((x) => isNum(x.a) && isNum(x.n))) {
    const pts = ms.reduce((t2, x) => t2 + x.a * x.n / 3, 0), darts = ms.reduce((t2, x) => t2 + x.n, 0);
    const avg = r2(pts * 3 / darts);
    if (isNum(s.avg) && Math.abs(avg - s.avg) > 0.05) hint(`${p}: Turnier-Ø ${s.avg} laut Bogen, ${avg} aus Matches (Website nimmt ${avg})`);
  }
  if (ms.every((x) => x.c)) {
    const hit = ms.reduce((t2, x) => t2 + Number(x.c.split('/')[0]), 0), att = ms.reduce((t2, x) => t2 + Number(x.c.split('/')[1]), 0);
    if (s.coAtt != null && (s.coHit !== hit || s.coAtt !== att)) err(`${p}: Checkout ${s.coHit}/${s.coAtt} in stats, Summe der Matches ${hit}/${att}`);
    if (s.coAtt == null) hint(`${p}: coHit/coAtt fehlt, Summe der Matches wäre ${hit}/${att}`);
  }
  if (ms.every((x) => Array.isArray(x.sc))) {
    const sum = [0, 1, 2, 3].map((i) => ms.reduce((t2, x) => t2 + x.sc[i], 0));
    ['s60', 's100', 's140', 's180'].forEach((k, i) => {
      if (isNum(s[k]) && s[k] !== sum[i]) err(`${p}: ${k} = ${s[k]} in stats, Summe der Matches ${sum[i]}`);
    });
    if (sum[3] > 0 && s.hs !== 180) err(`${p}: hat ${sum[3]}× 180 laut Matches, aber Highest Score ${s.hs}`);
  }
  if (isNum(s.minDarts) && s.minDarts < 9) err(`${p}: minDarts ${s.minDarts} < 9`);
  if (isNum(s.hco) && s.hco > 170) err(`${p}: Highest Checkout ${s.hco} > 170`);
  if (isNum(s.hs) && s.hs > 180) err(`${p}: Highest Score ${s.hs} > 180`);
  if (isNum(s.hco) && s.hco >= 100 && /Double Out/.test(t.mode) && !(t.events || []).some((e) => e.type === 'highfinish' && e.p === p && e.v === s.hco)) hint(`${p}: Highest Checkout ${s.hco} ≥ 100, aber kein highfinish-Event`);
  if (s.hs === 180 && !(t.events || []).some((e) => e.type === '180' && e.p === p)) hint(`${p}: 180 geworfen, aber kein 180-Event`);
});
(t.events || []).forEach((e) => { if (!inT(e.p)) err(`events: ${e.p} nicht in placements`); });
if (t.ballonDart && !inT(t.ballonDart)) hint(`ballonDart ${t.ballonDart} spielte nicht mit – gewollt?`);

// --- Format laut Teilnehmerzahl
const fmt = { 4: [4], 5: [5], 6: [3, 3], 7: [4, 3], 8: [4, 4] }[P.length];
if (!fmt) hint(`${P.length} Spieler – kein Standardformat (4–8), Word-Ergebnisdokument geht nicht`);
else if (t.groups && JSON.stringify(t.groups.map((g) => g.standings.length)) !== JSON.stringify(fmt)) hint(`Gruppengrößen ${t.groups.map((g) => g.standings.length)} ≠ Standardformat ${fmt}`);

console.log(`EA Masters ${t.nr} (${t.date}) · ${P.length} Spieler · ${allMatches.length} Matches`);
console.log(errors.length ? `\nFEHLER (${errors.length}):\n- ` + errors.join('\n- ') : '\nKeine Fehler.');
console.log(hints.length ? `\nHINWEISE (${hints.length}):\n- ` + hints.join('\n- ') : '\nKeine Hinweise.');
process.exit(errors.length ? 1 : 0);
