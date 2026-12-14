from playwright.sync_api import sync_playwright, expect
from hilfe import *
with sync_playwright() as p:
    b, pg, errs = browser_starten(p)
    einrichten(pg, "TESTKEY-fallback-abcdefghijk")
    pg.click(".chat-kopf [data-aktion=anrufen]")
    expect(pg.locator("#status")).to_have_text("verbunden", timeout=10000)
    pg.click("[data-aktion=auflegen]")
    b.close()
s = [e["setup"] for e in log() if e["typ"] == "setup"]
print(len(s), ["realtimeInputConfig" in x for x in s], "errors:", errs)
assert len(s) == 2 and "realtimeInputConfig" in s[0] and "realtimeInputConfig" not in s[1]
print("FALLBACK OK")
