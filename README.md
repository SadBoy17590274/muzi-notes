# Muzi Notes

Eine ruhige, ablenkungsfreie Notizen-App für Windows – als installierbare Web-App (PWA) gebaut, ohne Login, ohne Cloud-Zwang und ohne Build-Abhängigkeiten.

**Live öffnen:** https://sadboy17590274.github.io/muzi-notes/

---

## Was Muzi Notes kann

- **Floating Sidebar** mit Marke, Suche, „Neue Notiz“, Inbox, Heute, allen Notizen, angehefteten Notizen und Tags
- **Runde, schwebende Notizliste** mit Titel, Vorschau, Tags, Datum und Pin-Markierung
- **Fokussierter Editor** mit Titel, Formatierungswerkzeug, Tags und autarker lokaler Speicherung
  - Fett, Kursiv, Unterstrichen, Durchgestrichen
  - Überschrift, Aufzählung, nummerierte Liste, Zitat, Codeblock
  - Formatierung entfernen
  - Klartext-Einfügen aus der Zwischenablage (fremdes HTML wird nicht übernommen)
- **Fokusmodus:** blendet Sidebar und Notizliste aus; erneuter Klick oder `Esc` holt sie zurück
- **Sidebar einklappen:** über den kleinen Pfeil oben in der Sidebar; über das Menü-Symbol in der Notizliste wieder einblendbar
- **Lokaler Speicher:** Notizen, Tags, Pins, Ansicht und Einstellungen bleiben im `localStorage` des Browsers
- **Sicherung:** JSON-Export und -Import über die Einstellungen; der API-Key wird nie exportiert
- **Muzi AI:** schwebende Kugel unten rechts mit animiertem Farbverlauf, Hover-Glow und schwebendem Chat-Overlay
  - Schnellaktionen für die aktuelle Notiz: **Zusammenfassen**, **Stichpunkte**, **Text glätten**
  - Freies Eingabefeld mit Gesprächsverlauf pro Notiz (nur für die laufende Sitzung)
  - Antworten lassen sich kopieren oder direkt an die geöffnete Notiz anhängen
  - Modell: **DeepSeek 4.1 Flash (1214)** über den OpenAI-kompatiblen DeepSeek-Endpunkt
- **Einstellungen:** API-Key, Modell/Provider, Speicherstatistik, Export, Import, Zurücksetzen
- **PWA / Offline-Shell:** Manifest, App-Icons und Service Worker; die Oberfläche startet auch ohne Netz. Lediglich KI-Anfragen brauchen Internet und einen API-Key.
- **Auto-Updater:** prüft automatisch auf neue Versionen, lädt sie im Hintergrund herunter und meldet sie mit einem Update-Hinweis. Mit „Jetzt aktualisieren“ werden ausstehende Notizen gespeichert und die neue Version geladen.

## Design

- Tiefes Anthrazit, weiche Grüns als ruhiger Akzent, feine Konturen und viel Luft
- Durchgehend abgerundete Panels, Karten, Eingabefelder, Tooltips und Overlays
- Schwebende, voneinander getrennte Panels mit weichem Schatten und dezentem Blur
- Serifen-Lesefläche für längere Gedanken, klare Sans-Typografie für Navigation und Bedienung
- Sanfte Übergänge; `prefers-reduced-motion` wird berücksichtigt

## KI verbinden

1. Öffne **Einstellungen** unten in der Sidebar.
2. Trage deinen DeepSeek-API-Key ein (`sk-…`). Ein Key ist auf <https://platform.deepseek.com/> erhältlich.
3. Speichere. Der Key wird lokal gespeichert und nur als `Authorization: Bearer …` an die konfigurierte API geschickt.
4. Öffne die **Muzi-AI-Kugel** unten rechts. Bei der ersten Anfrage werden Notiztitel, Tags und Notiztext an DeepSeek übermittelt – nur wenn du tatsächlich eine KI-Aktion sendest. Notizen selbst verlassen das Gerät nicht.

**Standardwerte**

| Feld | Wert |
| --- | --- |
| Anzeigename | DeepSeek 4.1 Flash (1214) |
| Modell-ID | `deepseek-flash` |
| API-Basis-URL | `https://api.deepseek.com` |
| Endpunkt | `/chat/completions` (OpenAI-Format) |

Laut den offiziellen DeepSeek-API-Dokumenten wird `deepseek-flash` derzeit von DeepSeek-V4.1-Flash-1214 bedient. Der Denkmodus wird für die Notiz-Aktionen deaktiviert, damit Antworten schnell und knapp zurückkommen. Basis-URL und Modell-ID lassen sich in den Einstellungen unter „Provider & Modell anpassen“ ändern. Die gesamte API-Logik steckt in `src/ai/` und ist nicht mit der Oberfläche verwoben.

> Hinweis: API-Keys im Browser-`localStorage` sind vor anderem JavaScript auf derselben Origin nicht kryptografisch geschützt. Nutze die App daher auf einem vertrauenswürdigen Gerät und einer vertrauenswürdigen Bereitstellung. Der Key wird nicht an einen eigenen Server gesendet.

## Tastenkürzel

| Kürzel | Aktion |
| --- | --- |
| `Strg + N` | Neue Notiz |
| `Strg + F` | Suche fokussieren |
| `Strg + S` | Ausstehende Änderung sofort lokal sichern |
| `Strg + Umschalt + F` | Fokusmodus umschalten |
| `Esc` | Dialog/KI schließen, Suche leeren, Tag-Eingabe schließen oder Fokusmodus beenden |
| `Strg + B / I / U` | Fett / Kursiv / Unterstrichen im Editor |
| `Enter` im Titel | In den Notiztext wechseln |
| `Enter` in der KI-Eingabe | Nachricht senden (`Umschalt + Enter` für Zeilenumbruch) |

## Lokal starten

Die App besteht aus statischen Dateien und benötigt keinen Build. Wegen der ES-Module muss sie über HTTP ausgeliefert werden; ein Doppelklick auf `index.html` funktioniert in Chromium-basierten Browsern nicht zuverlässig.

```powershell
# im Projektordner
python -m http.server 4173
# dann öffnen: http://localhost:4173/
```

Jeder andere statische Server (z. B. `npx serve`, Live Server in VS Code) funktioniert ebenso. Bei lokalem Host kann die direkte DeepSeek-Anfrage an einer CORS-Richtlinie scheitern; die veröffentlichte GitHub-Pages-Adresse ist dafür freigegeben (Stand der Erstellung).

### Als Windows-App installieren

In **Microsoft Edge** die Live-Adresse öffnen → Menü `…` → **Apps** → **Diese Site als App installieren**. In **Google Chrome** erscheint in der Adressleiste ein Installieren-Symbol bzw. `…` → **Muzi Notes installieren**. Danach startet Muzi Notes in einem eigenen Fenster und ist im Startmenü verfügbar. Der lokale Speicher hängt am Browserprofil.

## Automatische Updates

Muzi Notes wird über GitHub Pages ausgeliefert. Der Service Worker lädt eine neue App-Version im Hintergrund herunter. Sobald sie bereit ist, erscheint oben ein schwebender Hinweis **„Neue Version verfügbar“**:

- **Jetzt aktualisieren** speichert zuerst alle ausstehenden Notizänderungen, übernimmt den neuen Service Worker und lädt die App neu.
- **Später** blendet den Hinweis für diese Sitzung aus. Die neue Version wird beim nächsten Neuladen automatisch aktiv.
- In den **Einstellungen** gibt es unter **App-Update** den aktuellen Versionsstand, die Versionshinweise, den Zeitpunkt der letzten Prüfung und den Button **Nach Updates suchen**.

Gesucht wird automatisch beim Start, alle 30 Minuten, beim Online-Gehen und wenn Muzi Notes wieder sichtbar wird (höchstens einmal alle fünf Minuten). Der Updater ist als eigene Klasse in `src/updater.js` gekapselt; die Oberfläche in `src/app.js` reagiert nur auf seinen Status.

### Update veröffentlichen

Für eine neue Version werden drei Stellen gemeinsam gepflegt:

1. `APP_VERSION` in `src/config.js`
2. `version` und `notes` in `version.json`
3. `CACHE_NAME` in `sw.js` (z. B. `muzi-notes-shell-v1.2.0`)

Anschließend auf `main` pushen. GitHub Pages stellt die Dateien aus; der neue Service Worker installiert die geänderte App-Shell im Hintergrund und die App zeigt den Update-Hinweis. Der Inhalt von `version.json` wird bewusst nie aus dem App-Shell-Cache beantwortet. Ein Update bleibt auch dann sicher, wenn gerade eine Notiz bearbeitet wird: vor dem Neuladen läuft immer der lokale Speichervorgang.

> **Einmaliger Wechsel von 1.0.0:** Die erste Fassung kannte den Updater noch nicht. Der neue Service Worker übernimmt deshalb nach der Veröffentlichung von 1.1.0 die Kontrolle und lädt bereits geöffnete Fenster einmal automatisch neu. Falls dein Browser diese automatische Fenster-Navigation einschränkt, lade Muzi Notes einmal manuell neu (oder schließe das Fenster und öffne es erneut). Ab 1.1.0 wird der Update-Hinweis automatisch angezeigt.

## Datenschutz & lokale Daten

- Keine Anmeldung, kein Server-Backend, keine Telemetrie, keine Synchronisation.
- Gespeichert werden: Notizen (`muzi-notes:v1:notes`), Einstellungen inklusive API-Key (`muzi-notes:v1:settings`) und Ansicht/Sidebar-Zustand (`muzi-notes:v1:ui`) – alles im `localStorage` dieser Origin.
- **Sicherung exportieren** erstellt eine JSON-Datei der Notizen und der Provider-Einstellungen (Basis-URL, Modell-ID) – ohne API-Key.
- **Sicherung importieren** führt Notizen zusammen: vorhandene IDs werden nur überschrieben, wenn die importierte Fassung neuer ist; andere Notizen bleiben erhalten.
- **Lokale Daten löschen** entfernt alle Notizen, Einstellungen und den API-Key und legt die Begrüßungsnotiz neu an.
- Der Service Worker beschleunigt und erlaubt Offline-Nutzung der Oberfläche. KI-Antworten werden nicht im Service-Worker-Cache gespeichert.

## Aufbau

```text
muzi-notes/
├─ index.html                 Markup der Oberfläche
├─ styles.css                 Designsystem, Layout, Animationen
├─ manifest.webmanifest       PWA-Metadaten und Icons
├─ sw.js                      Service Worker (App-Shell)
├─ version.json               veröffentlichter Versionsstand und Release-Hinweise
├─ assets/                    Favicon und PNG-App-Icons
└─ src/
   ├─ app.js                  UI-Zustand, Events, Verdrahtung
   ├─ config.js               Konstanten, Ansichtstexte, Prompts, Begrüßungsnotiz
   ├─ updater.js              Update-Beobachtung, Statusmeldungen, kontrolliertes Neuladen
   ├─ store.js                Repository: Notizen, Settings, UI, Backup, Import
   ├─ utils.js                Text-, Datums-, Tag- und Sanitize-Helfer
   ├─ icons.js                Inline-SVG-Set
   └─ ai/
      ├─ deepseek.js          austauschbarer Chat-Provider, Fehlerbehandlung
      └─ assistant.js         Notizkontext, System-Prompts, Schnellaktionen
```

**Entscheidung zur KI-Schicht:** `app.js` kennt nur `MuziAssistant` mit den Methoden `runQuickAction()` und `chat()`. Diese bauen die Prompts und den Notizkontext; `DeepSeekProvider` kapselt ausschließlich den HTTP-Aufruf. Ein anderer OpenAI-kompatibler Anbieter kann über die Einstellungen genutzt werden; ein gänzlich anderer Provider lässt sich als weitere Datei unter `src/ai/` ergänzen, ohne die UI anzufassen.

**Entscheidung zum Editor:** Der Inhalt ist ein `contenteditable`-Bereich mit einfühlsamer Formatierungswerkzeugleiste. Eingefügter Fremdinhalt wird als Klartext übernommen; vor dem Laden und Speichern läuft `sanitizeHtml()` und erlaubt nur unschädliche Format-Tags. Notizen werden als einfaches HTML samt abgeleitetem Klartext gespeichert.

## Browser

Für Version 1.1.0 wurde die App für aktuelle Chromium-Browser (Microsoft Edge, Google Chrome) auf Windows ausgelegt. Sie verwendet ES-Module, `contenteditable`, `execCommand` für die Basisformatierung und `localStorage`. Moderne Firefox-Versionen sollten ebenfalls funktionieren; Safari wurde nicht berücksichtigt.

## Version

`1.1.0` – Auto-Updater mit automatischer Prüfung, Update-Hinweis und manueller Prüfung in den Einstellungen.

`1.0.0` – erste Ausgabe von Muzi Notes.
