from playwright.sync_api import sync_playwright, expect
from hilfe import *

with sync_playwright() as p:
    b, pg, errs = browser_starten(p)
    einrichten(pg, "TESTKEY-rollen-abcdefghijklmno")
    pg.click(".chat-kopf .zurueck")
    for rolle, name in [("bewerbung", "Jonas"), ("marketing", "Richard"), ("chef", "Paul"), ("it", "Kiril")]:
        pg.click("[data-aktion=neuerBuddy]")
        assert not pg.is_visible("#rollen-text")
        pg.select_option("select[name=rolle]", rolle)
        assert pg.input_value("input[name=name]") == name, (rolle, pg.input_value("input[name=name]"))
        assert pg.is_checked("input[name=internet]")
        pg.click("#f-buddy button[type=submit]")
        pg.click(".chat-kopf .zurueck")
    pg.click("[data-aktion=neuerBuddy]")
    pg.select_option("select[name=rolle]", "eigene")
    expect(pg.locator("#rollen-text")).to_be_visible()
    pg.fill("input[name=name]", "Gärtnerin Rosa")
    pg.fill("textarea[name=rollenText]", "Eine erfahrene Gärtnerin, die beim Balkon hilft")
    pg.click("#f-buddy button[type=submit]")
    pg.click(".chat-kopf .zurueck")
    expect(pg.locator(".chat-zeile")).to_have_count(6)
    pg.screenshot(path=f"{SHOTS}/10-rollen.png", full_page=True)
    for name in ["Paul", "Rosa", "Jonas"]:
        pg.locator(".chat-zeile", has_text=name).click()
        pg.click(".chat-kopf [data-aktion=anrufen]")
        expect(pg.locator("#status")).to_have_text("verbunden", timeout=10000)
        pg.click("[data-aktion=auflegen]")
        pg.click(".chat-kopf .zurueck")
    # Chat mit Paul nutzt die Suche
    pg.locator(".chat-zeile", has_text="Paul").click()
    pg.fill("#f-nachricht textarea", "Wie priorisiere ich Projekte?")
    pg.click("#f-nachricht .senden")
    expect(pg.locator(".blase.buddy").nth(1)).to_contain_text("Erzähl mir mehr", timeout=8000)
    b.close()

L = log()
setups = [e["setup"] for e in L if e["typ"] == "setup" and e["key"].startswith("TESTKEY-rollen")]
st = [x["systemInstruction"]["parts"][0]["text"] for x in setups]
assert "fiktive Figur" in st[0] and "Vertraulichkeit" in st[0] and setups[0].get("tools") == [{"googleSearch": {}}]
assert "Gärtnerin" in st[1] and "Vertraulichkeit" not in st[1] and "tools" not in setups[1]
assert "Bewerbungstrainer" in st[2] and "STAR" not in st[2] and "Stärken und Schwächen" in st[2]
chat = [e for e in L if e["typ"] == "chat"][-1]
assert chat["tools"] == [{"googleSearch": {}}] and "fiktive Figur" in chat["system"]
assert not errs, errs
print("ROLLEN OK")
