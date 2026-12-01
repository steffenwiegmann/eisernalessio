// Im eingebauten Browser auf play.autodarts.com per javascript_tool ausführen (komplett, einmal pro Seitenaufruf).
// Liest nur mit, was die Autodarts-Seite selbst lädt – kein Token, keine eigenen API-Aufrufe.
//   listRows()                 → Match-IDs der aktuellen Match-Verlauf-Seite
//   await grab([ids])          → Stats je Match mitlesen und zusammenfassen
//   exportJson(nr, [[ids]])    → JSON für compare.js / patch.js (zweites Argument: zusammenzufassende Fragmente)
(() => {
  window.__ea = window.__ea || {};
  window.__sum = window.__sum || {};
  if (!window.__eaHooked) {
    const oo = XMLHttpRequest.prototype.open, os = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (m, u, ...r) { this.__u = String(u); return oo.call(this, m, u, ...r); };
    XMLHttpRequest.prototype.send = function (...a) {
      this.addEventListener('load', () => {
        try {
          const u = this.__u.split('?')[0];
          if (/\/as\/v0\/matches\/[0-9a-f-]+\/stats$/.test(u)) window.__ea[u] = this.responseType === 'json' ? this.response : JSON.parse(this.responseText);
        } catch (e) { /* ignorieren */ }
      });
      return os.apply(this, a);
    };
    window.__eaHooked = true;
  }

  // Zusammenfassung je Spieler: [legs, darts, punkte, coHit, coAtt, 60-99, 100-139, 140-169, 170-179, 180, highScore, highFinish, minDarts]
  window.__sumMatch = function (j) {
    const P = {}; j.players.forEach((p) => { P[p.id] = p.name; });
    const o = {}; j.players.forEach((p) => { o[p.name] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, null]; });
    for (const s of j.matchStats) {
      const v = o[P[s.playerId]];
      v[0] = s.legsWon; v[1] = s.dartsThrown; v[3] = s.checkoutsHit; v[4] = s.checkouts;
      v[5] = s.plus60; v[6] = s.plus100; v[7] = s.plus140; v[8] = s.plus170; v[9] = s.total180;
    }
    for (const g of j.games) {
      const darts = {};
      for (const t of g.turns) {
        const v = o[P[t.playerId]];
        darts[t.playerId] = (darts[t.playerId] || 0) + (t.throws || []).length;
        if (!t.busted) { v[2] += t.points; if (t.points > v[10]) v[10] = t.points; }
      }
      if (g.winnerPlayerId) {
        const v = o[P[g.winnerPlayerId]];
        const last = g.turns.filter((t) => t.playerId === g.winnerPlayerId && !t.busted).pop();
        if (last && last.score === 0 && last.points > v[11]) v[11] = last.points;
        const d = darts[g.winnerPlayerId];
        if (v[12] === null || d < v[12]) v[12] = d;
      }
    }
    return { id: j.id, t: j.finishedAt || j.createdAt, out: (j.settings || {}).outMode, p: o };
  };

  window.listRows = function () {
    const ids = [...new Set([...document.querySelectorAll('main a[href*="/history/matches/"]')].map((a) => a.getAttribute('href')))];
    return ids.map((h) => {
      const a = document.querySelector(`main a[href="${h}"]`);
      const row = a.closest('tr') || a.parentElement.parentElement;
      return h.split('/').pop() + ' | ' + row.innerText.replace(/\s+/g, ' ');
    });
  };

  window.grab = async function (ids) {
    for (const id of ids) {
      const key = 'https://api.autodarts.com/as/v0/matches/' + id + '/stats';
      if (!window.__ea[key]) {
        history.pushState({}, '', '/history/matches/' + id);
        window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
        for (let k = 0; k < 40 && !window.__ea[key]; k++) await new Promise((r) => setTimeout(r, 250));
      }
      if (window.__ea[key]) window.__sum[id] = window.__sumMatch(window.__ea[key]);
    }
    return { geladen: Object.keys(window.__sum).length, fehlend: ids.filter((id) => !window.__sum[id]) };
  };

  window.exportJson = function (nr, merge) {
    const matches = Object.values(window.__sum).sort((a, b) => (a.t < b.t ? -1 : 1));
    return JSON.stringify({ nr, merge: merge || [], matches });
  };
  return 'capture.js bereit';
})();
