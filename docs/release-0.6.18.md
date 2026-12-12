# PandasLcars 0.6.18 – Testkandidat

Designfreigabe 12.12.2026. Keine automatische Veröffentlichung; stabile 0.6.17 bleibt unverändert bis zur Geräteabnahme.

## Neue gemeinsame Arbeitsfläche

01 Tactical, 04 Web/Intelligence, 05 Data/SpaceX und 08 Earth Pulse verwenden denselben unveränderten äußeren LCARS-Rahmen. 08 ersetzt den alten Desktop-Start. Titelzusatz, aktive Menümarkierung und Arbeitsbereich wechseln ohne Neuladen, Popup oder Overlay. Escape führt zu Tactical. Externe Windows-/Web-Dienste und Detaildialoge behalten ihre bestehenden Funktionen; PANDA-Portal ist weiterhin über die explizite Taste in Intelligence erreichbar.

SpaceX behält die native Datenquelle, Startkalender, Countdown, offizielle Streams, Telemetrie, das freigegebene Titelbild und die Datenstatuszeile. Die allgemeine Wiener Uhr ist fest positioniert und berücksichtigt Europe/Vienna.

## Earth Pulse

Separater interaktiver Cesium-Globus mit lokalem Natural-Earth-Hintergrund; keine Echtzeit-Satellitenaufnahme. Live-Quellen: USGS [M2.5+ / letzter Tag](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson), NOAA SWPC [RTSW-Wind](https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json), [RTSW-Magnetfeld](https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json), [planetarer Kp](https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json). Die Quellen lieferten bei der Entwicklung HTTP 200 und CORS `*`. Alte NOAA Solar-Wind-Produkte lieferten 404; neue JSON-Objektfeeds verwenden aktive Datensätze mit Qualitätskennzeichen 0. Abruf nur bei sichtbarer Ansicht, alle 10 Minuten oder manuell; Quellzeitstempel in Wiener Ortszeit, Fehler und ältere Daten sichtbar. Keine erfundenen Messwerte; bei fehlenden Quellen bleibt die letzte bestätigte Anzeige mit Fehlerstatus erhalten. Erdbebenmarker sind keine Vorhersage; nicht als amtliches Warnsystem geeignet. Polarlicht, Vulkane, Waldbrände und Luftqualität sind noch nicht integriert und deshalb deaktiviert.

## PANDAs Intelligence

Lokaler Design-/Arbeitsbereich mit Entwürfen, Quellen, Projekten, MCP-Platzhaltern und Status; keine echte KI-Verbindung oder MCP-Ausführung, keine kostenpflichtigen Abrufe. Entwürfe bleiben in der laufenden Sitzung und werden nicht gesendet. PANDANUOVO-Portal bleibt ausdrücklich erreichbar.

## Abnahme

Entwicklungszweig `feature/0.6.18-unified-dashboard`. Tests für gemeinsame Navigation/kein Reload, feste Kopf- und Fußzeile, USGS/NOAA-Parser, Fehlerstatus, Entwurfserhalt und SpaceX-Regressionen. Windows-Build, Paketierung und Upgrade von 0.6.17 erfolgen über den bestehenden GitHub-Workflow. Kein Tag `v0.6.18` vor der Nutzerabnahme; keine Änderung des stabilen Updateangebots.

## Geräteabnahme-Korrekturen (12.12.2026)

- Inaktive interne Module 01, 04, 05, 08 gelb/orange; aktives Modul rot/rosa wie bisher 04, statt weißem Aktivrahmen. Tastaturfokus bleibt erkennbar. 04 heißt INTELLIGENCE; der Arbeitsbereich wurde nicht verändert.
- WARP/Schiffskachel sowie untere Rasterzeile gegen dynamische Inhalte fixiert. Test bei gefülltem Feed und Textwechsel; reale Geräteabnahme noch offen.
- SpaceX-Motiv wechselt mit der Kalenderauswahl. Launch Library 2 liefert das Bildobjekt mit Thumbnail/Bild-URL, Credit und ggf. Lizenzangabe; bevorzugt Missionsmotiv, sonst Raketentyp, sonst vorhandenes klar bezeichnetes NASA-Archivbild. Nur HTTPS-Bildhost der Quelle und sicherer lokaler Rückfall. Live-API-Abruf während Entwicklung lief in Timeout; Schema und Bildwechsel mit dokumentierter API und Fixtures geprüft; keine Garantie, dass jede Mission eigenes Bild besitzt.
- Earth Pulse rotiert bei sichtbarer globaler Ansicht automatisch; während Interaktion, Detailfenster oder Nahzoom pausiert. Erdbeben-/Vulkanpunkte anklickbar, kleine Info mit Quelle/Zeit, verschwindet bei Scrollen oder neuer Interaktion. Planet-Monitor-Kachel vergrößert den Globus im gemeinsamen Rahmen und zeigt eine helle lokale Natural-Earth-Tageskarte.
- Polarlicht: NOAA SWPC OVATION Prognose (`https://services.swpc.noaa.gov/json/ovation_aurora_latest.json`), HTTP 200/CORS * geprüft; transparenter Rasterlayer, Prognosezeit in Wiener Ortszeit und Fehlerstatus.
- Vulkane: USGS erhöhte Warnstufen und Koordinaten über `https://volcanoes.usgs.gov/hans-public/api/volcano/getElevatedVolcanoes` und `getUSVolcanoes`, HTTP 200/CORS * geprüft. Nur tatsächlich USGS-überwachte US-Vulkane mit erhöhter Warnstufe; keine globale Vollständigkeit. Smithsonian/USGS Global Volcanism Program bietet weltweiten Wochenbericht, war beim Abruf vorübergehend nicht erreichbar; weltweite Ergänzung bleibt offen. Keine erfundenen Marker. Waldbrand/Luftqualität bleiben deaktiviert.
- Lokale Parser-, UI-, Navigation-, WARP- und SpaceX-Bildwechseltests bestanden; Windows-Pipeline erneut erforderlich. Keine stabile Veröffentlichung vor Geräteabnahme.
