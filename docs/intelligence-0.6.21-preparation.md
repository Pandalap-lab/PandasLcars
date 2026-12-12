# LCARS 0.6.21 · Panda Intelligence: Freigabevorbereitung

## Ausgangspunkt
Stabil: v0.6.20 (0a3f429314123043b5d2a591543b9a3722635f24). 0.6.21 ist eine private Vorbereitung, kein Installer oder fertiger Release. 04 bleibt dieselbe Ansicht im selben Fenster. Nur Inhalte oder Verhalten bestehender Bedienelemente ändern, keine CSS-, Größen-, Form-, Rollout- oder Versionsänderung in diesem Vorbereitungsschritt. Die für 0.6.21 vorgemerkte vergrößerbare NASA-Kachel in 05 ist ein eigener SpaceX-Punkt.

## Anschlussreihenfolge und Datenfluss
1. Notion-Projektgedächtnis bleibt Quelle. Erst ein freigegebenes Projekt nur lesend mit Projekttitel, Stand, nächstem Schritt, sicherem Quellenlink und Abrufzeit; keine ganzen Seiten, Privatdokumente oder Anhänge. Prüfen, ob der geschützte PANDANUOVO-Worker bereits eine dafür geeignete kleine Projektion anbietet; falls nein, ist ein separater privater Staging-Endpunkt mit fest erlaubten Feldern und Projekt-IDs nötig. Kein neuer D1-Platz erforderlich.
2. Native LCARS-WebView2-Brücke statt Cloudflare-/Notion-Schlüssel im öffentlich gebündelten JavaScript. Festes Staging-Ziel, feste Lesemethoden, normaler Authentifizierungsweg mit Eigentümeranmeldung, keine Secrets oder Antworten in Logs, kein beliebiger Ziel-URL-Wert. Bei fehlender Verbindung klar zwischen Anmeldung erforderlich, Quelle offline, Daten veraltet und noch nie geladen unterscheiden. Authentifizierung aus der tatsächlichen Windows-App prüfen; eine bestehende Browsersitzung nicht voraussetzen.
3. Das zentrale MCP separat als optionalen Nur-Lese-Werkzeugkanal prüfen. Erst Projektstatus und Quellenstatus. Keine Schreibaktionen, keine freie Tool-Auswahl. Ein ChatGPT-Connector ist keine LCARS-Anbindung. Wiederanmeldung und Ablauf gesondert nachweisen; isolierter Turso-Pilot gehört nicht in den Startumfang. Notify ist Versand für den Statusbericht, keine Abhängigkeit der App.
4. Eine KI-Engine ist erst für echte Antworten auf freie Fragen nötig. Bis dahin lokale Entwürfe behalten. Vorschlag nach Freigabe: lokales Ollama als optionale Variante; Cloudflare Workers AI nur als gesonderter Gratis-Pilot mit Testdaten, geprüftem Datenfluss, begrenzten Eingaben und ohne automatischen kostenpflichtigen Fallback. Kein Gmail, Datei-Upload oder Webrecherche als Startabhängigkeit.

## Reihenfolge zur Freigabe
- [ ] Geschützte Quelle und Leserechte bestätigen. Eine echte, freigegebene Projektzeile in der Windows-App mit Quelle/Uhrzeit nachweisen, ohne geheime Daten in der Anwendung.
- [ ] Prüfen: 401/403, langsame Antwort, Quellenfehler, leere Liste, offline, veraltete Daten, Abbruch beim Ansichtswechsel. Kein stilles Senden von Entwürfen; beschränkte Ein- und Ausgabe; Text rein als Text rendern.
- [ ] 04 bei 1280×720 und 1920×1080 neben v0.6.20 vergleichen. Layout, Kacheln, Header, Footer und Navigation unverändert, auch bei langen Inhalten. Tactical, SpaceX, Earth Pulse und WARP regressionsprüfen.
- [ ] Windows-CI mit WebView2, Installer/Portable, SHA-256 und Upgrade ab 0.6.20 einschließlich Einstellungen und Schlüsselbestand. Interne Prüfung zuerst, dann separates Testartefakt und persönliche Abnahme.
- [ ] Erst nach ausdrücklicher Freigabe exakten geprüften Commit über bestehendes GitHub-Release/UPDATES SUCHEN veröffentlichen. Kein separater Updater. Bei Störung Veröffentlichung stoppen oder nächsten korrigierten Patch herausgeben; 0.6.20-Installationspaket als Rückfall lokal verfügbar halten.

## Verifizierter Vorbereitungsstand · 12.12.2026
- GitHub-Stable v0.6.20: Windows- und Release-Job erfolgreich; Latest-API führt Installer, Portable ZIP und SHA256SUMS. Kein 0.6.21-Tag/-Zweig am öffentlichen Remote zum Prüfzeitpunkt.
- Notion für diese Planung erreichbar. Zentrales MCP-Projektregister bei separatem Connector-Aufruf nicht autorisiert; keine neue Anmeldung ausgelöst. PANDANUOVO ist geschützt (302 ohne Anmeldung); geprüfter Portal-Quellstand enthält keinen dedizierten lesenden Projekt-Feed. /sync (POST) ist ein anderer Zweck; nicht verwenden.
- 19/19 Node-Quell-/Datenprüfungen und neuer Chromium-Vergleich (1280×720 und 1920×1080) bestanden. Panel- und Button-Geometrie/Form gegen 0.6.20 identisch; sichtbarer lokaler Modus, Planvorlage, Überschreibschutz, Löschen, Ansichtswechsel und kein Senden des Entwurfs geprüft. Test läuft mit `node PandaLcarsTactical.Tests/intelligence-preparation.test.cjs`; Basiscommit 0a3f429 muss lokal verfügbar sein. Optional PLAYWRIGHT_MODULE und PANDA_CHROMIUM setzen.
- Kein neuer Windows-/WebView2-/Installer-Lauf, keine Geräteabnahme und keine Verbindung zu echtem Projekt- oder KI-Backend behaupten.
