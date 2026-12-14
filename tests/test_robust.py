import json, time, urllib.request
from playwright.sync_api import sync_playwright, expect
from hilfe import *

def lauf(key, erwarteter_text, max_s):
    with sync_playwright() as p:
        b, pg, errs = browser_starten(p)
        einrichten(pg, key)
        pg.click(".chat-kopf [data-aktion=anrufen]")
        expect(pg.locator("#status")).to_have_text("verbunden", timeout=10000)
        t0 = time.time()
        while time.time() - t0 < max_s:
            setups = [e for e in log() if e["typ"] == "setup" and e["key"] == key]
            if len(setups) >= 2: break
            time.sleep(0.5)
        expect(pg.locator("#status")).to_have_text("verbunden", timeout=10000)
        time.sleep(1)
        pg.click("[data-aktion=auflegen]")
        proto = pg.locator(".anruf-karte .protokoll pre").last.text_content()
        b.close()
    s2 = setups[1]["setup"]["systemInstruction"]["parts"][0]["text"]
    assert "Bisheriger Verlauf" in s2 and erwarteter_text in s2, s2[-400:]
    assert any("Leitung war kurz unterbrochen" in e["text"] for e in log() if e["typ"] == "text")
    assert not errs, errs
    print(key[:16], "OK"); print(proto); print("---")

lauf("TESTKEY-abbruch-abcdefghijklmnop", "ziemlich schlecht", 15)
lauf("TESTKEY-stumm-abcdefghijklmnopqr", "hörst du mich", 25)
print("ROBUST OK")
