"""Sobe um Home Assistant temporario com o card instalado e cria o painel de teste."""
import asyncio
import json
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import aiohttp

import plan

HERE = Path(__file__).resolve().parent
# a porta padrao: com outra, o HA abre uma janela pedindo para confirmar a mudanca
PORT = 8123
BASE = f"http://localhost:{PORT}"
DASH = "test-home"
_open = urllib.request.build_opener(urllib.request.ProxyHandler({})).open

THEMES = """\
test_warm:
  modes:
    dark:
      state-active-color: "#ffe2a0"
test_green:
  modes:
    dark:
      state-active-color: "#00c060"
"""


class HomeAssistant:
    def start(self):
        with socket.socket() as probe:
            if probe.connect_ex(("localhost", PORT)) == 0:
                raise SystemExit(f"Port {PORT} is in use. Stop the other Home Assistant first.")
        # a pasta fica no diretorio temporario do sistema; nada e apagado aqui
        self.dir = Path(tempfile.mkdtemp(prefix="floorplan-ha-"))
        self.card = plan.wired()
        ids = plan.entities(self.card)
        shutil.copytree(HERE / "custom_components", self.dir / "custom_components")
        (self.dir / "www").mkdir()
        shutil.copy(plan.ROOT / "dist/living-floorplan-card.js", self.dir / "www")
        (self.dir / "themes.yaml").write_text(THEMES)
        conf = {
            "homeassistant": {"name": "Test", "unit_system": "metric", "time_zone": "UTC", "latitude": 0, "longitude": 0, "language": "en"},
            "http": {},
            "config": {},
            "api": {},
            "switch": [{"platform": "fake_home", "entities": ids["switch"]}],
            "climate": [{"platform": "fake_home", "entities": ids["climate"]}],
            "input_boolean": {e.split(".")[1]: {} for e in ids["input_boolean"]},
        }
        # JSON tambem e YAML; so o !include precisa ir a parte
        text = "".join(f"{k}: {json.dumps(v)}\n" for k, v in conf.items())
        (self.dir / "configuration.yaml").write_text(text + "frontend:\n  themes: !include themes.yaml\n")
        self.log = open(self.dir / "output.log", "w")
        self.proc = subprocess.Popen([Path(sys.executable).parent / "hass", "-c", self.dir], stdout=self.log, stderr=subprocess.STDOUT)
        for _ in range(180):
            if self.proc.poll() is not None:
                break
            try:
                _open(BASE + "/api/onboarding", timeout=2).read()
                break
            except OSError:
                time.sleep(1)
        else:
            raise SystemExit(f"Home Assistant did not start, see {self.dir}/output.log")
        if self.proc.poll() is not None:
            raise SystemExit(f"Home Assistant stopped, see {self.dir}/output.log")
        time.sleep(3)
        asyncio.run(self._prepare(ids))

    def stop(self):
        self.proc.terminate()
        self.proc.wait(60)

    async def _prepare(self, ids):
        async with aiohttp.ClientSession() as s:
            cid = BASE + "/"
            user = {"client_id": cid, "name": "Test", "username": "test", "password": "test-only", "language": "en"}
            code = (await (await s.post(BASE + "/api/onboarding/users", json=user)).json())["auth_code"]
            tk = await (await s.post(BASE + "/auth/token", data={"grant_type": "authorization_code", "code": code, "client_id": cid})).json()
            self.head = {"Authorization": "Bearer " + tk["access_token"], "Content-Type": "application/json"}
            for step in ("core_config", "analytics"):
                await s.post(f"{BASE}/api/onboarding/{step}", headers=self.head)
            await s.post(BASE + "/api/onboarding/integration", headers=self.head, json={"client_id": cid, "redirect_uri": cid})
            self.tokens = {**tk, "hassUrl": BASE, "clientId": cid, "expires": 0}
            ws = await s.ws_connect(BASE + "/api/websocket")
            await ws.receive_json()
            await ws.send_json({"type": "auth", "access_token": tk["access_token"]})
            await ws.receive_json()
            n = 0

            async def call(kind, **data):
                nonlocal n
                n += 1
                await ws.send_json({"id": n, "type": kind, **data})
                answer = await ws.receive_json()
                if not answer.get("success"):
                    raise SystemExit(f"{kind}: {answer}")
                return answer["result"]

            token = await call("auth/long_lived_access_token", client_name="tests", lifespan=1)
            self.head["Authorization"] = "Bearer " + token
            await call("lovelace/resources/create", res_type="module", url="/local/living-floorplan-card.js?v=1")
            await call("lovelace/dashboards/create", url_path=DASH, title="Test", mode="storage", show_in_sidebar=True, require_admin=False)
            card = self.card
            bad = {**card, "lights": [{"id": "x", "room": "nowhere", "type": "spot", "points": "1 1"}]}

            def view(path, *cards):
                return {"path": path, "title": path, "type": "sections", "max_columns": 2, "sections": [{"type": "grid", "column_span": 2, "cards": list(cards)}]}

            views = [
                view("start", {"type": "heading", "heading": "Start"}),
                view("home", card),
                view("two", {**card, "height": 600}, {**card, "height": 600, "rotation": 0}),
                view("bad", bad),
                view("example", plan.example()),
                view("draw", plan.example()),
                view("phone", plan.example()),
                view("manual", plan.manual()),
            ]
            await call("lovelace/config/save", url_path=DASH, config={"views": views})
        for e in ids["binary_sensor"]:
            self.state(e, "off", device_class="door")
        self.state(plan.SUN, "above_horizon")
        self.state("sun.sun", "above_horizon")  # usado pelo exemplo; sem a integracao, nada o altera
        self.state(plan.TV, "off")
        self.service("switch/turn_on", entity_id=plan.SCREEN)
        self.service("frontend/set_theme", name="test_warm", mode="dark")
        self.service("frontend/set_theme", name="test_warm")

    def _api(self, path, data=None):
        body = None if data is None else json.dumps(data).encode()
        return json.load(_open(urllib.request.Request(f"{BASE}/api/{path}", body, self.head)))

    def state(self, entity, value, /, **attributes):
        return self._api("states/" + entity, {"state": value, "attributes": attributes})

    def get(self, entity):
        return self._api("states/" + entity)

    def service(self, action, /, **data):
        return self._api("services/" + action, data)
