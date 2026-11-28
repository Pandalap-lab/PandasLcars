# PandasLcars 0.6.17 – Ruhige SpaceX-Uhr und freigegebener Schriftzug

## Änderungen in 05 DATA · SpaceX

- **Ortsfeste Wiener Uhr:** Ziffern und Doppelpunkte erhalten feste Plätze. Die verwendete Oswald-Schrift besitzt unterschiedlich breite Ziffern und keine Unterstützung für tabellarische Ziffern; feste Zeichenfelder verhindern deshalb das sichtbare Wandern bei einem Zahlenwechsel. Die Uhr zeigt weiterhin die aktuelle Zeit für Europe/Vienna einschließlich Sommer- und Winterzeit.
- **Freigegebener Schriftzug:** Die von Panda ausdrücklich bestätigte Fassung „SPACEX / MISSION CONTROL“ mit geschwungenem X und orange/violettem LCARS-Rahmen wird lokal mitgeliefert. Die freigegebene Bilddatei bleibt unverändert; ihre Darstellung wird in den vorhandenen Header eingepasst. [Vorlage und Integrität](design/spacex-title-source.md).
- **Datenstatus unten links:** Die vollständige Statuszeile „Startplanung aktuell · Stand … · Wien“ mit Statuspunkt steht unten links im Board. Zeitstempel, Ladezustand, veraltete Daten und Quellenfehler bleiben dynamisch und lesbar.

Startkalender, zehn Missionsplätze, Countdown, Missionsauswahl, offizielle Streams und echte Starship-Telemetrie verwenden die bestehenden Datenfunktionen. Der gestalterische Umfang bleibt auf das SpaceX-Board begrenzt.

## Bedienung und Update

Update wie bisher: **UPDATES SUCHEN → 77852 · UPDATE LADEN → Installation bestätigen**.

Anschließend öffnet **05 DATA · SpaceX** das aktualisierte Board. **ZURÜCK** oder Escape führt zum Dashboard zurück. Der Datenzeitstempel unten links bezeichnet den Stand der Startplanung; die Uhr oben rechts zeigt die aktuelle Wiener Uhrzeit.

## Prüfung vor Veröffentlichung

Die Edge-Vorschau prüft die tatsächlichen Positionen der Uhrzeichen über Sekunden-, Minuten- und Stundenwechsel, einschließlich Sommer-/Winterzeit. Das freigegebene Titelbild muss aus den lokal mitgelieferten Dateien geladen werden. Statuszeile, Quellenausfälle, vier Fenstergrößen und zehn vollständig sichtbare Kalenderzeilen bei **1280 × 720** bleiben Teil der Oberflächenprüfung.

Der vollständige Windows-Prüflauf umfasst die bestehenden Kern- und Sicherheitstests, Oberfläche vor und nach dem Build, Installer und portable ZIP sowie Installation, zweimaliges Upgrade von **0.6.16**, Datenerhalt und Deinstallation. Veröffentlichung erfolgt erst nach erfolgreichem Abschluss aller Gates auf genau dem geprüften Commit.

Release-Dateien: **PandasLcars-Setup.exe**, **PandasLcars-Windows-x64.zip** und **SHA256SUMS.txt**. Der bestehende Updater prüft Version und SHA-256; eine bereits installierte 0.6.17 wird nicht erneut angeboten.

Die bestehenden [Datenquellen und fachlichen Grenzen aus 0.6.15](release-0.6.15.md) gelten weiterhin.
