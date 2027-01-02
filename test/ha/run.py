"""Testes de comportamento do card dentro de um Home Assistant de verdade."""
import json
import os
import re
import sys
from base64 import b64decode
from pathlib import Path

from playwright.sync_api import sync_playwright

import plan
from ha import BASE, DASH, HomeAssistant

OUT = Path(os.environ.get("SHOTS", plan.ROOT / "test/ha/.shots"))
FIND = """window.cards=()=>{const o=[],v=r=>{for(const e of r.querySelectorAll('*')){if(e.localName==='living-floorplan-card')o.push(e);if(e.shadowRoot)v(e.shadowRoot)}};v(document);return o};
window.drawing=()=>{let o=null;const v=r=>{for(const e of r.querySelectorAll('*')){if(e.localName==='living-floorplan-card-drawing')o=e;if(e.shadowRoot)v(e.shadowRoot)}};v(document);return o};"""
TAG = "living-floorplan-card"
PIXEL = "iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAALElEQVR4nO3NMQ0AAAgDsPnXhgEOvCADjib9m+k6EbFYLBaLxWKxWCwW/40XP/HCBlPxMokAAAAASUVORK5CYII="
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


class Drawing:
    """A tela de desenho da planta. `d` e o elemento; as medidas entram em metros."""

    def __init__(self, browser, ha, view, width, height, touch):
        self.t, self.touch = Tab(browser, ha, f"{view}?edit=1", width, height, 1, touch), touch
        box = self.t.page.locator(TAG).first.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + min(box["height"], 500) / 2
        if touch:
            self.t.page.touchscreen.tap(x, y)
        else:
            self.t.page.mouse.move(x, y)
            self.t.wait(600)
            self.t.page.mouse.click(x, y)
        self.open()

    def open(self):
        self.t.page.locator(f"{TAG}-editor button").first.click(timeout=20000)
        self.t.page.wait_for_function("drawing()?.w&&drawing().$('#mapa>svg').childNodes.length", timeout=20000)
        self.t.wait(300)

    def js(self, code, arg=None):
        return self.t.page.evaluate(f"async(arg)=>{{const d=drawing();return {code}}}", arg)

    def item(self, kind, key):
        return self.js("(d.c[arg[0]]||[]).find(x=>x.id===arg[1]||x.name===arg[1])", [kind, key])

    def at(self, x, y):
        return self.js("(()=>{const r=d.$('#mapa>svg').getBoundingClientRect();return [r.left+d.X(arg[0]),r.top+d.Y(arg[1])]})()", [x, y])

    def tap(self, x, y):
        p = self.at(x, y)
        self.t.page.touchscreen.tap(*p) if self.touch else self.t.page.mouse.click(*p)
        self.t.wait(250)

    def drag(self, a, b):
        (x0, y0), (x1, y1) = self.at(*a), self.at(*b)
        steps = [(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8) for i in range(1, 9)]
        if self.touch:
            cdp = self.t.ctx.new_cdp_session(self.t.page)
            send = lambda kind, *p: cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y} for x, y in p]})
            send("touchStart", (x0, y0))
            for p in steps:
                send("touchMove", p)
                self.t.wait(20)
            send("touchEnd")
        else:
            self.t.page.mouse.move(x0, y0)
            self.t.page.mouse.down()
            for p in steps:
                self.t.page.mouse.move(*p)
                self.t.wait(20)
            self.t.page.mouse.up()
        self.t.wait(300)

    def press(self, selector):
        self.t.page.locator(f"{TAG}-drawing {selector}").first.click()
        self.t.wait(250)

    def fill(self, key, value):
        n = self.t.page.locator(f"{TAG}-drawing [data-k={key}]")
        n.fill(value)
        n.press("Enter")
        self.t.wait(250)

    def valid(self):
        """A configuracao desenhada precisa abrir no card."""
        return self.js("(()=>{const k=document.createElement('living-floorplan-card');try{k.setConfig(d.c);return true}catch(e){return e.message}})()") is True


def near(a, b):
    return len(a) == len(b) and all(abs(x - y) < 0.011 for x, y in zip(a, b))


def rect(text):
    return [float(v) for v in text.split(",")[0].split()]


def test_drawing_phone(browser, ha):
    d = Drawing(browser, ha, "phone", 390, 844, True)
    start = d.js("JSON.stringify(d.c)")
    fits = "(()=>{const t=d.$('#tela');return [...t.querySelectorAll('header button,#abas button,#lado button,#lado input')].filter(n=>n.offsetParent&&!n.closest('.chips')).every(n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=43})&&t.scrollWidth<=innerWidth})()"
    d.tap(6.5, .9)
    check("phone: a tap selects a room", d.js("d.sel?.id") == "kitchen")
    check("phone: buttons fit the screen and are easy to touch", d.js(fits))
    d.t.shot("draw-phone-room")
    d.fill("w", "3,4")
    check("phone: a typed width resizes the room", near(rect(d.item("rooms", "kitchen")["rects"]), [5.1, 0, 8.5, 3]), d.item("rooms", "kitchen")["rects"])
    d.press("#lado [data-a=w][data-v='-1']")
    check("phone: the minus button takes 5 cm", near(rect(d.item("rooms", "kitchen")["rects"]), [5.1, 0, 8.45, 3]), d.item("rooms", "kitchen")["rects"])
    d.press("#desfaz")
    d.press("#desfaz")
    check("phone: undo goes back to the start", d.js("JSON.stringify(d.c)") == start)
    view = d.js("[d.v.x,d.v.y]")
    d.tap(1, 5.7)
    d.drag((1.5, 1.5), (2.5, 2))
    check("phone: dragging an unselected room only moves the view", d.js("JSON.stringify(d.c)") == start and d.js("[d.v.x,d.v.y]") != view)
    d.press("[data-aba=openings]")
    d.js("(()=>{d.v=null;d.ver()})()")
    finger = d.at(2.7, 6.07)
    d.tap(2.7, 6.07)
    d.t.wait(500)
    under = d.js("!!d.shadowRoot.elementFromPoint(...arg)?.closest('#lado')", finger)
    check("phone: the panel opening under the finger does not open the keyboard", under and d.js("d.sel?.id") == "balcony_door" and not d.js("d.shadowRoot.activeElement?.matches('input')"))
    d.press("[data-aba=lights]")
    d.press("#fab")
    d.tap(1, 2.6)
    light = d.js("d.alvo()")
    check("phone: adds a light where you tap", light and light["room"] == "bedroom" and light["type"] == "spot" and d.valid(), light)
    d.t.wait(600)
    check("phone: the light has an entity picker", d.js("!!d._pick?.shadowRoot?.childElementCount&&d._pick.getBoundingClientRect().height>30"))
    d.press("#lado [data-a=luz][data-v=track]")
    check("phone: a spot can become a track", d.js("d.alvo().type") == "track" and d.valid(), d.js("d.alvo()"))
    d.press("#lado [data-a=virar]")
    check("phone: and turn", d.valid() and d.js("(()=>{const v=d.alvo().lines.split(' ').map(Number);return v[0]===v[2]&&v[1]<v[3]})()"), d.js("d.alvo().lines"))
    d.t.shot("draw-phone-light")
    d.press("[data-aba=openings]")
    d.press("#fab")
    d.tap(6.5, -.05)
    window = d.js("d.alvo()")
    check("phone: adds a window on the wall you tap", window and window["room"] == "kitchen" and window["axis"] == "x" and near([window["offset"]], [-.075]) and d.valid(), window)
    cdp, (x, y) = d.t.ctx.new_cdp_session(d.t.page), d.at(4, 3)
    zoom = d.js("d.v.z")
    for kind, gap in (("touchStart", 30), ("touchMove", 60), ("touchMove", 90), ("touchEnd", None)):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if gap is None else [{"x": x - gap, "y": y}, {"x": x + gap, "y": y}]})
        d.t.wait(40)
    check("phone: two fingers zoom", d.js("d.v.z") > zoom * 2, d.js("d.v.z") / zoom)
    d.press("#ver")
    d.t.page.wait_for_function("drawing()._card?._cena?.quadros>0", timeout=20000)
    check("phone: 3D shows the new items and has no entities", d.js("d._card._cfg.luzes.length") == 8 and d.js("d._card._demo&&d._card.$('#aviso').hidden"))
    d.t.wait(1500)
    d.t.shot("draw-phone-3d")
    d.press("#em3d button")
    d.press("#ok")
    check("phone: Done hands the plan to the card editor", d.t.until("cards().some(c=>c._cfg.luzes.length===8&&c._cfg.vaos.length===8)"))
    d.open()
    d.tap(6.5, 1)
    d.press("#lado [data-a=tirar]")
    d.press("#dialogo button[value='1']")
    check("phone: removing a room asks first and takes its items", d.item("rooms", "kitchen") is None and d.js("d.c.lights.every(l=>l.room!=='kitchen')&&d.c.openings.every(l=>l.room!=='kitchen')") and d.valid())
    d.press("#sair")
    d.press("#dialogo button[value='1']")
    check("phone: leaving without Done keeps the plan", d.js("!d.$('#tela').open") and d.t.js("cards().some(c=>c._cfg.comodos.length===5)"))
    ours = [e for e in d.t.errors if TAG in e or "Uncaught" in e]
    check("phone: no errors in the console", not ours, ours)
    d.t.close()


def test_drawing_desktop(browser, ha):
    d = Drawing(browser, ha, "draw", 1400, 900, False)
    d.tap(6.5, .9)
    d.t.shot("draw-desktop-room")
    d.press("#ferr [data-modo=room]")
    d.drag((9.2, .03), (11.02, 2.98))
    room = d.js("d.alvo()")
    check("desktop: dragging draws a room", room and near(rect(room["rects"]), [9.2, 0, 11, 3]), room)
    d.drag((9.2, 1.5), (8.15, 1.5))
    check("desktop: an edge snaps one wall away from the neighbor", near(rect(d.js("d.alvo().rects")), [8.1, 0, 11, 3]), d.js("d.alvo().rects"))
    d.press("#ferr [data-modo=door]")
    d.tap(8.05, 1.5)
    door = d.js("d.alvo()")
    check("desktop: a door lands in the middle of the shared wall", door and near([door["offset"], door["from"], door["to"]], [8.05, 1.1, 1.9]) and door["axis"] == "y", door)
    open_wall = "(()=>{const k=document.createElement('living-floorplan-card');k.setConfig(d.c);return !k._cfg.planta.paredes.some(p=>8.05>p[0]&&8.05<p[2]&&1.5>p[1]&&1.5<p[3])})()"
    check("desktop: the door opens the wall", d.js(open_wall))
    d.tap(7, 1)
    d.drag((8, 1.5), (7.7, 1.5))
    check("desktop: what hangs on a wall follows it", near(rect(d.item("rooms", "kitchen")["rects"]), [5.1, 0, 7.7, 3]) and d.item("openings", "kitchen_gap")["to"] == 7.7, d.item("openings", "kitchen_gap"))
    d.tap(1.5, 1.2)
    light, door = d.item("lights", "bedroom_track")["lines"], d.item("openings", "bedroom_door")["from"]
    d.drag((1.5, 1.2), (1.5, .2))
    moved = rect(d.item("rooms", "bedroom")["rects"])
    check("desktop: a moved room takes its lights, doors and furniture", near(moved, [0, -1, 3.4, 2]) and near(rect(d.item("lights", "bedroom_track")["lines"]), [2.5, -.5, 2.5, 1.5]) and near([d.item("openings", "bedroom_door")["from"]], [door - 1]) and "bed 0.06 -0.5 2.04 1.1 west" in d.js("d.c.plan.furniture"), [moved, light])
    check("desktop: comments in the furniture list survive", d.js("d.c.plan.furniture").count("//") == 4)
    d.t.page.keyboard.press("Control+z")
    d.t.wait(200)
    check("desktop: Ctrl+Z undoes", near(rect(d.item("rooms", "bedroom")["rects"]), [0, 0, 3.4, 3]))
    d.tap(6.2, 4.6)
    d.drag((6.2, 4.6), (9, 1))
    check("desktop: a light dragged to another room belongs to it", d.item("lights", "living_pendant")["room"] == room["id"], d.item("lights", "living_pendant"))
    d.tap(9.5, 2)
    d.press("#lado [data-a=juntar]")
    d.drag((8.15, 3.1), (11, 5))
    check("desktop: a room can have two parts", len(d.js("d.c.rooms.find(r=>r.id===arg).rects", room["id"]).split(",")) == 2 and d.valid())
    d.t.shot("draw-desktop")
    d.t.page.locator(f"{TAG}-drawing #arq").set_input_files({"name": "plan.png", "mimeType": "image/png", "buffer": b64decode(PIXEL)})
    d.t.wait(800)
    d.fill("L", "3,4")
    scale = d.js("(()=>{const [a,b]=d._pontosFoto();return Math.hypot(a[0]-b[0],a[1]-b[1])})()")
    check("desktop: the photo follows the length you enter", near([scale], [3.4]), scale)
    d.press("#ok")
    check("desktop: the photo stays as a guide and out of the configuration", d.js("!!d.$('#mapa image')&&!/blob:|image/.test(JSON.stringify(d.c))"))
    d.press("#ok")
    d.t.page.get_by_role("button", name=re.compile("^Save$")).last.click()
    check("desktop: saving keeps the drawing in the dashboard", d.t.until("k._cfg.comodos.length===6&&k._cena?.quadros>0", 15000))
    ours = [e for e in d.t.errors if TAG in e or "Uncaught" in e]
    check("desktop: no errors in the console", not ours, ours)
    d.t.close()


def test_drawing_manual(browser, ha):
    d = Drawing(browser, ha, "manual", 1400, 900, False)
    walls = d.js("d.c.plan.walls")
    d.tap(8.07, 4.6)
    check("manual walls: an old door keeps its place", d.js("d.sel?.id") == "front_door" and d.js("!d.$('#lado [data-k=w]')"))
    d.press("#ferr [data-modo=window]")
    d.tap(6.5, -.05)
    check("manual walls: a new window opens the wall without touching the YAML", d.js("d.alvo().cut") is True and d.js("d.c.plan.walls") == walls and d.valid())
    d.press("#desfaz")
    before = d.js("JSON.stringify(d.c)")
    d.tap(9.5, 5)
    d.press("#lado [data-a=recriar]")
    d.press("#dialogo button[value='1']")
    area = "(()=>{const k=document.createElement('living-floorplan-card');k.setConfig(JSON.parse(arg));return k._cfg.planta.paredes.reduce((s,p)=>s+(p[2]-p[0])*(p[3]-p[1]),0)})()"
    a, b = d.js(area, before), d.js(area, d.js("JSON.stringify(d.c)"))
    check("manual walls: rebuilding gives the same walls back", d.js("d.c.plan.walls") == "auto" and abs(a - b) < .08 and d.valid(), [round(a, 3), round(b, 3)])
    d.press("#desfaz")
    check("manual walls: and can be undone", d.js("JSON.stringify(d.c)") == before)
    d.t.close()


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
            for test in (test_drawing_phone, test_drawing_desktop, test_drawing_manual):
                print(f"\n{test.__name__}")
                test(browser, ha)
            browser.close()
    finally:
        if hasattr(ha, "proc"):
            ha.stop()
    print(f"\n{passed} passed, {len(failed)} failed", failed or "")
    sys.exit(bool(failed))


if __name__ == "__main__":
    main()
