# Ein iPhone auf Türkisch: App startet auf Türkisch, Buddy spricht Türkisch.
from playwright.sync_api import sync_playwright, expect
from hilfe import *
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--no-sandbox"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, permissions=["microphone"], locale="tr-TR")
    ctx.add_init_script(INIT)
    pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE)
    expect(pg.get_by_text("Buddy’ye hoş geldiniz")).to_be_visible()
    labels = [pg.locator("#f-willkommen label").nth(i).inner_text().split("\n")[0] for i in range(2)]
    assert labels[0].startswith("Kaç yaşındasınız") and labels[1].startswith("Adınız ne"), labels
    assert pg.input_value("select[name=sprache]") == "tr"
    pg.fill("input[name=alter]", "78")
    assert pg.is_checked("input[name=tempo][value=ruhig]")
    pg.fill("input[name=name]", "Ayşe")
    pg.check("input[name=rolle][value=vertraut]")
    pg.check("input[name=anrede][value=sie]")
    pg.fill("input[name=key]", "TESTKEY-tuerkisch-abcdefghij")
    pg.check("input[name=ok]")
    pg.screenshot(path=f"{SHOTS}/11-start-tr.png", full_page=True)
    pg.click("#f-willkommen button[type=submit]")
    expect(pg.locator(".blase.buddy").first).to_contain_text("Merhaba Ayşe, ben Leyla")
    expect(pg.locator(".chat-kopf")).to_contain_text("Güvenilir dinleyici")
    expect(pg.locator("#f-nachricht textarea")).to_have_attribute("placeholder", "Mesaj")
    pg.fill("#f-nachricht textarea", "Merhaba Leyla")
    pg.click("#f-nachricht .senden")
    expect(pg.locator(".blase.buddy").nth(1)).to_be_visible(timeout=8000)
    pg.screenshot(path=f"{SHOTS}/12-chat-tr.png")
    b.close()
chat = [e for e in log() if e["typ"] == "chat"][-1]
assert "ausschließlich Türkisch" in chat["system"] and "„siz“" in chat["system"]
assert not errs, errs
print("TUERKISCH OK")
