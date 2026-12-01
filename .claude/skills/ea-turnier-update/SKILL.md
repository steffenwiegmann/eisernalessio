---
name: ea-turnier-update
description: Nur für das Projekt Eisern Alessio (Website eisernalessio, EA Masters, js/data.js, Ordner dokumente/). Überträgt ein gespieltes EA-Masters-Turnier aus Fotos der per Hand ausgefüllten Spielbögen (Blatt 1 Turnierplan, Blatt 2 Statistik, Blatt 3 Autodarts-Protokoll) in die Website und erzeugt die Word-Ergebnisdokumente neu. Verwenden bei „Aktualisiere alles für das Turnier“, „trag EA Masters 5 ein“, „hier sind die Bögen vom Turnier“ o. ä. Aufruf z. B. /ea-turnier-update 5
---

# EA Masters: Turnier eintragen und alles aktualisieren

Argument: Turniernummer (z. B. `5`). Fehlt sie: höchste `nr` in `js/data.js` + 1 annehmen und kurz bestätigen lassen.
Eingabe: Fotos/Scans der ausgefüllten Bögen. Fehlen sie, danach fragen; ohne Fotos nicht raten.

Ziel: Der Nutzer lädt nur Fotos hoch. Alles andere erledigt dieser Ablauf. Rückfragen nur bei Unleserlichem, Widersprüchen und vor dem Push, und **gesammelt in einer Nachricht**, nicht einzeln.

Task-Liste (update_plan) mit den Schritten 1–8 führen.

## 0. Nur im richtigen Projekt

`js/data.js` mit `window.EA_DATA` und `CLAUDE.md` mit „Eisern Alessio“ müssen existieren, sonst abbrechen. `git status` muss sauber sein (sonst nachfragen) und `git pull` ausführen. `CLAUDE.md` lesen, denn dort stehen die aktuellen Regeln, die Cache-Version und die Datenhinweise.

## 1. Bögen auslesen

Jedes Foto mit Read ansehen und bei schlechter Lesbarkeit hineinzoomen bzw. den Ausschnitt genauer betrachten. Was steht wo:

**Blatt 1 – Turnierplan**
- Kopf: Datum, Spielort, Ausrichter, Gruppenspiele „Best of“. Den Modus nur übernehmen, wenn er von „501 · Double Out · Legmodus“ abweicht.
- Spielerliste der Gruppe(n) (A1, A2 … bzw. A–E bei einer Gruppe) → Zuordnung Code → Name
- Gruppenspiele in **gespielter Reihenfolge** (Nr. 1, 2, …): Paarung, Legs, Rest-Diff. (nur bei Best of 1), Ø
- Abschlusstabelle(n): Platz, Spieler, Siege, Legs, Diff.; ein ggf. eingetragenes Entscheidungsspiel
- Endrunde: Halbfinale, Platz 7/5/3, Finale mit Best of, Legs und Ø

**Blatt 2 – Ergebnisse/Statistik**
- Endplatzierung 1.–n. → `placements`
- Ehrungen: Turniersieger, Ballon-Dart-Sieger → `ballonDart`, nächster Ausrichter
- „Statistiken – Gesamtturnier“: Avg, Highest Score → `hs`, Checkout (Treffer/Versuche) → `coHit`/`coAtt`, Highest Checkout → `hco`, Minimum Darts → `minDarts`, 60+/100+/140+/180 → `s60`/`s100`/`s140`/`s180`
- „Besondere Momente“: 180er → `events` `{type:'180', p}`, Highfinishes ab 100 (nur Double Out) → `{type:'highfinish', p, v}`, 9-Darter → `{type:'9darter', p}`. Sonstiges (Anekdoten, Pannen) → `notes`. **Keine** Robin Hoods, **keine** Ausreden.

**Blatt 3 – Autodarts-Protokoll** (je Match und Spieler): Darts → `n1`/`n2`, Ø → `a1`/`a2`, Aufnahmen 60+/100+/140+/180 → `sc1`/`sc2` als `[60–99, 100–139, 140–179, 180]`. Checkouts je Match (`c1`/`c2` als `'Treffer/Versuche'`) stehen nur dort, wo sie notiert sind. Ohne Angabe weglassen und bei Bedarf über Autodarts holen (Schritt 3).

Spielernamen exakt wie in `players` schreiben (Katsche, Otter, Quaasus, Sweaty, Killernini, Hugo, Fynn, Samier, Reto). Eine abweichende Handschrift einem bekannten Namen zuordnen. Bei einem **wirklich neuen** Spieler nachfragen, ob er neu ist und wie er geschrieben wird.

Alles Unleserliche oder Widersprüchliche **sammeln**, nicht raten. Nach dem Auslesen dem Nutzer eine kompakte Übersicht zeigen (Platzierungen, Gruppentabellen, Endrunde, Statistik-Tabelle) und offene Punkte als **eine** Liste von Rückfragen stellen. Gibt es keine offenen Punkte, direkt weitermachen.

## 2. In js/data.js eintragen

Den letzten Turnierblock als Muster nehmen (Kommentar `/* --- <röm> */`, gleiche Feldreihenfolge und Ausrichtung) und am Ende von `tournaments` anfügen. Feldbeschreibung steht im Kopf von data.js.

- `nr`, `date: 'JJJJ-MM-TT'`, `host`, `venue`, `country`, `mode`, `placements`, `ballonDart`, optional `time: 'HH:MM'` (Start = erstes Turnierspiel, z. B. aus Autodarts)
- `groups[].standings` in Tabellenreihenfolge. Felder wie im Bogen: bei Best of 1 `legs` + `diff`, bei Best of > 1 `games` + `legs` (wie Masters IV). Ein Entscheidungsspiel kommt als `tiebreak` in die Gruppe.
- `groupMatches` in gespielter Reihenfolge, denn das Word-Dokument leitet daraus die Spielerplätze A1/A2 … ab. `d1` = Rest-Diff. aus Sicht von p1 (positiv, wenn p1 gewinnt), nur bei Best of 1.
- `knockout` in der Reihenfolge wie bei den bisherigen Turnieren: Halbfinale, Halbfinale, Spiel um Platz 7, Spiel um Platz 5, Spiel um Platz 3, Finale, jeweils mit `bo`. Rundennamen exakt: `'Halbfinale'`, `'Spiel um Platz 3'`, `'Spiel um Platz 5'`, `'Spiel um Platz 7'`, `'Finale'`.
- Matchwerte `a1/a2`, `n1/n2`, `sc1/sc2`, `c1/c2` (bei Single Out keine `c`)
- `stats` in Reihenfolge der Platzierung: `avg`, `hs`, `coHit/coAtt`, `hco`, `minDarts`, `s60…s180`. Avg und Aufnahmen berechnet die Website aus den Matches. Trotzdem die Summen eintragen, damit das Word-Dokument stimmt.
- `events`, `notes` (nur wenn es etwas gibt)
- **Neuer Spieler**: in `players` einen Eintrag mit allen leeren Steckbrief-Feldern anlegen (wie bei Reto) und in CLAUDE.md in die Spielerliste aufnehmen.
- **`nextTournament`**: Steht der Termin für das nächste Turnier fest, `{ date, time, venue, host }` setzen (host = Sieger laut Regel). Sonst `null`. Ein alter Eintrag, der dieses Turnier meinte, muss auf jeden Fall raus.

## 3. Optional: Autodarts-Abgleich

Wenn das Turnier mit Autodarts gespielt wurde (Blatt 3 ausgefüllt bzw. der Nutzer sagt es), fragen, ob der Skill **`/ea-autodarts-import <nr>`** zum Abgleich laufen soll. Er korrigiert Ablesefehler bei Ø, Darts und Aufnahmen und ergänzt Checkouts. Er ist empfohlen, aber nicht Pflicht. Läuft er, danach mit Schritt 4 weitermachen.

## 4. Kontrollrechnung

```
node "<skill>/check.js" js/data.js <nr>
```

Prüft Namen, Ergebnisse gegen Best of, Gruppentabellen (Legs/Games/Diff) gegen die Gruppenspiele, Reihenfolge der Tabelle, Endrunde gegen Platzierungen, Checkout- und Aufnahmen-Summen aus `stats` gegen die Matches, 180/Highfinish gegen `events`, Ausrichterregel und Format. Exit-Code 1 bedeutet Fehler.

- **FEHLER** klären. Ist eindeutig, welcher Wert falsch ist (z. B. Summe auf Blatt 2 verrechnet, aber alle Matchwerte konsistent), den richtigen Wert eintragen und die Korrektur merken. Sonst nachfragen.
- **HINWEISE** ansehen. Bekannte Ausnahmen (z. B. fehlende Legs wegen Serverproblemen) als `notes` festhalten.
- Alle Korrekturen gegenüber dem Bogen kurz unter „Datenhinweise“ in CLAUDE.md notieren (Stil wie bei Masters III/IV).

## 5. Cache-Version hochzählen

Aktuelle Version aus CLAUDE.md bzw. `grep -o "?v=[0-9]*" index.html` lesen. In **allen** HTML-Seiten mit `?v=` (die Weiterleitungen `eamastersi…iv.html` haben keine) und in CLAUDE.md („aktuell `?v=N`“) um 1 erhöhen:

```
sed -i "s/?v=N\b/?v=N+1/g" *.html   # N konkret einsetzen
```

Danach mit `grep -c "?v=N+1"` prüfen, dass jede Seite 3 Treffer hat.

Es sind **keine** neuen HTML-Dateien nötig. `turnier.html?nr=<nr>`, die Übersicht, Startseite, Statistiken, Ruhmeshalle und Spielerprofile aktualisieren sich selbst.

## 6. Word-Dokumente in dokumente/

```
cd dokumente/generator && node fill-word.js <nr> && node fill-word.js <nr-1>
```

- `<nr>` erzeugt das neue `dokumente/ergebnisse/EA-Masters-<röm>-Ergebnisse.docx`.
- `<nr-1>` wird neu erzeugt, weil das Vorturnier-Dokument unter „Nächster Ausrichter“ den `host` des neuen Turniers einträgt.
- Fehlt `node_modules`: erst `npm install` ausführen.
- Bei 9+ Spielern gibt es kein Format: Dokument überspringen und das sagen.
- Turnierplan-Vorlagen und Regelwerk bleiben unverändert (nur ändern, wenn sich Format oder Regeln geändert haben, siehe CLAUDE.md).
- Seitenzahl prüfen. Das neue Dokument muss genau **3 Seiten** haben (PowerShell, Word-COM):

```powershell
$w = New-Object -ComObject Word.Application; $w.Visible = $false
$d = $w.Documents.Open((Resolve-Path 'dokumente\ergebnisse\EA-Masters-<röm>-Ergebnisse.docx').Path, $false, $true)
$d.ComputeStatistics(2); $d.Close($false); $w.Quit()
```

Ist es nicht 3, `generate-word.js` anpassen (z. B. `gameRowH`, `momentLines`) und **nicht** die .docx von Hand ändern.

## 7. Im Browser prüfen

`preview_start` mit Name `eisern` (Port 8000), dann:
- `index.html`: Pokalhalter = neuer Sieger, letztes Turnier, Uhr bzw. Countdown, Ehrentafel
- `eamasters.html`: neues Turnier im Zeitstrahl
- `turnier.html?nr=<nr>`: Podium, Gruppen, Endrunde, Statistik, Momente
- `statistiken.html`, `ruhmeshalle.html` (Wanderpokal mit neuem Sieger, ggf. neuer Champion)
- `spieler.html?name=<X>` für Sieger und einen neuen Spieler
- `read_console_messages` (onlyErrors) auf jeder Seite muss leer sein. Einmal mit `resize_window` `mobile` prüfen (keine horizontale Scrollbar), danach `desktop`.
- Zum Schluss ein Screenshot der Turnierseite als Beleg

## 8. Commit und Push

- Zusammenfassung an den Nutzer: was eingetragen wurde (Sieger, Platzierungen, Ballon Dart, Highlights), welche Korrekturen gemacht wurden und welche Dateien sich geändert haben.
- Committen (`js/data.js`, alle HTML-Seiten, `CLAUDE.md`, `dokumente/ergebnisse/*.docx`), Message kurz auf Deutsch, z. B. `EA Masters V eingetragen`.
- **Pushen erst nach OK des Nutzers.** Der Push auf `main` geht nach 1–2 Minuten live. Nach dem Push den Link `https://steffenwiegmann.github.io/eisernalessio/turnier.html?nr=<nr>` nennen.

## Regeln

- Zahlen mit Punkt, Datum ISO. Die Anzeige erfolgt automatisch deutsch.
- Checkout-Treffer eines Matches = gewonnene Legs (bei Double Out). Weniger ist nur erlaubt, wenn Daten fehlen (dann `notes`).
- Turnier-Ø = Σ(Ø × Darts) ÷ Σ Darts. Aufnahmen-Summen = Summe der `sc` über alle Matches inkl. Tiebreak und Endrunde.
- Nichts erfinden: Ein unbekannter Wert wird weggelassen, die Website blendet ihn aus.
