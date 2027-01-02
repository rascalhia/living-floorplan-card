"""O apartamento de exemplo do card, com entidades inventadas."""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SUN, TV, SCREEN = "sensor.fake_sun", "sensor.fake_tv", "switch.fake_screen"


def example():
    js = "import {exemplo} from './src/exemplo.js';console.log(JSON.stringify(exemplo()))"
    out = subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT)
    return {"type": "custom:living-floorplan-card", **json.loads(out), "bottom_gap": 100}


def manual():
    """O mesmo apartamento com as paredes escritas a mao, como na v1.0.0."""
    return json.loads((ROOT / "test/manual-walls.json").read_text())


def wired():
    c = example()
    for light in c["lights"]:
        light["entity"] = f"switch.{light['id']}"
    for climate in c["climates"]:
        climate["entity"] = f"climate.{climate['room']}"
    for opening in c["openings"][:3]:  # as portas internas e as passagens ficam sem sensor
        opening["entity"] = f"binary_sensor.{opening['id']}"
    for room in c["rooms"]:
        if room["id"] in ("bedroom", "living"):
            room["presence"] = f"input_boolean.{room['id']}_presence"
    # o sol e a TV sao sensores comuns: o teste decide o estado, sem uma integracao que o corrija depois
    c["sun"] = SUN
    c["tv"] = {"entity": TV, "position": "7.9 4 .96"}
    c["pause_airflow"] = [{"entity": SCREEN, "state": "off"}]
    return c


def entities(c):
    return {
        "switch": [x["entity"] for x in c["lights"]] + [SCREEN],
        "climate": [x["entity"] for x in c["climates"]],
        "input_boolean": [r["presence"] for r in c["rooms"] if r.get("presence")],
        "binary_sensor": [x["entity"] for x in c["openings"] if x.get("entity")],
    }
