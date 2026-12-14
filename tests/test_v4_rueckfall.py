from playwright.sync_api import sync_playwright, expect
from hilfe import *
with sync_playwright() as p:
    b, pg, errs = browser_starten(p)
    einrichten(pg, "TESTKEY-v4-abcdefghijklmnopq")
    pg.click(".chat-kopf [data-aktion=anrufen]")
    expect(pg.locator("#status")).to_have_text("verbunden", timeout=10000)
    pg.click("[data-aktion=auflegen]")
    pg.click(".chat-kopf .zurueck"); pg.click("[data-aktion=gehe][data-ziel=einstellungen]")
    expect(pg.locator("#f-technik")).to_contain_text("✓ gemini-3.8-live")
    b.close()
s = [e["setup"]["model"] for e in log() if e["typ"] == "setup"]
assert s[:2] == ["models/gemini-4-live", "models/gemini-3.8-live"], s
assert not errs, errs
print("V4-RUECKFALL OK")
