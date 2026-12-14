# Daten aus Version 1 (Stand Nov. 2026) müssen in Version 2 erhalten bleiben.
import json, time
from playwright.sync_api import sync_playwright, expect
from hilfe import *

jetzt = int(time.time() * 1000)
alt = {
    "version": 1,
    "nutzer": {"name": "Hanife", "alter": "45", "tempo": "normal", "hoeren": "gut"},
    "buddies": [
        {"id": "abc1234", "name": "Clara", "rolle": "coach", "sprache": "de", "anrede": "du", "stimme": "Kore", "tempo": "profil", "wuensche": ""},
        {"id": "kir5678", "name": "Kiril", "rolle": "it", "sprache": "de", "anrede": "du", "stimme": "Fenrir", "tempo": "profil", "wuensche": "", "internet": True},
    ],
    "fakten": [{"text": "Arbeitet im Bereich Nachhaltigkeit", "seit": jetzt}],
    "gespraeche": [{"id": "g1", "buddyId": "abc1234", "start": jetzt - 86400000, "dauerSek": 312, "endeGrund": "aufgelegt",
                    "transkript": [{"wer": "du", "text": "Hallo"}], "bewertung": "gut",
                    "zusammenfassung": "Hanife hat vom Tag erzählt.", "mitnehmen": [{"gedanke": "Pausen helfen.", "nachpruefen": ""}]}],
    "technik": {"liveModell": "gemini-3.8-live", "textModell": "gemini-3.5-flash-lite", "unterbrechen": True, "untertitel": True},
}
with sync_playwright() as p:
    b, pg, errs = browser_starten(p)
    pg.add_init_script(f"if(!localStorage.getItem('buddy.daten.v1')){{localStorage.setItem('buddy.daten.v1', {json.dumps(json.dumps(alt))});localStorage.setItem('buddy.apikey','TESTKEY-migration-abcdefghij');}}")
    pg.goto(BASE)
    expect(pg.locator(".chat-zeile")).to_have_count(2)
    expect(pg.locator(".punkt.gut")).to_have_count(1)
    pg.locator(".chat-zeile", has_text="Clara").click()
    karte = pg.locator(".anruf-karte")
    expect(karte).to_contain_text("5:12")
    expect(karte).to_contain_text("Pausen helfen.")
    pg.click(".chat-kopf [data-aktion=anrufen]")
    expect(pg.locator("#status")).to_have_text("verbunden", timeout=10000)
    pg.click("[data-aktion=auflegen]")
    pg.click(".chat-kopf .zurueck")
    pg.click("[data-aktion=gehe][data-ziel=gedaechtnis]")
    expect(pg.get_by_text("Arbeitet im Bereich Nachhaltigkeit")).to_be_visible()
    gespeichert = json.loads(pg.evaluate("localStorage.getItem('buddy.daten.v1')"))
    b.close()
assert gespeichert["version"] == 2 and gespeichert["technik"]["liveModell"] == "gemini-4-live"
assert gespeichert["nutzer"]["uiSprache"] == "de"
assert [e["setup"]["model"] for e in log() if e["typ"] == "setup"][0] == "models/gemini-4-live"
assert not errs, errs
print("MIGRATION OK")
