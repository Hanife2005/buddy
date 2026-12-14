import re, time
from playwright.sync_api import sync_playwright, expect
from hilfe import *

with sync_playwright() as p:
    browser, page, fehler = browser_starten(p)

    # 1. Willkommen, Sprachwechsel
    page.goto(BASE)
    expect(page.get_by_text("Willkommen bei Buddy")).to_be_visible()
    page.fill("input[name=name]", "Hanife")
    page.click("[data-aktion=uiSpracheStart][data-wert=tr]")
    expect(page.get_by_text("Buddy’ye hoş geldiniz")).to_be_visible()
    page.click("text=Anahtarı nasıl alırım?")
    expect(page.get_by_text("aistudio.google.com adresini açın")).to_be_visible()
    assert page.input_value("input[name=name]") == "Hanife", "Eingabe soll Sprachwechsel überstehen"
    page.screenshot(path=f"{SHOTS}/01-willkommen-tr.png", full_page=True)
    page.click("[data-aktion=uiSpracheStart][data-wert=de]")
    page.fill("input[name=alter]", "82")
    assert page.is_checked("input[name=tempo][value=langsam]")
    page.fill("input[name=alter]", "16")
    page.check("input[name=rolle][value=coach]")
    page.fill("input[name=key]", "TESTKEY-abcdefghijklmnopqrstuvwxyz")
    page.check("input[name=ok]")
    page.click("#f-willkommen button[type=submit]")
    expect(page.locator(".toast")).to_contain_text("erst ab 18")
    assert page.locator(".chat-seite").count() == 0, "Unter 18 darf es nicht weitergehen"
    page.fill("input[name=alter]", "45")
    page.check("input[name=rolle][value=coach]")
    page.fill("input[name=key]", "TESTKEY-abcdefghijklmnopqrstuvwxyz")
    page.check("input[name=ok]")
    page.click("#f-willkommen button[type=submit]")

    # 2. Chat mit Begrüßung, Nachricht schreiben
    expect(page.locator(".blase.buddy").first).to_contain_text("Ich bin Clara (Coach)")
    page.fill("#f-nachricht textarea", "Hallo Clara, mein Meeting war heute doof.")
    page.click("#f-nachricht .senden")
    expect(page.locator(".blase.du")).to_contain_text("Meeting war heute doof")
    expect(page.locator(".blase.buddy").nth(1)).to_contain_text("Erzähl mir mehr", timeout=8000)
    assert "interne Überlegung" not in page.locator("#verlauf").inner_text(), "Denk-Teile dürfen nicht angezeigt werden"
    page.screenshot(path=f"{SHOTS}/02-chat.png")

    # 3. Anruf aus dem Chat
    page.click(".chat-kopf [data-aktion=anrufen]")
    expect(page.locator("#status")).to_have_text("verbunden", timeout=10000)
    expect(page.locator("#ut-buddy")).to_contain_text("wie war dein Tag", timeout=5000)
    expect(page.locator("#ut-du")).to_contain_text("ziemlich schlecht", timeout=8000)
    time.sleep(1)
    page.screenshot(path=f"{SHOTS}/03-anruf.png")
    page.click("[data-aktion=stumm]")
    expect(page.locator("#stumm-text")).to_have_text("Stumm an")
    page.click("[data-aktion=stumm]")
    page.click("[data-aktion=auflegen]")
    karte = page.locator(".anruf-karte").last
    expect(karte).to_contain_text("Anruf")
    expect(karte.get_by_text("Zum Mitnehmen")).to_be_visible(timeout=8000)
    karte.locator("[data-aktion=bewerten][data-wert=gut]").click()
    expect(karte.locator(".bew.gut.aktiv")).to_have_count(1)
    page.screenshot(path=f"{SHOTS}/04-chat-nach-anruf.png")

    # 4. Chat-Liste
    page.click(".chat-kopf .zurueck")
    expect(page.locator(".chat-zeile")).to_have_count(1)
    expect(page.locator(".punkt.gut")).to_have_count(1)

    # 5. Neue Buddy: Vertraute Zuhörerin auf Türkisch, Sie-Form
    page.click("[data-aktion=neuerBuddy]")
    page.select_option("select[name=rolle]", "vertraut")
    assert page.input_value("input[name=name]") == "Leyla"
    page.select_option("select[name=sprache]", "tr")
    page.select_option("select[name=anrede]", "sie")
    page.click("#f-buddy button[type=submit]")
    expect(page.locator(".blase.buddy").first).to_contain_text("Ben bir yapay zekâyım")
    expect(page.locator(".blase.buddy").first).to_contain_text("anlattıklarınızı")
    page.click(".chat-kopf [data-aktion=anrufen]")
    expect(page.locator("#status")).to_have_text("verbunden", timeout=10000)
    time.sleep(0.5)
    page.click("[data-aktion=auflegen]")
    page.click(".chat-kopf .zurueck")
    expect(page.locator(".chat-zeile")).to_have_count(2)
    page.screenshot(path=f"{SHOTS}/05-chats.png", full_page=True)

    # 6. Gedächtnis
    page.click("text=Was sich Buddy merkt")
    expect(page.get_by_text("Hat am Freitag ein Gehaltsgespräch")).to_be_visible()
    page.click(".zurueck")

    # 7. Einstellungen auf Türkisch, Verbindungstest
    page.click("[data-aktion=gehe][data-ziel=einstellungen]")
    page.click("[data-aktion=uiSprache][data-wert=tr]")
    expect(page.locator(".kopf h1")).to_have_text("Ayarlar")
    page.click("[data-aktion=testen]")
    expect(page.locator("#test-ergebnis")).to_contain_text("Bağlantı çalışıyor", timeout=8000)
    page.screenshot(path=f"{SHOTS}/06-einstellungen-tr.png", full_page=True)
    page.click("[data-aktion=uiSprache][data-wert=de]")
    expect(page.locator(".kopf h1")).to_have_text("Einstellungen")
    page.click(".zurueck")

    # 8. Klingeln über den Wecker-Link
    page.locator(".chat-zeile", has_text="Clara").click()
    page.click(".chat-kopf-info")
    link = page.locator("#anruf-link").text_content()
    assert re.search(r"\?anruf=\w+$", link), link
    page.goto(link)
    expect(page.get_by_text("ruft an")).to_be_visible()
    assert "anruf=" not in page.url
    page.screenshot(path=f"{SHOTS}/07-klingeln.png")
    page.click("[data-aktion=annehmen]")
    expect(page.locator("#status")).to_have_text("verbunden", timeout=10000)
    time.sleep(0.5)
    page.click("[data-aktion=auflegen]")
    expect(page.locator(".chat-seite")).to_be_visible()

    # 9. Falscher Schlüssel
    page.click(".chat-kopf .zurueck")
    page.click("[data-aktion=gehe][data-ziel=einstellungen]")
    page.fill("#f-schluessel input[name=key]", "FALSCHER-SCHLUESSEL-1234567890")
    page.click("#f-schluessel button[type=submit]")
    page.click("[data-aktion=testen]")
    expect(page.locator("#test-ergebnis")).to_contain_text("Schlüssel", timeout=8000)
    page.click(".zurueck")
    page.locator(".chat-zeile").first.click()
    page.click(".chat-kopf [data-aktion=anrufen]")
    expect(page.get_by_text("Das hat nicht geklappt")).to_be_visible(timeout=10000)
    expect(page.locator(".dialog")).to_contain_text("lehnt den Schlüssel ab")
    page.click("[data-aktion=dialogZu]")

    # 10. Neu laden: alles noch da
    page.reload()
    expect(page.locator(".chat-zeile")).to_have_count(2)
    page.locator(".chat-zeile", has_text="Clara").click()
    expect(page.locator(".blase.du")).to_contain_text("Meeting war heute doof")
    browser.close()

L = log()
setups = [e for e in L if e["typ"] == "setup"]
s = setups[0]["setup"]
assert s["model"] == "models/gemini-4-live", s["model"]
st = s["systemInstruction"]["parts"][0]["text"]
assert "Hanife" in st and "TelefonSeelsorge" in st and "Grundhaltung" in st and "Du telefonierst" in st
assert "Meeting war heute doof" in st, "Chatverlauf soll im Anruf bekannt sein"
erst = [e for e in L if e["typ"] == "audio-erstes"][0]
assert erst["mime"] == "audio/pcm;rate=16000" and erst["bytes"] == 3200, erst
chats = [e for e in L if e["typ"] == "chat"]
assert chats[0]["modell"] == "gemini-3.6-flash"
assert "Chat (wie bei WhatsApp)" in chats[0]["system"] and "Grundhaltung" in chats[0]["system"]
assert chats[0]["inhalte"][0]["role"] == "user" and chats[0]["inhalte"][-1]["parts"][0]["text"].endswith("doof.")
leyla = setups[1]["setup"]["systemInstruction"]["parts"][0]["text"]
assert "Türkisch" in leyla and "116 016" in leyla and "Vertraute Zuhörerin" in leyla and "„siz“" in leyla
texte = [e["text"] for e in L if e["typ"] == "text"]
assert "erstes Telefonat" in texte[1] and "vereinbarten Sprache" in texte[1], texte[1]
rest = [e for e in L if e["typ"] == "rest"]
assert [r["modell"] for r in rest][:2] == ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
print("Setups:", len(setups), "| Chats:", len(chats))
print("Fehler im Browser:", fehler or "keine")
print("ALLES OK" if not fehler else "PROBLEME")
