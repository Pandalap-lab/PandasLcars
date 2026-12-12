# PANDAs LCARS 0.6.19 — Testkandidat

Ausgangspunkt: abgenommenes v0.6.18 (76b2b677665a3d0ed2cb4e16ab0d317ab2fc48f1). Entwicklung ausschließlich auf feature/0.6.19-visual-data. Keine stabile Veröffentlichung vor Geräteabnahme.

## Umfang

- Alle zehn Menüzeilen: gleich große Ziffern, einheitlicher Schriftsatz. Federation Classic 2 / FederationClassic2 wird nur als lokal installierte Schrift verwendet. Unklarer Redistributionsstatus: keine fremde Schriftdatei im Paket. Die vorhandene eingebettete Schrift bleibt der Fallback. Bestehende Farben, native Menüpunkte und rot markierte interne Ansichten bleiben erhalten.
- Interne Ansichten 01/04/05/08 bleiben in einem stabilen LCARS-Rahmen. 350-ms-Wechselanimation nur der Inhaltsflächen, ohne Seitenreload, ohne Überlagerung; respektiert reduzierte Bewegung. Intelligence außer Versionsangabe unverändert.
- SpaceX: NASA Astronomy Picture of the Day statt missionsabhängigem Bild. Datum, Titel, Bildnachweis, Original-Link; tägliches Nachladen, spätere Veröffentlichung wird nachgeprüft. Video oder Ausfall: ausdrücklich beschriftetes NASA-Archiv-Ersatzbild. Keine neue Bilddatei im Paket. Startkalender, Countdown und Telemetrie bleiben unabhängig.
- Earth Pulse: Automatik setzt nach 3 Sekunden Bedienpause in der globalen Ansicht fort, sofern Drehung aktiv ist. Nahzoom bleibt zur Detailprüfung stabil; beim Herauszoomen oder CENTER setzt sie fort. Info öffnet sich bei Klick, schließt bei Bedienung/Scrollen bzw. nach 10 Sekunden.
- GeoSphere Austria: separate zuschaltbare FDSN-Textquelle für die vergangenen 24 Stunden, Alpenraum (45,5–49,5° N / 9–18° E). Abfrage nativ über feste HTTPS-Adresse wegen fehlendem Browser-CORS; 5-Minuten-Cache, 12-s-Timeout, 512-KiB-Limit. USGS bleibt weltweit M2,5+. Zeit-/Ortsnähe (120 s, 35 km) markiert mögliche doppelte Ereignisse mit beiden Quellen statt doppeltem Kartenpunkt; keine zusammenaddierte Statistik. Fehler kennzeichnet letzten Datenstand.
- NOAA OVATION: deutlichere Prognosefarben (Rasterwerte 5–19 grün, 20–39 hellgrün, 40–69 gelb, 70–100 rot; 0–4 ausgeblendet) und Legende. Keine simulierten Messwerte, keine amtliche Warnung.

## Quellen

- NASA APOD: https://science.nasa.gov/astronomy-picture-of-the-day/ — Schnittstelle https://science.nasa.gov/wp-json/wp/v2/apod-basic/?api_key=DEMO_KEY (offizieller neuer Endpoint; am 12.12.2026 HTTP 200 mit Tagesmotiv, Datum und Credit geprüft). Bildrechte bleiben beim jeweiligen Rechteinhaber.
- GeoSphere: https://geoweb.geosphere.at/fdsnws/event/1/query — offizieller FDSN-Dienst, format=text mit UTC-Start-/Endzeit (am 12.12.2026 echtes Textformat geprüft). Die regionale Filterung erfolgt lokal.
- NOAA: https://www.swpc.noaa.gov/products/aurora-30-minute-forecast
- Fontasy: FederationClassic2 ohne eindeutige Freigabe zur Weiterverteilung; kein Download oder Bundling.

## Abnahme

1. 0.6.18 → 0.6.19 installieren; gespeicherte Daten, Einstellungen, Updateanzeige prüfen.
2. Menü 01 bis 10: Ziffern, Lesbarkeit, Farben, aktiver roter Reiter; 01/04/05/08 mehrfach wechseln, kein springender Kopf/Fuß, kein Reload.
3. 05: NASA-Tagesbild, Datum, Titel, Bildrechte/Original-Link, Kalenderwahl ohne Bildwechsel. Bei Video/Ausfall nachvollziehbarer Ersatz; SpaceX-Countdown/Streams/Telemetrie.
4. 08: manuelles Drehen, Mausrad, Info-Popup, automatisches Fortsetzen nach Bedienpause, Nahzoom/Center, Planet Monitor groß/klein.
5. USGS und GeoSphere getrennt aktivierbar; regionale Liste und klickbare Marker mit Quelle, Zeit und Magnitude; keine doppelten Welt-Zählungen. Bei Ausfall letzter Stand explizit.
6. Polarlicht an/aus, farbige Legende, Forecast-Zeit; Vulkanebene und Sonnenwind/Kp. Tactical: WARP, ISS, Wetter, bestehende Funktionen.
7. Keine stabile Veröffentlichung, kein Main-Merge/Tag vor Pandas Geräteabnahme.

Windows-CI: Quell- und veröffentlichte UI-Tests, native Tests, Windows-x64, Installer, Portable-ZIP, SHA256SUMS, Installations-/Upgrade-Test gegen v0.6.18 und Deinstallation. Testfreigabe erst nach erfolgreichem vollständigem Lauf und vorhandenem Artefakt.
