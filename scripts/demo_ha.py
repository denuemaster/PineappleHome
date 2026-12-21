"""A tiny stand-in for Home Assistant with a made-up home, for demos, screenshots and development.

    python3 scripts/demo_ha.py            # listens on http://127.0.0.1:8124, any token works

Then connect PineappleHome to http://127.0.0.1:8124 with the token "demo". It speaks the parts of the HA
WebSocket API that PineappleHome uses (auth, get_states, subscribe_events, call_service, registries) and serves
a camera picture. Switching things changes their state, like the real thing. Nothing is saved.
"""
from __future__ import annotations

import asyncio
import copy
import json
import os
from datetime import datetime, timezone
from pathlib import Path

from aiohttp import WSMsgType, web

PORT = int(os.environ.get("PORT", "8124"))
CAM = Path(__file__).with_name("demo_camera.jpg")

AREAS = [("living_room", "Living Room", "mdi:sofa"), ("kitchen", "Kitchen", "mdi:countertop"),
         ("bedroom", "Bedroom", "mdi:bed"), ("office", "Office", "mdi:desk"), ("hallway", "Hallway", "mdi:door"),
         ("garden", "Garden", "mdi:tree")]
L = {"supported_color_modes": ["brightness"], "color_mode": "brightness"}
COVER = {"supported_features": 15}
CLIMATE = {"hvac_modes": ["off", "heat"], "min_temp": 7, "max_temp": 30, "target_temp_step": 0.5, "unit_of_measurement": "°C"}
TEMP = {"device_class": "temperature", "unit_of_measurement": "°C", "state_class": "measurement"}
HUM = {"device_class": "humidity", "unit_of_measurement": "%", "state_class": "measurement"}

# entity_id: (area, state, attributes)
HOME = {
    "light.living_room_ceiling": ("living_room", "on", {"friendly_name": "Living Room Ceiling", "brightness": 178, **L}),
    "light.living_room_floor_lamp": ("living_room", "on", {"friendly_name": "Living Room Floor Lamp", "brightness": 110, "icon": "mdi:floor-lamp", **L}),
    "light.living_room_tv_backlight": ("living_room", "off", {"friendly_name": "Living Room TV Backlight", "icon": "mdi:led-strip-variant", **L}),
    "switch.living_room_speaker": ("living_room", "on", {"friendly_name": "Living Room Speaker", "device_class": "outlet", "icon": "mdi:speaker"}),
    "cover.living_room_blinds": ("living_room", "open", {"friendly_name": "Living Room Blinds", "current_position": 70, **COVER}),
    "climate.living_room": ("living_room", "heat", {"friendly_name": "Living Room", "temperature": 21.5, "current_temperature": 20.8, "hvac_action": "heating", **CLIMATE}),
    "sensor.living_room_humidity": ("living_room", "46", {"friendly_name": "Living Room Humidity", **HUM}),
    "binary_sensor.living_room_terrace_door": ("living_room", "off", {"friendly_name": "Living Room Terrace Door", "device_class": "door"}),
    "light.kitchen_ceiling": ("kitchen", "off", {"friendly_name": "Kitchen Ceiling", "icon": "mdi:ceiling-light", **L}),
    "light.kitchen_counter": ("kitchen", "on", {"friendly_name": "Kitchen Counter", "brightness": 255, "icon": "mdi:led-strip-variant", **L}),
    "switch.kitchen_coffee_machine": ("kitchen", "off", {"friendly_name": "Kitchen Coffee Machine", "device_class": "outlet", "icon": "mdi:coffee-maker"}),
    "switch.kitchen_dishwasher": ("kitchen", "on", {"friendly_name": "Kitchen Dishwasher", "device_class": "outlet", "icon": "mdi:dishwasher"}),
    "sensor.kitchen_temperature": ("kitchen", "22.4", {"friendly_name": "Kitchen Temperature", **TEMP}),
    "binary_sensor.kitchen_leak": ("kitchen", "off", {"friendly_name": "Kitchen Leak", "device_class": "moisture"}),
    "light.bedroom_ceiling": ("bedroom", "off", {"friendly_name": "Bedroom Ceiling", **L}),
    "light.bedroom_bedside": ("bedroom", "on", {"friendly_name": "Bedroom Bedside", "brightness": 60, "icon": "mdi:lamp", **L}),
    "cover.bedroom_shutter": ("bedroom", "closed", {"friendly_name": "Bedroom Shutter", "current_position": 0, **COVER}),
    "climate.bedroom": ("bedroom", "heat", {"friendly_name": "Bedroom", "temperature": 18, "current_temperature": 18.6, "hvac_action": "idle", **CLIMATE}),
    "binary_sensor.bedroom_window": ("bedroom", "on", {"friendly_name": "Bedroom Window", "device_class": "window"}),
    "light.office_desk_lamp": ("office", "on", {"friendly_name": "Office Desk Lamp", "brightness": 204, "icon": "mdi:desk-lamp", **L}),
    "switch.office_printer": ("office", "off", {"friendly_name": "Office Printer", "icon": "mdi:printer"}),
    "fan.office_fan": ("office", "off", {"friendly_name": "Office Fan", "percentage": 0, "supported_features": 1}),
    "sensor.office_temperature": ("office", "23.1", {"friendly_name": "Office Temperature", **TEMP}),
    "sensor.office_humidity": ("office", "41", {"friendly_name": "Office Humidity", **HUM}),
    "lock.hallway_front_door": ("hallway", "locked", {"friendly_name": "Hallway Front Door"}),
    "light.hallway": ("hallway", "on", {"friendly_name": "Hallway", "brightness": 90, "icon": "mdi:ceiling-light", **L}),
    "binary_sensor.hallway_motion": ("hallway", "on", {"friendly_name": "Hallway Motion", "device_class": "motion"}),
    "cover.hallway_garage_door": ("hallway", "closed", {"friendly_name": "Garage Door", "device_class": "garage", "current_position": 0, "supported_features": 3}),
    "alarm_control_panel.home_alarm": ("hallway", "disarmed", {"friendly_name": "Home Alarm", "code_arm_required": False, "supported_features": 3}),
    "light.garden_path": ("garden", "off", {"friendly_name": "Garden Path Lights", "icon": "mdi:outdoor-lamp", **L}),
    "light.garden_string_lights": ("garden", "on", {"friendly_name": "Garden String Lights", "brightness": 140, "icon": "mdi:string-lights", **L}),
    "switch.garden_irrigation": ("garden", "off", {"friendly_name": "Garden Irrigation", "icon": "mdi:sprinkler"}),
    "sensor.garden_temperature": ("garden", "7.8", {"friendly_name": "Garden Temperature", **TEMP}),
    "camera.front_door": ("hallway", "idle", {"friendly_name": "Front Door"}),
    "weather.home": (None, "partlycloudy", {"friendly_name": "Home", "temperature": 8, "temperature_unit": "°C"}),
    "scene.movie_night": (None, "unknown", {"friendly_name": "Movie Night", "icon": "mdi:movie-open"}),
    "scene.good_morning": (None, "unknown", {"friendly_name": "Good Morning", "icon": "mdi:weather-sunset-up"}),
    "script.all_lights_off": (None, "off", {"friendly_name": "All Lights Off", "icon": "mdi:lightbulb-group-off"}),
    "event.front_door_bell": ("hallway", "unknown", {"friendly_name": "Front Door Bell", "event_types": ["ring"], "device_class": "doorbell"}),
}
SCENES = {
    "scene.movie_night": {"light.living_room_ceiling": ("off", {}), "light.living_room_floor_lamp": ("on", {"brightness": 50}),
                          "light.living_room_tv_backlight": ("on", {"brightness": 120}), "cover.living_room_blinds": ("closed", {"current_position": 0})},
    "scene.good_morning": {"cover.living_room_blinds": ("open", {"current_position": 100}), "cover.bedroom_shutter": ("open", {"current_position": 100}),
                           "switch.kitchen_coffee_machine": ("on", {}), "light.kitchen_counter": ("on", {"brightness": 255})},
}

now = lambda: datetime.now(timezone.utc).isoformat()  # noqa: E731
STATES = {e: {"entity_id": e, "state": s, "attributes": a, "last_changed": now(), "last_updated": now()} for e, (_, s, a) in HOME.items()}
SUBS: list = []


def set_state(eid: str, state: str | None = None, **attrs) -> None:
    old = copy.deepcopy(STATES[eid])
    new = STATES[eid]
    if state is not None and state != new["state"]:
        new["state"], new["last_changed"] = state, now()
    new["attributes"].update(attrs)
    new["last_updated"] = now()
    for ws, sid in list(SUBS):
        asyncio.ensure_future(ws.send_json({"id": sid, "type": "event", "event": {
            "event_type": "state_changed", "data": {"entity_id": eid, "old_state": old, "new_state": copy.deepcopy(new)}}}))


def service(domain: str, svc: str, ids: list[str], data: dict) -> None:
    for eid in ids:
        if eid not in STATES:
            raise ValueError(f"unknown entity {eid}")
        d, cur = eid.split(".")[0], STATES[eid]
        if svc == "toggle":
            svc = "turn_off" if cur["state"] in ("on", "open") else "turn_on"
            if d == "cover":
                svc = "close_cover" if cur["state"] == "open" else "open_cover"
        if d in ("scene", "script") and svc == "turn_on":
            if eid == "script.all_lights_off":
                for x in STATES:
                    if x.startswith("light.") and STATES[x]["state"] == "on":
                        set_state(x, "off")
            for x, (s, a) in SCENES.get(eid, {}).items():
                set_state(x, s, **a)
            continue
        if svc == "turn_on":
            a = {}
            if "brightness" in data:
                a["brightness"] = int(data["brightness"])
            elif "brightness_pct" in data:
                a["brightness"] = round(float(data["brightness_pct"]) * 2.55)
            elif d == "light" and not cur["attributes"].get("brightness"):
                a["brightness"] = 255
            if d == "fan":
                a["percentage"] = int(data.get("percentage", cur["attributes"].get("percentage") or 50))
            set_state(eid, "on", **a)
        elif svc == "turn_off":
            set_state(eid, "off", **({"brightness": None} if d == "light" else {"percentage": 0} if d == "fan" else {}))
        elif svc == "set_percentage":
            p = int(data.get("percentage", 0))
            set_state(eid, "on" if p else "off", percentage=p)
        elif svc == "open_cover":
            set_state(eid, "open", current_position=100)
        elif svc == "close_cover":
            set_state(eid, "closed", current_position=0)
        elif svc == "set_cover_position":
            p = int(data.get("position", 0))
            set_state(eid, "open" if p else "closed", current_position=p)
        elif svc == "set_temperature":
            set_state(eid, None, temperature=float(data["temperature"]),
                      hvac_action="heating" if float(data["temperature"]) > cur["attributes"]["current_temperature"] else "idle")
        elif svc == "set_hvac_mode":
            set_state(eid, data.get("hvac_mode", "off"), hvac_action="off" if data.get("hvac_mode") == "off" else "idle")
        elif svc in ("lock", "unlock", "open"):
            set_state(eid, {"lock": "locked", "unlock": "unlocked", "open": "open"}[svc])
        elif svc.startswith("alarm_arm_"):
            set_state(eid, "armed_" + svc[len("alarm_arm_"):])
        elif svc == "alarm_disarm":
            set_state(eid, "disarmed")
        elif svc == "stop_cover":
            pass
        else:
            raise ValueError(f"{domain}.{svc} is not part of the demo")


async def websocket(request: web.Request):
    ws = web.WebSocketResponse(heartbeat=30)
    await ws.prepare(request)
    await ws.send_json({"type": "auth_required", "ha_version": "2026.12.0"})
    msg = await ws.receive_json()
    if msg.get("type") != "auth" or not msg.get("access_token"):
        await ws.send_json({"type": "auth_invalid", "message": "Invalid access token"})
        return ws
    await ws.send_json({"type": "auth_ok", "ha_version": "2026.12.0"})
    reg = [{"entity_id": e, "area_id": a, "device_id": None, "platform": "demo", "disabled_by": None,
            "hidden_by": None, "entity_category": None} for e, (a, _, _) in HOME.items()]
    try:
        async for m in ws:
            if m.type != WSMsgType.TEXT:
                break
            d = json.loads(m.data)
            i, t = d.get("id"), d.get("type")
            ok = lambda r=None: ws.send_json({"id": i, "type": "result", "success": True, "result": r})  # noqa: E731
            if t == "subscribe_events":
                SUBS.append((ws, i))
                await ok()
            elif t == "get_states":
                await ok(list(STATES.values()))
            elif t == "config/area_registry/list":
                await ok([{"area_id": a, "name": n, "icon": ic} for a, n, ic in AREAS])
            elif t == "config/device_registry/list":
                await ok([])
            elif t == "config/entity_registry/list":
                await ok(reg)
            elif t == "config/entity_registry/get":
                await ok({"entity_id": d.get("entity_id"), "platform": "demo"})
            elif t == "call_service":
                ids = (d.get("target") or {}).get("entity_id") or (d.get("service_data") or {}).get("entity_id") or []
                try:
                    service(d["domain"], d["service"], [ids] if isinstance(ids, str) else list(ids), d.get("service_data") or {})
                    await ok({"context": {}})
                except (ValueError, KeyError) as e:
                    await ws.send_json({"id": i, "type": "result", "success": False, "error": {"code": "demo", "message": str(e)}})
            elif t == "ping":
                await ws.send_json({"id": i, "type": "pong"})
            else:
                await ok(None)
    finally:
        SUBS[:] = [x for x in SUBS if x[0] is not ws]
    return ws


async def camera(request: web.Request):
    return web.Response(body=CAM.read_bytes(), content_type="image/jpeg")


async def camera_stream(request: web.Request):
    r = web.StreamResponse(headers={"Content-Type": "multipart/x-mixed-replace; boundary=frame"})
    await r.prepare(request)
    img = CAM.read_bytes()
    while True:
        await r.write(b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: %d\r\n\r\n" % len(img) + img + b"\r\n")
        await asyncio.sleep(1)


app = web.Application()
app.router.add_get("/api/websocket", websocket)
app.router.add_get("/api/camera_proxy/{eid}", camera)
app.router.add_get("/api/camera_proxy_stream/{eid}", camera_stream)

if __name__ == "__main__":
    print(f"Demo Home Assistant on http://127.0.0.1:{PORT} (token: anything, e.g. demo)")
    web.run_app(app, host="127.0.0.1", port=PORT, print=None)
