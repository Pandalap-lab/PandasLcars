# LCARS 0.6.21: private Windows-Abnahme

**Nur in `LCARS-Test` installieren bzw. starten.** Das private Paket prüft das angemeldete Konto. Die normale Installation 0.6.20, der Updater-Kanal und der Norton-Schutz bleiben unverändert. Kein produktiver Notion-Zugang in diesem Paket.

| Prüfung | Abnahme / erwartetes Ergebnis |
| --- | --- |
| Integrität | Prüfsumme des Installers gegen SHA256SUMS prüfen; Version/Commit mit dem Prüfbericht vergleichen. Signaturstatus und allfälligen Norton-Hinweis notieren; Sicherheitswarnungen nicht umgehen. |
| Upgrade von exakt v0.6.20 | Nur im Testkonto: offiziellen 0.6.20-Installer gegen dessen Original-Prüfsumme verifizieren. Stabile Version öffnen und nur harmlose Testdaten benutzen: z. B. einen Schnelllink „Abnahme 0621“, eine vom Standard abweichende Anzeigeeinstellung. Werte vor dem Upgrade notieren. 0.6.21 darüber installieren, nicht vorher deinstallieren. Werte nach dem Upgrade und nach Neustart vergleichen. Keine produktiven Einstellungen oder Zugangsdaten kopieren. |
| 04 Intelligence | Im Testkonto mit bereits vorhandener befristeter Testanmeldung starten. Projektname, Status, aktueller nächster Schritt, Quelle und sichtbare Abrufzeit direkt mit Notion vergleichen. Frühere Screenshots belegen nicht die Aktualität des neuen Builds. |
| Fehler und Wiederanlauf | Offline und danach online: alter Projektinhalt darf im Fehlerzustand nicht als frisch stehen bleiben. Separat verweigerten, fehlenden und abgelaufenen Zugang nur mit isolierten Testmitteln prüfen; bestehende Staging-Zugangsdaten weder ersetzen noch global widerrufen. Nur tatsächlich im installierten Build ausgeführte Fälle als Geräteabnahme markieren. |
| 05 Mission Control | NASA-Bild unten links anklicken, vergrößerte Ansicht mit Titel und Quellenangabe prüfen, per Esc und Schaltfläche schließen. Kachel bleibt gleich groß; missionsbezogenes SpaceX-Bild bleibt getrennt. Prüfen, dass ein Ersatzbild als solches benannt bleibt. |
| 01/08 und Regression | Passive Mausbewegung stoppt Drehung nicht; nach Ziehen/Zoomen setzt sie wieder ein. 01/04/05/08 ohne Neuladen wechseln. Layout unverändert; ISS-, Wetter- und SpaceX-Ansichten öffnen. |
| Original-Updater | In der unveränderten 0.6.20 nur „UPDATES SUCHEN“ prüfen. Kein Installieren und keine 0.6.21 im Kanal erwartet. Ein erfolgreicher Download des späteren Releases kann erst nach ausdrücklicher Freigabe beurteilt werden. |

**Freigabe:** Erst nach Geräteabnahme und separater Zustimmung zum produktiven Notion-Anschluss und zur Veröffentlichung. Testergebnisse immer mit installierter Version und tatsächlicher Umgebung erfassen. Bei Problemen kein Rollout; stabile 0.6.20 und bestehender Updatekanal bleiben in Betrieb.

Zusaetzlicher Wetter-Abnahmepunkt: In 01 Tactical steht Regen direkt ueber Feuchte. Mit und ohne Regenwert pruefen; Wetterfeld, Schrift, Feldgroessen und Zeilenhoehe bleiben unveraendert.
