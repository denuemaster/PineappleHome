"""Turn the saved configuration plus the current HA states into what a wall panel needs."""
from __future__ import annotations

import re

DOMAINS = ("light", "switch", "fan", "cover", "climate", "lock", "alarm_control_panel", "binary_sensor", "sensor",
           "input_boolean", "humidifier", "valve", "scene", "script", "camera", "weather", "event")
ITEM_DOMAINS = ("light", "switch", "fan", "cover", "climate", "lock", "alarm_control_panel", "binary_sensor", "sensor",
                "input_boolean", "humidifier", "valve")
CONTACT = {"door", "window", "garage_door", "opening"}
MOTION = {"motion", "occupancy", "presence"}
ALERT = {"moisture", "smoke", "gas", "carbon_monoxide", "safety", "problem", "tamper", "sound"}
KINDS = ["light", "switch", "outlet", "fan", "cover", "garage", "pulse", "climate", "lock", "alarm", "contact",
         "motion", "alert", "sensor", "binary"]
ORDER = ["lock", "alarm", "garage", "pulse", "light", "climate", "cover", "fan", "outlet", "switch", "contact",
         "motion", "alert", "sensor", "binary"]
KIND_ICONS = {
    "light": "lightbulb", "switch": "toggle-switch", "outlet": "power-socket-de", "fan": "fan", "cover": "window-shutter",
    "garage": "garage", "pulse": "gesture-tap-button", "climate": "thermostat", "lock": "lock", "alarm": "shield-home",
    "contact": "window-closed-variant", "motion": "motion-sensor", "alert": "alert", "sensor": "thermometer",
    "binary": "checkbox-blank-circle-outline",
}
AREA_ICONS = [
    (r"wohn|living|lounge", "sofa"), (r"küche|kuche|kitchen", "countertop"), (r"schlaf|bed", "bed"),
    (r"kind|child|kid|nursery", "teddy-bear"), (r"spiel|play", "toy-brick"), (r"bad|bath|wc|toilet|dusch", "shower"),
    (r"büro|buro|office|arbeit|study", "desk"), (r"ess|dining", "silverware-fork-knife"), (r"flur|diele|hall|eingang|entr", "door"),
    (r"treppe|stair", "stairs"), (r"garage", "garage"), (r"garten|garden|außen|aussen|outdoor|terrass|patio|balkon|balcony", "tree"),
    (r"keller|basement|cellar", "stairs-down"), (r"wasch|laundry|hauswirt|utility", "washing-machine"), (r"gäste|guest", "bed-outline"),
]


def kind_of(entity_id: str, attrs: dict) -> str:
    domain, dc = entity_id.split(".")[0], attrs.get("device_class")
    if domain == "switch":
        return "outlet" if dc == "outlet" else "switch"
    if domain == "cover":
        return "garage" if dc in ("garage", "gate") else "cover"
    if domain == "binary_sensor":
        return "contact" if dc in CONTACT else "motion" if dc in MOTION else "alert" if dc in ALERT else "binary"
    return {"light": "light", "fan": "fan", "climate": "climate", "lock": "lock", "alarm_control_panel": "alarm",
            "sensor": "sensor", "input_boolean": "switch", "humidifier": "switch", "valve": "cover"}.get(domain, "binary")


def icon_name(icon: str | None) -> str | None:
    if not icon:
        return None
    return icon.split(":", 1)[1] if ":" in icon else icon


def default_icon(kind: str, attrs: dict) -> str:
    dc = attrs.get("device_class")
    if kind == "contact":
        return "door" if dc == "door" else "garage" if dc == "garage_door" else "window-closed-variant"
    if kind == "sensor" and dc == "humidity":
        return "water-percent"
    return KIND_ICONS.get(kind, "help-circle")


def area_icon(name: str) -> str:
    return next((i for p, i in AREA_ICONS if re.search(p, name.lower())), "home-outline")


def strip_room(name: str, room: str) -> str:
    """'Licht Wohnzimmer' in room 'Wohnzimmer' -> 'Licht' (the room is shown already)."""
    out = re.sub(r"(?i)(?<!\w)" + re.escape(room) + r"(?!\w)", "", name).strip(" -_·:,")
    return re.sub(r"\s{2,}", " ", out) or name


def friendly(states: dict, eid: str) -> str:
    return ((states.get(eid) or {}).get("a") or {}).get("friendly_name") or eid


def item_public(it: dict, states: dict, room: str | None) -> dict:
    eid = it["entity"]
    attrs = (states.get(eid) or {}).get("a") or {}
    kind = it.get("kind") or kind_of(eid, attrs)
    name = it.get("name") or (strip_room(friendly(states, eid), room) if room else friendly(states, eid))
    out = {"entity": eid, "name": name, "icon": icon_name(it.get("icon")) or icon_name(attrs.get("icon")) or default_icon(kind, attrs),
           "kind": kind}
    if attrs.get("device_class"):
        out["dc"] = attrs["device_class"]
    confirm = it.get("confirm")
    if confirm is None and kind in ("lock", "garage"):
        confirm = True
    if confirm:
        out["confirm"] = confirm
    return out


SIDEBAR = ("auto", "show", "hide")
BG_TYPES = ("rooms", "sun", "gradient", "image")
HOME_MODES = ("all", "favorites")
HOME_GROUPS = ("rooms", "none")


def home_public(home: dict, rooms: list[dict]) -> dict:
    """What the Home page shows: all rooms or only favourites, grouped by room or as one list, cameras or not."""
    shown = {i["entity"] for r in rooms for i in r["items"]}
    return {"mode": home.get("mode") if home.get("mode") in HOME_MODES else "all",
            "group": home.get("group") if home.get("group") in HOME_GROUPS else "rooms",
            "cams": home.get("cams") is not False,
            "favs": [e for e in dict.fromkeys(home.get("favs") or []) if e in shown]}


def build(cfg: dict, states: dict, icons: dict) -> tuple[dict, list[dict], set[str], set[str]]:
    """Returns (public layout, camera list for the server, allowed entities, fixed actions)."""
    panel = cfg.get("panel") or {}
    lang = panel.get("lang") or "de"
    rooms = []
    ents: set[str] = set()
    for r in cfg.get("rooms") or []:
        items = [item_public(it, states, r.get("name")) for it in r.get("items") or [] if it.get("entity")]
        ents.update(i["entity"] for i in items)
        rooms.append({"id": r["id"], "name": r.get("name") or "?", "icon": icon_name(r.get("icon")) or area_icon(r.get("name", "")),
                      "items": items})
    scenes, fixed = [], set()
    for s in cfg.get("scenes") or []:
        base = {"id": s.get("id"), "name": s.get("name") or friendly(states, s.get("entity", "")), "color": s.get("color") or "#FF9F0A",
                "icon": icon_name(s.get("icon")) or icon_name(((states.get(s.get("entity", "")) or {}).get("a") or {}).get("icon")) or "palette",
                "confirm": s.get("confirm") or None, "fav": s.get("fav") is not False}
        if s.get("entity"):
            base["entity"] = s["entity"]
            ents.add(s["entity"])
        elif s.get("action") and "." in s["action"]:
            base.update(action=s["action"], target=s.get("target") or {}, data=s.get("data") or {})
            fixed.add(canon(s["action"], base["target"], base["data"]))
        else:
            continue
        scenes.append(base)
    cams = []
    for c in cfg.get("cameras") or []:
        if c.get("entity") or (c.get("go2rtc") and c.get("stream")):
            cams.append({**c, "name": c.get("name") or friendly(states, c.get("entity", "")) or c.get("stream")})
    alarm = (cfg.get("alarm") or {}).get("entity") or None
    door = cfg.get("doorbell") or {}
    ring_cam = next((i for i, c in enumerate(cams) if c.get("id") and c.get("id") == door.get("camera")), None)
    for x in (panel.get("weather"), panel.get("outside"), alarm):
        if x:
            ents.add(x)
    names = {"help-circle", *(i["icon"] for r in rooms for i in r["items"]), *(r["icon"] for r in rooms), *(s["icon"] for s in scenes)}
    pin = str((cfg.get("alarm") or {}).get("pin") or "")
    public = {
        "title": panel.get("title") or ("Zuhause" if lang == "de" else "Home"),
        "lang": lang,
        "rooms": rooms,
        "scenes": scenes,
        "cams": [{"i": i, "name": c["name"], "hidden": bool(c.get("hidden"))} for i, c in enumerate(cams)],
        "weather": panel.get("weather") or None,
        "outside": panel.get("outside") or None,
        "home": home_public(cfg.get("home") or {}, rooms),
        "sidebar": panel.get("sidebar") if panel.get("sidebar") in SIDEBAR else "auto",
        "bg": panel.get("bg") if isinstance(panel.get("bg"), dict) and panel["bg"].get("type") in BG_TYPES else {"type": "rooms"},
        "alarm": alarm if pin else None,
        "codelen": len(pin),
        "armdelay": int((cfg.get("alarm") or {}).get("delay") or 60),
        "ring": {"cam": ring_cam} if door.get("entity") else None,
        "icons": {n: icons[n] for n in names if n in icons},
    }
    return public, cams, ents, fixed


def canon(action: str, target, data) -> str:
    import json
    return json.dumps({"a": action, "t": target or {}, "d": data or {}}, sort_keys=True, default=str)


def rooms_from_areas(areas: list, devices: list, entities: list, states: dict, wanted: set | None = None) -> list[dict]:
    """Rooms with their devices from HA's area/device/entity registries (used by 'import from Home Assistant')."""
    dev_area = {d["id"]: d.get("area_id") for d in devices}
    by_area: dict[str, list[str]] = {}
    for e in entities:
        eid = e["entity_id"]
        dom = eid.split(".")[0]
        if dom not in ITEM_DOMAINS or e.get("disabled_by") or e.get("hidden_by") or e.get("entity_category"):
            continue
        area = e.get("area_id") or dev_area.get(e.get("device_id"))
        if not area or (wanted and area not in wanted):
            continue
        attrs = (states.get(eid) or {}).get("a") or {}
        if dom == "sensor" and attrs.get("device_class") not in ("temperature", "humidity"):
            continue
        by_area.setdefault(area, []).append(eid)
    rooms = []
    for a in areas:
        ids = by_area.get(a["area_id"])
        if not ids:
            continue
        items = [{"entity": x} for x in ids]
        items.sort(key=lambda i: (ORDER.index(kind_of(i["entity"], (states.get(i["entity"]) or {}).get("a") or {})),
                                  friendly(states, i["entity"]).lower()))
        rooms.append({"id": "a-" + a["area_id"], "name": a["name"], "icon": icon_name(a.get("icon")) or area_icon(a["name"]),
                      "items": items})
    return rooms
