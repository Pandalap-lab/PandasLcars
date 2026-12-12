# PANDAs LCARS 0.6.20 – Testkandidat, Ziel: nächster stabiler Release

Auftrag vom 12.12.2026 nach Geräteabnahme von 0.6.19 (12 OK, 4 Fehler, 1 offen, Gesamturteil Freigegeben): 0.6.19 nicht separat veröffentlichen. Alle Korrekturen in 0.6.20 aufnehmen, intern prüfen, dann neuen Testkandidaten vorlegen. Öffentlicher Stand bleibt 0.6.18 bis zur ausdrücklichen erneuten Gerätefreigabe.

- 05 SpaceX: Missionsmotiv der gewählten Startkalender-Mission wie 0.6.18 (sicherer Launch-Library-Bildpfad, Quellen-/Bildnachweis, klarer Archiv-Fallback). NASA APOD ausschließlich in der unteren linken Mission-Control-Kachel (Datum, Titel, Credit, Original-Link), vom Missionsmotiv entkoppelt. API-/Bildfehler, Video und veralteter Stand explizit.
- 08 Earth Pulse: Tactical-Zoomsteuerung (PandaZoom, 500 m–35.000 km, begrenztes sanftes Mausrad, identische +/- Faktoren, Pinch/Right-Drag weiterhin nativ). Natural Earth offline global, OpenStreetMap-Detailkarte bei Nahzoom mit sanftem Übergang und Zoomstufen bis 19, Quellen-/Kartenstatus; keine künstlich hinzugefügten Details, keine Live-Satellitenbilder. Bildschirmauflösung/DPR wie Tactical. CENTER globale Erdansicht, WIEN Ortskarte; Fehlerstatus und lokaler Fallback bei Tile-Ausfall. Datenmarker bleiben auch im Nahzoom an der Oberfläche. Nahe/überlappende unabhängige Erdbeben- oder Vulkanmarker werden nach Bildschirmabstand ausgewählt; bei mehreren Treffern erscheinen einzeln anklickbare Ereignisse im Infofenster (mit erneutem 10-s-Timer).
- Erdrotation: automatischer Start, nach manueller Bedienung oder abgeschlossener Zoombewegung ca. 3 s Pause, bei Nahzoom keine störende Drehung; CENTER/Globalzoom setzt fort. Halb geöffnete oder unsichtbare Ansicht stoppt Bewegung, keine Seiten-Neuladung.
- Roadster: NASA/JPL-Horizons-Ephemeride statt Live-Telemetrie; 12.12.2026 19:00 MEZ gegen offizielle Referenz für dasselbe Modell geprüft (rund 8,3 m Differenz, nicht absolute Messgenauigkeit). Bewegung wird jede Minute neu berechnet; Modellweg pro Stunde und Aktualisierungszeit im Detailbereich verständlich anzeigen. Keine künstliche Zeitraffer-Liveposition.
- Norton: 0.6.19 Originalinstaller war nachweislich Authenticode NotSigned, SHA-256 stimmte. Konkrete Norton-Meldung und echter Geräte-Scan fehlen. Neue CI prüft exakte Paket-Hashes und meldet Signaturzustand separat; keine Umgehung von Norton/SmartScreen, keine unbefugte Signatur oder kostenpflichtiges Zertifikat. [Norton Herstellerprüfung](https://support.norton.com/sp/en/us/manage-my-account/current/solutions/v20250131135259243) bei konkretem Verdacht einer Fehlklassifizierung. [Microsoft Signaturoptionen](https://learn.microsoft.com/windows/apps/package-and-deploy/code-signing-options). Der Norton-Gerätepunkt ist separat offen und darf nicht als bestanden ausgewiesen werden.

## Interne Gates (vor Testpaket)

- 19 Node-Daten-/Source-Tests plus native .NET-Tests. Edge: SpaceX unabhängige Bildplätze, URL-Fallback, APOD-Video/Fehler und Bedienabläufe; Earth Pulse Mausrad-/Button-Zoom, echte Anforderung höherer Detail-Tiles, Fehlerzustand, CENTER, Wiederanlauf, Rückkehr, zwei absichtlich geografisch deckungsgleiche zeitlich getrennte USGS-/GeoSphere-Ereignisse einzeln auswählen; Roadster Zeitfortschritt/Positionswechsel; UI/ISS/Wetter/Navigation/Regressionssuite.
- Quelltests vor Windows-Build; erneute UI-Regression mit den tatsächlich gebauten Assets vor Installer-Erstellung.
- Installer/portable ZIP und SHA256SUMS; Integrität und Authenticode-Status als gesonderte CI-Evidenz. Installation und zweimaliges Upgrade von stabilem v0.6.18, zusätzlich Upgrade vom exakt getesteten Commit a963ae6 (0.6.19); persistente Einstellungen, Links und Schlüsseldatei unverändert, sichere Deinstallation im Test-Runner.
- Keine Veröffentlichung ohne bestätigten vollständigen Windows-CI-Lauf. Testpaket ausschließlich als Artefakt, unabhängig verifizieren, neue befüllbare Geräteabnahmecheckliste. Norton nur real prüfen, wenn verfügbar; keine Endgeräte-Abnahme behaupten.
- Testbereitschaft einmal über PANDA Notify melden; Providerannahme nicht mit Geräteempfang gleichsetzen.

## Geräteabnahme

1. Upgrade von 0.6.18 und/oder 0.6.19, Version 0.6.20, Norton-Meldung dokumentieren (Schutz aktiv lassen).
2. WARP-Anzeige, zehn Menüzeilen, aktive Farben, fließender Wechsel, fester Kopf/Fuß.
3. SpaceX: NASA-Bild exklusiv links unten, Start-/Missionsbild im Hauptbereich passend zum ausgewählten Kalender; Quellen, Ersatzbild, Countdown, Stream, Telemetrie.
4. Earth Pulse: automatische Drehung an/aus, globaler Wiederanlauf nach 3 s, Maus-/Button-/Touch-Zoom, Ortskartendetails bis zur Auflösung des Anbieters, Offline-Fallback, CENTER/WIEN, klickbare Marker und Info schließt.
5. USGS, GeoSphere Austria, NOAA Polarlicht und Geomagnetik, USGS Vulkanmeldungen; Planet Monitor groß/klein.
6. Tactical: Wetter, ISS, Sonnensystem/Roadster (Modellweg und Aktualisierungszeit), Ziel- und Donau-Anzeigen, Intelligence unverändert.
7. Neustart, Einstellungen, Update-Tasten; Gesamturteil. Keine stabile Veröffentlichung ohne ausdrückliche Gerätefreigabe.
