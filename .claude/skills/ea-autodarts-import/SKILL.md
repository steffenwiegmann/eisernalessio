---
name: ea-autodarts-import
description: Nur für das Projekt Eisern Alessio (Website eisernalessio, EA Masters, js/data.js). Liest die Turnierspiele eines EA-Masters-Turniers aus dem Autodarts-Konto aus, gleicht Averages, Darts, Checkouts und Aufnahmen (60+/100+/140+/180) mit js/data.js ab und trägt sie nach Freigabe ein. Verwenden, wenn ein Turnier mit Autodarts getrackt wurde oder Autodarts-Werte geprüft werden sollen. Aufruf z. B. /ea-autodarts-import 5
---

# EA Masters: Autodarts-Import

Argument: Turniernummer (z. B. `5`). Fehlt sie, das neueste Turnier in `js/data.js` nehmen und nachfragen.

## 0. Nur im richtigen Projekt

Prüfen, dass das Arbeitsverzeichnis das Eisern-Alessio-Projekt ist: `js/data.js` mit `window.EA_DATA` und `CLAUDE.md` mit „Eisern Alessio“ existieren. Sonst **abbrechen** und sagen, dass dieser Skill nur für das eisernalessio-Projekt gedacht ist.

## 1. Turnier aus data.js holen

Datum, Teilnehmer, Gruppenspiele und Endrunde des Turniers lesen. Zur Spielerzuordnung die Autodarts-Namen kennen: Autodarts schreibt Namen klein, Katsche heißt dort `katsche1709` (Zuordnung steht in `ALIAS` in `compare.js`; neue Spitznamen dort ergänzen).

## 2. Autodarts im eingebauten Browser öffnen

- `https://play.autodarts.com/statistics/match-history?page=1` öffnen (Stats → Match-Verlauf).
- Ist niemand angemeldet: Nutzer bitten, sich **selbst** im Browser-Fenster anzumelden. Nie Zugangsdaten eingeben.
- Seiten laden langsam: nach `navigate` ca. 3 s warten, bevor gelesen wird.

## 3. Turnierspiele finden

- Mit `?page=N` blättern, bis das Turnierdatum erscheint (10 Matches pro Seite, neueste zuerst).
- Auf jeder Seite des Turniertags `capture.js` → `listRows()` ausführen: liefert Match-ID, Spieler und Legs.
- **Aussortieren**, was nicht zum Turnier gehört:
  - Einwerf-Legs vor dem ersten Gruppenspiel (z. B. einzelne 1:0-Legs am Anfang)
  - Spaßspiele nach dem letzten Endrundenspiel (Finale / Platz 3)
  - Kriterium: Paarungen und Ergebnisse müssen zu `groupMatches`, `tiebreak` und `knockout` in data.js passen.
- Sonderfall: Ein Match kann wegen Serverproblemen in mehrere Autodarts-Matches zerfallen (z. B. HF Fynn–Hugo in Masters IV als drei 1-Leg-Matches). Diese IDs später unter `merge` zusammenfassen.
- Bei Single-Leg-Gruppenphasen (Masters III) entspricht jedes Leg einem Autodarts-Match.
- **Liste der Turnierspiele (Uhrzeit, Paarung, Ergebnis) und der aussortierten Spiele dem Nutzer zeigen und bestätigen lassen.**

## 4. Statistiken mitlesen

`capture.js` komplett per `javascript_tool` auf einer Autodarts-Match-Seite ausführen (installiert Mitleser und Funktionen), dann `await grab([...ids])` in Blöcken von ca. 12 IDs. Die Seite navigiert dabei selbst intern zu jedem Match; die Antwort von `api.autodarts.com/as/v0/matches/<id>/stats` wird mitgelesen und zusammengefasst. **Kein Token anfassen, keine eigenen API-Aufrufe.**

Danach `exportJson(nr, mergeGroups)` ausführen und das Ergebnis als `ad-<nr>.json` in den Scratchpad schreiben. Format siehe Kopf von `compare.js`.

## 5. Abgleichen

```
node "<skill>/compare.js" js/data.js "<scratchpad>/ad-<nr>.json"
```

Zeigt pro Match Ø, Darts, Checkouts und Abweichungen zu data.js sowie pro Spieler Turnier-Ø, Darts, Checkout-Quote, High Score, Highest Finish, Shortest Leg und Aufnahmen. Dem Nutzer **alle Abweichungen** in einer Tabelle berichten (Website-Wert → Autodarts-Wert, vermutete Ursache: Zahlendreher, Rundung, Summenfehler).

## 6. Eintragen – erst nach Freigabe

```
node "<skill>/patch.js" js/data.js "<scratchpad>/ad-<nr>.json"
```

Setzt in jeder Match-Zeile des Turniers `a1/a2`, `n1/n2`, `sc1/sc2`, bei Double Out `c1/c2`, und korrigiert `d1`. Danach von Hand (Edit):
- `stats` des Turniers: `avg`, `coHit/coAtt`, `s60/s100/s140/s180` aus der Ausgabe von compare.js (avg und Aufnahmen berechnet die Website ohnehin aus den Matches, trotzdem eintragen).
- Gruppen-`diff`, falls sich `d1` geändert hat (Summe der d1 je Spieler).
- Korrekturen kurz unter „Datenhinweise“ in CLAUDE.md notieren.

## Regeln

- Aufnahmen in Bereichen wie Autodarts: `[60–99, 100–139, 140–179, 180]`; Autodarts' 170+ zählt zu 140+.
- Turnier-Ø = Summe Punkte × 3 ÷ Summe Darts (Punkte je Match sind ganzzahlig).
- Single Out (`mode` enthält „Single Out“): keine `c1/c2` eintragen.
- Danach wie in CLAUDE.md beschrieben: Cache-Version `?v=N` in allen HTML-Seiten hochzählen, im Browser prüfen, `cd dokumente/generator && node fill-word.js <nr>`, Seitenzahl prüfen, committen und pushen.
