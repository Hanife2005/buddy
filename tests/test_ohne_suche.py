from playwright.sync_api import sync_playwright, expect
from hilfe import *
with sync_playwright() as p:
    b, pg, errs = browser_starten(p)
    einrichten(pg, "TESTKEY-ohnesuche-abcdefghijk", rolle="reise")
    pg.fill("#f-nachricht textarea", "Wohin im Januar?")
    pg.click("#f-nachricht .senden")
    expect(pg.locator(".blase.buddy").nth(1)).to_contain_text("Erzähl mir mehr", timeout=8000)
    pg.click(".chat-kopf [data-aktion=anrufen]")
    expect(pg.locator("#status")).to_have_text("verbunden", timeout=10000)
    pg.click("[data-aktion=auflegen]")
    pg.click(".chat-kopf .zurueck"); pg.click("[data-aktion=gehe][data-ziel=einstellungen]"); pg.click("[data-aktion=testen]")
    expect(pg.locator("#test-ergebnis")).to_contain_text("ohne Google-Suche", timeout=10000)
    b.close()
L = log()
s = [e["setup"] for e in L if e["typ"] == "setup"]
assert "tools" in s[0] and "tools" not in s[1] and "realtimeInputConfig" in s[1], s[:2]
c = [e for e in L if e["typ"] == "chat"]
assert c[0]["tools"] and not c[1]["tools"], [x["tools"] for x in c]
assert not errs, errs
print("OHNE SUCHE OK")
