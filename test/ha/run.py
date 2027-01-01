"""Testes de comportamento do card dentro de um Home Assistant de verdade."""
import json
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

import plan
from ha import BASE, DASH, HomeAssistant

OUT = Path(os.environ.get("SHOTS", plan.ROOT / "test/ha/.shots"))
FIND = """window.cards=()=>{const o=[],v=r=>{for(const e of r.querySelectorAll('*')){if(e.localName==='living-floorplan-card')o.push(e);if(e.shadowRoot)v(e.shadowRoot)}};v(document);return o};"""
TAG = "living-floorplan-card"
passed, failed = 0, []


def check(name, ok, detail=""):
    global passed
    passed += bool(ok)
    if not ok:
        failed.append(name)
    print("ok    " if ok else "FAIL  ", name, detail, flush=True)


class Tab:
    def __init__(self, browser, ha, view, width=800, height=1336, scale=1.5, touch=True):
        self.ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=scale, has_touch=touch, locale="en-US")
        self.ctx.add_init_script(f"localStorage.hassTokens={json.dumps(json.dumps(ha.tokens))};localStorage.dockedSidebar='\"always_hidden\"';{FIND}")
        self.page = self.ctx.new_page()
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("console", lambda m: self.errors.append(m.text) if m.type in ("error", "warning") else None)
        self.page.goto(f"{BASE}/{DASH}/{view}")
        self.page.wait_for_function("cards().length&&cards()[0]._cena&&cards()[0]._cena.w", timeout=90000)
        # o mapa de luz e calculado aos poucos depois do primeiro quadro
        self.page.wait_for_function("(()=>{const k=cards()[0];return k._cfg.luzes.every(l=>k._cena.mo.assado[l.id])})()", timeout=90000)
        self.wait(2000)

    def wait(self, ms):
        self.page.wait_for_timeout(ms)

    def js(self, code, arg=None):
        """`k` e o primeiro card da pagina."""
        return self.page.evaluate(f"async(arg)=>{{const k=cards()[0];return {code}}}", arg)

    def until(self, code, ms=8000):
        try:
            self.page.wait_for_function(f"(()=>{{const k=cards()[0];return {code}}})()", timeout=ms)
            return True
        except Exception:
            return False

    def text(self, selector):
        return self.js("k.$(arg).textContent", selector)

    def click(self, selector):
        self.page.locator(f"{TAG} {selector}").first.click()

    def frames(self):
        return self.js("k._cena.quadros")

    def idle(self, ms):
        before = self.frames()
        self.wait(ms)
        return self.frames() - before

    def tap(self, room):
        x, y = self.js("(()=>{const c=k._cena,m=k._comodo(arg).p,v=c.alvo.clone().set(m[0],0,m[1]).project(c.cam),r=c.tela.getBoundingClientRect();return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]})()", room)
        self.page.touchscreen.tap(x, y)
        self.wait(700)

    def drag(self, dx, dy):
        cdp = self.ctx.new_cdp_session(self.page)
        x, y = self.js("(()=>{const r=k._cena.tela.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
        send = lambda kind, *p: cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": a, "y": b} for a, b in p]})
        send("touchStart", (x, y))
        for i in range(1, 11):
            send("touchMove", (x + dx * i / 10, y + dy * i / 10))
            self.wait(16)
        send("touchEnd")
        self.wait(900)

    def camera(self):
        return self.js("k._cena.cam.position.toArray().map(v=>+v.toFixed(3))")

    def returns_to(self, camera, ms=15000):
        """Espera por quadros, nao por tempo: sem placa de video a volta pode levar segundos."""
        return self.until(f"JSON.stringify(k._cena.cam.position.toArray().map(v=>+v.toFixed(3)))==={json.dumps(json.dumps(camera, separators=(',', ':')))}", ms)

    def go(self, view):
        self.page.evaluate("p=>{history.pushState(null,'',p);window.dispatchEvent(new CustomEvent('location-changed'))}", f"/{DASH}/{view}")

    def scenes(self):
        return self.page.evaluate(f"customElements.get('{TAG}').cenasVivas()")

    def shot(self, name):
        self.page.screenshot(path=OUT / f"{name}.png")

    def close(self):
        self.ctx.close()


def test_idle_and_touch(t, ha):
    check("draws nothing while idle", t.idle(4000) == 0)
    check("sleeps while idle, with no timer pending", t.js("!k._cena.raf&&!k._cena.tmr"))
    updates = t.js("k.atualizacoes")
    for i in range(10):
        ha.state("sensor.someone_else", str(i))
    check("ignores entities it does not use", t.idle(1000) == 0 and t.js("k.atualizacoes") == updates)
    rooms, hits = t.js("k._cfg.comodos.map(c=>[c.id,c.nome])"), 0
    for room, name in rooms:
        t.tap(room)
        hits += t.text("#nome") == name
    check("a tap selects the right room", hits == len(rooms), f"{hits}/{len(rooms)}")
    on = lambda e: ha.get(e)["state"] == "on"
    t.tap("bedroom")
    check("the first tap turns nothing on", not on("switch.bedroom_track"))
    t.tap("bedroom")
    check("the second tap turns on only the primary light", on("switch.bedroom_track") and not on("switch.bedroom_sconce"))
    check("the panel counts the lights", t.until("k.$('#luz b').textContent==='1 of 2 on'"), t.text("#luz b"))
    t.tap("bedroom")
    check("tapping a lit room turns everything off", not on("switch.bedroom_track"))
    before = t.js("(()=>{[...k.$('#chips').children].find(n=>n.textContent==='Sconce').click();return k._est.luz.bedroom_sconce.on})()")
    check("the drawing waits for Home Assistant", before is False and t.until("k._est.luz.bedroom_sconce.on"))


def test_climate(t, ha):
    t.tap("living")
    t.click("#ar")
    check("turns the climate on", t.until("k.$('#ar b').textContent==='On, 23°'") and ha.get("climate.living")["state"] == "cool", t.text("#ar b"))
    t.click("#mais")
    check("raises the temperature", t.until("k.$('#ar b').textContent==='On, 24°'") and ha.get("climate.living")["attributes"]["temperature"] == 24)
    frames = t.idle(3000)
    check("airflow stays at 15 frames per second or less", 0 < frames <= 48, f"{frames / 3:.0f}/s")
    ha.service("switch/turn_off", entity_id=plan.SCREEN)
    t.until("k._est.pararSopro")
    t.wait(400)
    check("pause_airflow stops the airflow", t.idle(2000) == 0)
    ha.service("switch/turn_on", entity_id=plan.SCREEN)
    ha.service("climate/turn_off", entity_id="climate.living")
    t.until("!k._est.comodo.living.ar")


def test_sensors(t, ha):
    door = "binary_sensor.front_door"
    chip = "[...k.$('#chips').children].find(n=>n.dataset.id==='front_door').textContent"
    ha.state(door, "on")
    check("an open door moves and is announced", t.until(f"{chip}==='Front door open'&&k._cena.pecas.find(p=>p.a.id==='front_door').n===1"), t.js(chip))
    ha.state(door, "unavailable")
    check("a dead sensor is announced", t.until(f"{chip}==='Front door: no signal'"), t.js(chip))
    ha.state(door, "off")
    ha.service("input_boolean/turn_on", entity_id="input_boolean.living_presence")
    check("presence shows the pawn", t.until("k.$('#pres b').textContent==='Occupied'&&k._cena.peoes.living.visible"))
    ha.state(plan.TV, "playing")
    check("the TV lights up", t.until("k._est.tv"))
    ha.state(plan.SUN, "below_horizon")
    check("night follows the sun entity", t.until("k._est.noite"))
    t.wait(1500)
    t.shot("night")
    ha.service("frontend/set_theme", name="test_green")
    color = "getComputedStyle(k).getPropertyValue('--state-active-color').trim()"
    check("colors come from the theme", t.until(f"{color}==='#00c060'"), t.js(color))
    t.js("[...k.$('#chips').children].find(n=>n.dataset.id==='front_door').click()")
    dialog = "!!document.querySelector('home-assistant').shadowRoot.querySelector('ha-more-info-dialog')"
    check("tapping a door opens its details", t.until(dialog))
    t.wait(800)
    t.page.keyboard.press("Escape")
    t.wait(1200)


def test_gestures(t, ha):
    t.page.evaluate("window.moves=0;for(const n of ['touchmove','pointermove'])window.addEventListener(n,()=>moves++)")
    moves = lambda: t.page.evaluate("moves")
    home, room = t.camera(), t.text("#nome")
    t.drag(-250, 0)
    check("without Rotate, dragging belongs to the page", moves() > 0 and t.camera() == home and t.text("#nome") == room)
    t.click("#girar")
    t.page.evaluate("moves=0")
    t.drag(-250, 30)
    check("with Rotate, the plan turns and the page sees nothing", t.camera() != home and moves() == 0, moves())
    t.click("#girar")
    check("Done goes back to the framing", t.returns_to(home))
    t.click("#girar")
    t.drag(-200, 0)
    t.wait(12000)
    check("rotation holds while there is time left", t.js("!!k._girando") and t.camera() != home)
    check("rotation ends by itself after 20 s", t.until("!k._girando", 15000) and t.returns_to(home))


def test_lifecycle(t, ha):
    t.go("start")
    t.wait(1500)
    check("leaving the view frees WebGL", t.scenes() == 0)
    t.page.evaluate("()=>{window.contexts=0;const o=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...a){if(a[0]==='webgl2')window.contexts++;return o.apply(this,a)}}")
    for _ in range(25):
        t.go("home")
        t.page.wait_for_function("cards()[0]?._cena?.quadros>0", timeout=20000)
        t.go("start")
        t.page.wait_for_function(f"customElements.get('{TAG}').cenasVivas()===0", timeout=20000)
    t.go("home")
    t.page.wait_for_function("cards()[0]?._cena?.quadros>0", timeout=20000)
    made = t.page.evaluate("contexts")
    check("survives 25 round trips with one live scene", t.scenes() == 1 and made >= 26 and not t.js("k._cena.R.getContext().isContextLost()"), f"{made} contexts")
    check("never holds too many WebGL contexts", not any("Too many active WebGL" in e for e in t.errors))
    t.go("two")
    check("two cards share a view", t.page.wait_for_function("cards().filter(k=>k._cena?.quadros>0).length===2", timeout=20000) and t.scenes() == 2)
    t.go("home")
    t.page.wait_for_function("cards().length===1&&cards()[0]._cena?.quadros>0", timeout=20000)
    t.wait(1500)
    t.js("k._cena.R.getContext().getExtension('WEBGL_lose_context').loseContext()")
    check("notices a lost WebGL context", t.until("k._cena.perdida"))
    check("rebuilds the scene after the loss", t.until("!k._cena?.perdida&&k._cena?.quadros>0", 12000) and t.scenes() == 1)
    ha.service("climate/turn_on", entity_id="climate.living")
    t.until("k._est.comodo.living.ar")
    t.page.evaluate("Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    t.wait(300)
    check("a hidden page draws nothing", t.idle(1500) == 0)
    ha.service("switch/turn_on", entity_id="switch.kitchen_profile")
    t.wait(800)
    t.page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
    check("it is up to date when shown again", t.until("k._cena.n.kitchen_profile===1"))


def test_trouble(t, ha):
    warn = "k.$('#aviso').textContent"
    t.js("k.hass={...k._hass,connected:false}")
    check("warns when the connection drops", "Connection lost" in t.js(warn))
    sent = t.js("(()=>{let n=0;k.hass={...k._hass,callService:async()=>{n++}};k._luzDo('living');return n})()")
    check("sends nothing while disconnected", sent == 0)
    t.js("(()=>{const s={...k._hass.states};delete s['switch.hall_spot'];k.hass={...k._hass,connected:true,states:s}})()")
    check("names a missing entity", t.js(warn) == "Entity not found: switch.hall_spot", t.js(warn))
    above = t.js("(()=>{const a=k.$('#aviso'),r=a.getBoundingClientRect();a.style.pointerEvents='auto';const e=k.shadowRoot.elementFromPoint(r.left+r.width/2,r.top+r.height/2);a.style.pointerEvents='';return e===a})()")
    check("the warning is drawn over the plan", above)


def test_editor(browser, ha):
    t = Tab(browser, ha, "example")
    check("the example explains itself", t.text("#aviso").startswith("Example floorplan"))
    t.js("k._luzDo('living')")
    check("the example lights work without entities", t.text("#luz b") == "1 of 2 on")
    t.close()

    t = Tab(browser, ha, "example?edit=1", 1400, 1000, 1, False)
    box = t.page.locator(TAG).first.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    t.page.mouse.move(x, y)
    t.wait(600)
    t.page.mouse.click(x, y)
    form = t.page.locator(f"{TAG}-editor ha-form").first
    form.wait_for(timeout=20000)
    check("the pencil opens the visual editor", True)
    t.page.locator(f"{TAG}-editor ha-expansion-panel", has_text="Living room").last.click(position={"x": 100, "y": 20})
    t.wait(1200)
    t.shot("editor")
    sent = {"l|living_track|entity": "switch.living_track", "r|living|name": "Lounge"}
    form.evaluate("(f,v)=>f.dispatchEvent(new CustomEvent('value-changed',{detail:{value:{...f.data,...v}}}))", sent)
    check("the preview follows the form", t.until("cards().some(c=>c._cfg.luzes.some(l=>l.e==='switch.living_track')&&c._comodo('living').nome==='Lounge')"))
    t.page.get_by_role("button", name=re.compile("^Save$")).last.click()
    check("saving updates the dashboard", t.until("k._cfg.luzes.find(l=>l.id==='living_track').e==='switch.living_track'"))
    check("saving keeps the plan", t.js("k._cfg.planta.moveis.length") == len([x for x in plan.example()["plan"]["furniture"].split("\n") if not x.startswith("//")]))
    t.close()


def test_bad_config(browser, ha):
    page = browser.new_context(viewport={"width": 800, "height": 900}, locale="en-US")
    page.add_init_script(f"localStorage.hassTokens={json.dumps(json.dumps(ha.tokens))};{FIND}")
    page = page.new_page()
    page.goto(f"{BASE}/{DASH}/bad")
    page.locator("hui-error-card").first.wait_for(timeout=60000)
    check("a broken config shows the error card", page.evaluate("cards().length") == 0)
    page.context.close()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ha = HomeAssistant()
    try:
        ha.start()
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
            t = Tab(browser, ha, "home")
            try:
                for test in (test_idle_and_touch, test_climate, test_sensors, test_gestures, test_lifecycle, test_trouble):
                    print(f"\n{test.__name__}")
                    test(t, ha)
            except Exception:
                t.shot("crash")
                raise
            ours = [e for e in t.errors if TAG in e]
            check("no errors from the card in the console", not ours, ours)
            t.close()
            print("\neditor")
            test_editor(browser, ha)
            test_bad_config(browser, ha)
            browser.close()
    finally:
        if hasattr(ha, "proc"):
            ha.stop()
    print(f"\n{passed} passed, {len(failed)} failed", failed or "")
    sys.exit(bool(failed))


if __name__ == "__main__":
    main()
