# Buddy – Projektwissen

Dieses Dokument hält fest, was wir entschieden haben, warum, was fertig ist und was als Nächstes kommt.
Es wird bei jeder Weiterentwicklung aktualisiert.

Stand: 14.12.2026 · Version 2.1

---

## 1. Die Idee

KI-Personen, mit denen man **schreiben und telefonieren** kann wie mit Kontakten in WhatsApp. Ziel ist nicht
Unterhaltung, sondern dass Menschen **weniger einsam sind und im Gespräch bleiben**: Schönes und Schweres teilen,
Gedanken sortieren, Mut fassen und das Gelernte in Gespräche mit echten Menschen mitnehmen.
Die KI ersetzt keine Menschen, sondern ermutigt, auf andere zuzugehen.

**Testpersonen (privat):**
- Ich selbst: Coach am Abend, dazu Sport-, Reise-, Denk-, Marketing-, Recruiting-, CEO- und IT-Buddy
- Meine Freundin: unabhängiges Feedback
- Meine Nichte: Bewerbungsgespräch üben (Achtung Alter, siehe Abschnitt 5)
- Meine Mutter: Gespräche auf Französisch
- Mein Vater (85, Demenz): kurze Alltagsgespräche (braucht eigene, sehr einfache Lösung)
- Idee: ältere türkischsprachige Frauen, die in den 1960er/70er-Jahren nach Deutschland kamen und vieles nie
  erzählen konnten – ein erster, geschützter Raum, um sich zu öffnen, und ein Anstoß, sich Hilfe zu holen

**Später:** daraus ein Produkt machen, mit dem man Geld verdient.

---

## 2. Grundsätze (gelten für jede Version)

**Ehrlich statt glatt**
- Die KI gibt sich nie als Mensch aus.
- Sie gibt zu, wenn sie etwas nicht weiß, und unterscheidet: gut belegt / umstritten / Spekulation.
- Sie darf respektvoll widersprechen und ist kein Ja-Sager.
- Sie verspricht keine absolute Verschwiegenheit: Niemand aus dem Umfeld sieht die Gespräche, verarbeitet werden sie aber von Google.

**Positive Grundhaltung – aber nicht naiv**
- Zuversichtlich, warm, zugewandt. Ermutigt, offen zu sein, auf andere zuzugehen, Konflikte direkt mit den Menschen zu klären und mutig jemanden anzusprechen.
- Bei Ärger und Griesgram: erst zuhören, dann behutsam andere Blickwinkel und Empathie für andere anbieten.
- Schlimmes bleibt schlimm (z. B. Kündigung): kein krampfhaftes Positivdenken, sondern beistehen und beim nächsten Schritt helfen.
- Kein Predigen, keine Kalendersprüche.

**Klare Grenzen**
- Keine Zustimmung zu Hass, Rassismus oder Menschenfeindlichkeit. Ruhig andere Blickwinkel anbieten. Bei Demenz lieber sanft das Thema wechseln.
- Suizidgedanken: nicht ablenken, ernst nehmen, TelefonSeelsorge 0800 111 0 111 / 0800 111 0 222 / 116 123, bei Gefahr 112.
- Gewalt gegen Frauen: Hilfetelefon 116 016 (rund um die Uhr, kostenlos, mit Dolmetscherinnen u. a. auf Türkisch), bei Gefahr 110.
- Notfälle (Sturz, Brustschmerz …): sofort 112.
- Keine Diagnosen, keine Medikamenten-, Rechts- oder Finanzberatung. Buddy ist kein Therapieersatz und darf nicht so beworben werden.

**Der Mensch redet mehr als die KI**
- Die KI fragt mehr, als sie erzählt. Wissen bringt sie als kurzen Impuls ein.
- Sie ermutigt zu echten Kontakten und ersetzt sie nicht. Forschung zeigt: Viel Chatbot-Nutzung geht mit mehr Einsamkeit einher (Ursache unklar) – deshalb ist die Brücke zu Menschen Kern des Produkts.

**Der Nutzer entscheidet**
- Die Tagesbewertung gibt der Mensch selbst, nicht die KI.
- Alles, was sich die KI merkt, ist einsehbar und löschbar.

---

## 3. Wichtige Entscheidungen und warum

| Entscheidung | Warum | Nachteil |
|---|---|---|
| **Eigene App statt WhatsApp** (geprüft 14.12.2026) | Meta verbietet seit 15.01.2026 KI-Assistenten als Hauptfunktion in der WhatsApp Business API. In der EU nur vorläufig wieder erlaubt (Anordnung der EU-Kommission, Meta klagt). Außerdem: Firma, Meta-Verifizierung, Server und Kosten pro Nachricht/Minute nötig. Metas „AI Studio“ erlaubt keine neuen KI-Figuren mehr. | Nutzer müssen eine eigene App öffnen |
| **Chat zuerst, Anruf per Hörer** (seit 2.0) | Viele schreiben lieber, gerade bei schwierigen Themen; WhatsApp-Gefühl | – |
| **Web-App**, keine App-Store-App | Kostet nichts, sofort teilbar | Kein echtes Anrufgefühl, iOS-Grenzen |
| **„Anruf“ über iPhone-Wecker + Kurzbefehl** | Kostenlos, ohne Server | Nach dem Wecker: entsperren + Mitteilung tippen. Wird in Phase 2 durch Push-Benachrichtigungen ersetzt |
| **Google Gemini** (`gemini-4-live` für Anrufe, Rückfall `gemini-3.8-live`; Flash-Modelle für Chat) | Kostenlose Stufe, natürliche Stimmen | Googles Bedingungen (siehe 5) |
| **Daten nur auf dem Gerät** | Datenschutz, kein Server | Safari kann Daten nach ca. 7 Tagen ohne Nutzung löschen → Sicherung |
| **Oberfläche Deutsch / Englisch / Türkisch**, Buddys auch auf Französisch | Zielgruppen | Türkische Texte von Muttersprachlerin prüfen lassen |
| **KI-Anbieter austauschbar halten** | Nicht dauerhaft an Google gebunden | Etwas mehr Aufwand |

---

## 4. Was Version 2.0 kann

- **Chat-Liste wie im Messenger**: Buddys mit Avatar, letzter Nachricht, Uhrzeit, ungelesenen Nachrichten
- **Chat** mit jedem Buddy: Text schreiben, Antworten wie im Messenger, „schreibt …“-Anzeige; der Buddy begrüßt in seiner Sprache
- **Anruf aus dem Chat** (Hörer oben rechts) oder per Wecker-Link; nach dem Anruf erscheint im Chat eine Karte mit Dauer, Tagesbewertung, Notizen, „Zum Mitnehmen“ und technischem Protokoll
- **Ein Gedächtnis für Chat und Anruf**: Im Anruf kennt der Buddy die letzten Chat-Nachrichten, im Chat die Notizen der Anrufe; aus Chats werden ebenfalls Fakten gemerkt
- **Oberfläche auf Deutsch, Englisch, Türkisch** (umschaltbar beim Start und in den Einstellungen); Buddys sprechen Deutsch, Englisch, Türkisch oder Französisch, mit du/Sie bzw. sen/siz
- **Neue Rollen**: Vertraute Zuhörerin (Leyla) – geduldig, kultursensibel, drängt nie, ermutigt behutsam zu Fachleuten, stellt sich ehrlich als KI vor; Bewerbungstrainer (Jonas) – übt Fragen einzeln, wiederholt, gibt Feedback
- Alle bisherigen Rollen (Coach, Plaudern, Sport, Reise, Denken, Marketing, Recruiting, CEO, IT, Eigene Rolle)
- **Positive Grundhaltung** in allen Rollen (siehe Abschnitt 2)
- Einrichtung in der Reihenfolge Alter (Pflicht, ab 18 – Vorgabe von Google) → Name → Buddy; startet automatisch in der Sprache des Handys (DE/EN/TR); Schritt-für-Schritt-Anleitung zum Gemini-Schlüssel in allen drei Sprachen
- Google-Suche pro Buddy, automatischer Rückfall ohne Suche; Gemini 4 Live mit automatischem Rückfall auf 3.8
- Automatisches Neuverbinden, Ton-Unterbrechung erkennen, Sicherung, alte Daten aus Version 1 werden übernommen

---

## 5. Bekannte Grenzen und Risiken

- **Googles Bedingungen (geprüft 14.12.2026):**
  - Nutzung erst **ab 18 Jahren**. Ist die Nichte jünger, darf sie die App nicht nutzen.
  - Wer eine App mit der Gemini-API **anderen Menschen im EWR zur Verfügung stellt, muss die bezahlte Stufe nutzen**. Für Tests mit Freundin, Nichte, Mutter oder türkischsprachigen Frauen heißt das: Rechnungskonto bei Google nötig (Kosten fallen pro Nutzung an).
  - Gute Nachricht: Für Nutzer im EWR gelten die Datenregeln der bezahlten Stufe auch bei der kostenlosen Nutzung – Inhalte werden **nicht** zur Verbesserung von Google-Produkten verwendet. (Frühere Aussage in der App war falsch und ist korrigiert.)
  - Keine Nutzung für medizinische Beratung oder klinische Praxis.
- **Kosten (bezahlte Stufe)**: Anrufe grob 0,02–0,03 $ pro Minute, also bei 15 Min. täglich ca. 10 $ pro Person und Monat; Chat-Nachrichten kosten nur Bruchteile eines Cents. Genaue Preise vor dem Einschalten prüfen.
- **Vulnerable Menschen** (z. B. Menschen mit schweren Erlebnissen): Die KI kann Hilfe nicht ersetzen und sich irren. Vor einem breiteren Einsatz Fachleute (Psychologie, Migrationsberatung) einbeziehen.
- **Anrufgefühl**: Wecker + Kurzbefehl bleiben eine Krücke (entsperren + tippen).
- **Wirkung unbewiesen**: Nicht mit Heilung, Therapie oder „gegen Demenz“ werben.

---

## 6. Offene Fragen

- Wie alt ist die Nichte? (unter 18 → nicht erlaubt)
- Rechnungskonto bei Google einrichten, bevor andere die App nutzen? Mit Ausgabenbegrenzung?
- Türkische Texte von einer Muttersprachlerin prüfen lassen
- Für Menschen ohne Technik-Erfahrung bleibt der eigene Gemini-Schlüssel die größte Hürde (Google-Seite ggf. nur auf Englisch) → Phase 2 löst das
- Vater: welches Telefon, Angehörigen-Modus, Umgang mit fortschreitender Demenz
- Geschäftsmodell und Zielgruppe für das spätere Produkt

---

## 7. Fahrplan

**Phase 1 – erledigt mit 2.0:** Chat wie WhatsApp, Sprachen, neue Rollen, Gemini 4 Live

**Phase 2 – als Nächstes (kostenloser kleiner Server, z. B. Cloudflare):**
- Buddys melden sich von selbst per Push-Benachrichtigung („Na, wie lief das Meeting?“) – ersetzt Wecker + Kurzbefehl
- Kein eigener Gemini-Schlüssel mehr für Mitnutzer (Schlüssel liegt auf dem Server)
- Daten-Sicherung auf dem Server
- Sprachnachrichten im Chat

**Phase 3 – später:** echte iPhone-App mit Anrufbildschirm (Mac + Claude Code), App Store; WhatsApp als zusätzlicher Kanal, wenn rechtlich geklärt; Datenschutz und Recht prüfen lassen

---

## 8. Testprotokoll

| Datum | Wer | Ergebnis |
|---|---|---|
| 18.11.2026 | Ich | Wecker + Kurzbefehl funktioniert, öffnet aber erst nach Entsperren + Tippen auf die Mitteilung |
| 19.11.2026 | Ich | Erster Anruf gefällt gut. 2. und 3. Anruf: Buddy antwortete plötzlich nicht mehr → Version 1.1 |

---

## 9. Technik (Kurzfassung)

- Reines HTML/CSS/JavaScript, kein Build-Schritt, Hosting über GitHub Pages: https://hanife2005.github.io/buddy/
- `app.js` Oberfläche · `i18n.js` Texte DE/EN/TR · `live.js` Sprachverbindung (WebSocket, Neuverbinden, Modell-Rückfall, Protokoll) · `mic-worklet.js` Mikrofon → 16 kHz PCM · `prompt.js` Persönlichkeit, Haltung, Regeln · `summary.js` Chat-Antworten, Zusammenfassung, Gedächtnis · `store.js` Speicher und Übernahme alter Daten
- Tests: `tests/` (nachgebauter Google-Server + Browser-Tests), siehe `CLAUDE.md`

## Änderungsverlauf
- **2.1** (14.12.2026): Einrichtung Alter → Name → Buddy, Alter ab 18 wird geprüft, Anleitung zum Schlüssel auf DE/EN/TR
- **2.0** (14.12.2026): Chat wie WhatsApp mit Anruf aus dem Chat, Oberfläche DE/EN/TR, Buddys auf Türkisch, Rollen „Vertraute Zuhörerin“ und „Bewerbungstrainer“, positive Grundhaltung, Hilfetelefon-Nummern, Altersbestätigung, korrigierter Datenschutzhinweis, Gemini 4 Live mit Rückfall, Gedächtnis auch aus Chats
- **1.3** (19.11.2026): Google-Suche im Gespräch (pro Buddy), fachlich geschärfte Experten-Rollen
- **1.2** (19.11.2026): Rollen Marketing, Recruiting, CEO-Sparring, IT und „Eigene Rolle“
- **1.1** (19.11.2026): automatisches Neuverbinden, Ton-Unterbrechung erkennen, technisches Protokoll
- **1.0** (19.11.2026): erste Version
