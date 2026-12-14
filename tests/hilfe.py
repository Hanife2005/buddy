# Gemeinsame Hilfen für die Browser-Tests.
import json, os, urllib.request

BASE = "http://localhost:8080/"
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
os.makedirs(SHOTS, exist_ok=True)
INIT = "localStorage.setItem('buddy.debug.ws','ws://localhost:8080/ws');localStorage.setItem('buddy.debug.rest','http://localhost:8080/rest/');"


def browser_starten(p, **kw):
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome",
                          args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--no-sandbox"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                        permissions=["microphone", "clipboard-read", "clipboard-write"], locale="de-DE", **kw)
    ctx.add_init_script(INIT)
    seite = ctx.new_page()
    fehler = []
    seite.on("pageerror", lambda e: fehler.append(f"pageerror: {e}"))
    seite.on("dialog", lambda d: d.accept())
    return b, seite, fehler


def einrichten(seite, key, rolle="coach", name="Hanife", sprache="de", anrede="du"):
    seite.goto(BASE)
    seite.fill("input[name=alter]", "45")
    seite.fill("input[name=name]", name)
    seite.check(f"input[name=rolle][value={rolle}]")
    seite.select_option("select[name=sprache]", sprache)
    seite.check(f"input[name=anrede][value={anrede}]")
    seite.fill("input[name=key]", key)
    seite.check("input[name=ok]")
    seite.click("#f-willkommen button[type=submit]")
    seite.wait_for_selector(".chat-seite")


def log():
    return json.loads(urllib.request.urlopen(BASE + "log").read())
