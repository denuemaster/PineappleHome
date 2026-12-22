"""PineappleHome: a light wall panel for Home Assistant, as its own small server (Docker or plain Python).

  /        the wall panel (tablets; access with ?key=… once, then a cookie)
  /admin   settings: Home Assistant connection, rooms, devices, scenes, cameras, alarm, doorbell

Everything lives in DATA (default ./data, /data in Docker): config.json (incl. the HA token) and secret.
The HA token never reaches a browser. Tablets only get the entities of the panel and may only run its actions.
"""
from __future__ import annotations

import asyncio
import gzip
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import time
from pathlib import Path

from aiohttp import ClientError, ClientSession, ClientTimeout, WSMsgType, web

import layout

HERE = Path(__file__).resolve().parent
STATIC = HERE / "static"
DATA = Path(os.environ.get("PINEAPPLEHOME_DATA", HERE.parent / "data"))
PORT = int(os.environ.get("PORT", "8080"))
VERSION = "0.4.1"
log = logging.getLogger("pineapplehome")
NA = ("unavailable", "unknown")

SERVICES = {
    "light": {"toggle", "turn_on", "turn_off"},
    "switch": {"toggle", "turn_on", "turn_off"},
    "fan": {"toggle", "turn_on", "turn_off"},
    "input_boolean": {"toggle", "turn_on", "turn_off"},
    "humidifier": {"toggle", "turn_on", "turn_off"},
    "cover": {"open_cover", "close_cover", "stop_cover", "set_cover_position", "toggle"},
    "valve": {"open_valve", "close_valve", "toggle"},
    "climate": {"set_temperature", "set_hvac_mode"},
    "lock": {"lock", "unlock"},
    "alarm_control_panel": {"alarm_disarm"},     # arming only through the countdown (/api/arm)
    "scene": {"turn_on"},
    "script": {"turn_on"},
}
DATA_KEYS = {"brightness_pct", "temperature", "hvac_mode", "position"}


# ====================================================================== storage
class Store:
    def __init__(self) -> None:
        DATA.mkdir(parents=True, exist_ok=True)
        self.path = DATA / "config.json"
        sec = DATA / "secret"
        if not sec.exists():
            sec.write_text(secrets.token_hex(32))
            os.chmod(sec, 0o600)
        self.secret = sec.read_text().strip().encode()
        self.cfg = json.loads(self.path.read_text()) if self.path.exists() else {}
        self.cfg.setdefault("ha", {"url": "", "token": "", "verify_ssl": True})
        self.cfg.setdefault("panel", {"title": "", "lang": "de"})
        self.cfg["panel"].setdefault("key", secrets.token_urlsafe(12))
        for k in ("rooms", "scenes", "cameras"):
            self.cfg.setdefault(k, [])
        self.cfg.setdefault("alarm", {"entity": "", "pin": "", "delay": 60})
        self.cfg.setdefault("doorbell", {"entity": "", "camera": "", "seconds": 60})
        self.save()

    def save(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.cfg, ensure_ascii=False, indent=1))
        os.chmod(tmp, 0o600)
        os.replace(tmp, self.path)


store = Store()
ICONS: dict[str, str] = json.load(gzip.open(HERE / "mdi.json.gz", "rt"))
ICON_NAMES = sorted(ICONS)
WALLPAPER = DATA / "wallpaper.jpg"


# ====================================================================== Home Assistant
class HA:
    def __init__(self) -> None:
        self.states: dict[str, dict] = {}
        self.online, self.error, self.version = False, "", ""
        self.ws = None
        self.n = 0
        self.pending: dict[int, asyncio.Future] = {}
        self.task: asyncio.Task | None = None
        self.on_snapshot = lambda: None
        self.on_state = lambda eid, new, old: None

    @property
    def url(self) -> str:
        return (store.cfg["ha"].get("url") or "").rstrip("/")

    def restart(self) -> None:
        if self.task:
            self.task.cancel()
        self.online, self.error = False, ""
        if self.url and store.cfg["ha"].get("token"):
            self.task = asyncio.create_task(self.run())
        else:
            self.error = "not_configured"

    async def send(self, msg: dict, timeout: float = 15) -> dict:
        if not self.ws:
            raise ConnectionError("Home Assistant nicht verbunden")
        self.n += 1
        msg["id"] = self.n
        fut = asyncio.get_running_loop().create_future()
        self.pending[self.n] = fut
        await self.ws.send_json(msg)
        try:
            return await asyncio.wait_for(fut, timeout)
        finally:
            self.pending.pop(msg["id"], None)

    async def cmd(self, type_: str, **kw) -> list | dict:
        r = await self.send({"type": type_, **kw}, 30)
        if not r.get("success"):
            raise RuntimeError((r.get("error") or {}).get("message", "Fehler"))
        return r["result"]

    async def run(self) -> None:
        url = re.sub(r"^http", "ws", self.url) + "/api/websocket"
        while True:
            try:
                async with ClientSession(timeout=ClientTimeout(total=None, sock_connect=10)) as s:
                    async with s.ws_connect(url, heartbeat=30, ssl=None if store.cfg["ha"].get("verify_ssl", True) else False,
                                            max_msg_size=0) as ws:
                        hello = await ws.receive_json()
                        self.version = hello.get("ha_version", "")
                        await ws.send_json({"type": "auth", "access_token": store.cfg["ha"]["token"]})
                        r = await ws.receive_json()
                        if r.get("type") != "auth_ok":
                            self.error = "auth_invalid"
                            log.warning("HA: Token abgelehnt")
                            await asyncio.sleep(30)
                            continue
                        self.ws = ws
                        reader = asyncio.create_task(self.read(ws))
                        await self.send({"type": "subscribe_events", "event_type": "state_changed"})
                        st = await self.send({"type": "get_states"}, 60)
                        self.states = {x["entity_id"]: slim(x) for x in st["result"]
                                       if x["entity_id"].split(".")[0] in layout.DOMAINS}
                        self.online, self.error = True, ""
                        log.info("mit HA %s verbunden, %d Entitäten", self.version, len(self.states))
                        self.on_snapshot()
                        await reader
            except asyncio.CancelledError:
                self.online, self.ws = False, None
                raise
            except Exception as e:  # noqa: BLE001
                self.error = self.error if self.error == "auth_invalid" else "unreachable"
                log.warning("HA-Verbindung: %s", e)
            self.online, self.ws = False, None
            for f in self.pending.values():
                if not f.done():
                    f.set_exception(ConnectionError("HA getrennt"))
            self.on_snapshot()
            await asyncio.sleep(5)

    async def read(self, ws) -> None:
        async for m in ws:
            if m.type != WSMsgType.TEXT:
                break
            d = json.loads(m.data)
            if d.get("type") == "event":
                ev = d["event"].get("data", {})
                e = ev.get("entity_id", "")
                if e.split(".")[0] not in layout.DOMAINS:
                    continue
                old = self.states.get(e)
                ns = ev.get("new_state")
                new = slim(ns) if ns else None
                if new:
                    self.states[e] = new
                else:
                    self.states.pop(e, None)
                self.on_state(e, new, old)
            elif d.get("id") in self.pending:
                f = self.pending[d["id"]]
                if not f.done():
                    f.set_result(d)

    async def call(self, domain: str, service: str, target: dict, data: dict) -> None:
        if not self.online:
            raise ConnectionError("Home Assistant nicht erreichbar")
        r = await self.send({"type": "call_service", "domain": domain, "service": service,
                             "target": target or {}, "service_data": data or {}})
        if not r.get("success"):
            raise RuntimeError((r.get("error") or {}).get("message", "Fehler"))

    def headers(self) -> dict:
        return {"Authorization": "Bearer " + store.cfg["ha"]["token"]}


def slim(s: dict) -> dict:
    a = {k: v for k, v in (s.get("attributes") or {}).items() if k not in ("entity_picture", "forecast", "attribution")}
    r = {"s": s["state"], "a": a}
    try:
        from datetime import datetime
        r["lc"] = int(datetime.fromisoformat(s["last_changed"].replace("Z", "+00:00")).timestamp() * 1000)
    except (KeyError, TypeError, ValueError):
        pass
    return r


async def test_ha(url: str, token: str, verify: bool) -> dict:
    url = url.rstrip("/")
    if not re.match(r"^https?://", url):
        return {"ok": False, "error": "bad_url"}
    try:
        async with ClientSession(timeout=ClientTimeout(total=12)) as s:
            async with s.ws_connect(re.sub(r"^http", "ws", url) + "/api/websocket", ssl=None if verify else False) as ws:
                hello = await ws.receive_json()
                await ws.send_json({"type": "auth", "access_token": token})
                r = await ws.receive_json()
                if r.get("type") != "auth_ok":
                    return {"ok": False, "error": "auth_invalid"}
                return {"ok": True, "version": hello.get("ha_version", "")}
    except Exception as e:  # noqa: BLE001
        log.info("Verbindungstest: %s", e)
        return {"ok": False, "error": "unreachable", "detail": str(e)[:200]}


ha = HA()


# ====================================================================== panel state
class Panel:
    def __init__(self) -> None:
        self.public = "{}"
        self.layout: dict = {}
        self.cams: list[dict] = []
        self.entities: set[str] = set()
        self.fixed: set[str] = set()
        self.queues: set[asyncio.Queue] = set()
        self.arm: dict = {}
        self.ring: dict | None = None
        self.ring_task: asyncio.Task | None = None
        self.fails, self.lock_until = 0, 0.0

    def rebuild(self, reload: bool = True) -> None:
        pub, cams, ents, fixed = layout.build(store.cfg, ha.states, ICONS)
        text = json.dumps(pub, ensure_ascii=False, separators=(",", ":"))
        changed = text != self.public
        self.public, self.layout, self.cams, self.entities, self.fixed = text, pub, cams, ents, fixed
        if changed and reload:
            self.broadcast({"type": "reload"})

    def snapshot(self) -> dict:
        return {"type": "snapshot", "states": {e: ha.states[e] for e in self.entities if e in ha.states},
                "online": ha.online, "arm": self.arm_info(), "ring": self.ring}

    def broadcast(self, msg: dict) -> None:
        for q in list(self.queues):
            if q.qsize() < 500:
                q.put_nowait(msg)

    def on_state(self, eid: str, new: dict | None, old: dict | None) -> None:
        if eid == (store.cfg.get("doorbell") or {}).get("entity"):
            self.check_ring(eid, new, old)
        if eid in self.entities:
            self.broadcast({"type": "state", "entity_id": eid, "state": new})

    # ---------------------------------------------------------------- doorbell
    def check_ring(self, eid: str, new: dict | None, old: dict | None) -> None:
        if not new or new["s"] in NA:
            return
        if eid.startswith("event."):
            rang = old is not None and old["s"] != new["s"]
        else:
            rang = new["s"] == "on" and (old is None or old["s"] != "on")
        if rang:
            self.start_ring()

    def start_ring(self) -> None:
        secs = int((store.cfg.get("doorbell") or {}).get("seconds") or 60)
        t = int(time.time() * 1000)
        self.ring = {"cam": (self.layout.get("ring") or {}).get("cam"), "until": t + secs * 1000, "at": t}
        self.broadcast({"type": "ring", "ring": self.ring})
        if self.ring_task:
            self.ring_task.cancel()

        async def end() -> None:
            await asyncio.sleep(secs)
            self.ring_task = None
            self.stop_ring()
        self.ring_task = asyncio.create_task(end())

    def stop_ring(self) -> None:
        if self.ring_task:
            self.ring_task.cancel()
            self.ring_task = None
        if self.ring:
            self.ring = None
            self.broadcast({"type": "ring", "ring": None})

    # ---------------------------------------------------------------- actions
    def allowed(self, domain: str, service: str, target: dict, data: dict) -> bool:
        if layout.canon(f"{domain}.{service}", target, data) in self.fixed:
            return True
        ent = (target or {}).get("entity_id")
        if not isinstance(ent, str) or ent not in self.entities or ent.split(".")[0] != domain:
            return False
        if service not in SERVICES.get(domain, ()):
            return False
        return not (set(data or {}) - DATA_KEYS)

    @property
    def pin(self) -> str:
        return str((store.cfg.get("alarm") or {}).get("pin") or "")

    def check_pin(self, code) -> dict | None:
        left = self.lock_until - time.monotonic()
        if left > 0:
            return {"ok": False, "error": "locked", "wrong": True, "lock": int(left) + 1}
        if self.pin and isinstance(code, str) and hmac.compare_digest(code.encode(), self.pin.encode()):
            self.fails = 0
            return None
        self.fails += 1
        log.warning("Alarm: falsche PIN (%d)", self.fails)
        if self.fails >= 5:
            self.fails, self.lock_until = 0, time.monotonic() + 60
            return {"ok": False, "error": "locked", "wrong": True, "lock": 60}
        return {"ok": False, "error": "wrong_code", "wrong": True}

    # ---------------------------------------------------------------- arming with countdown (only here, not in HA)
    def arm_info(self) -> dict | None:
        return {k: self.arm[k] for k in ("eid", "mode", "until", "total")} if self.arm else None

    def start_arm(self, eid: str, mode: str) -> None:
        if self.arm:
            return
        total = int(self.layout.get("armdelay") or 60)
        self.arm.update(eid=eid, mode=mode, total=total, until=int(time.time() * 1000) + total * 1000)
        self.arm["task"] = asyncio.create_task(self.arm_later(eid, mode, total))
        log.info("Alarm: Countdown %d s (%s)", total, mode)
        self.broadcast({"type": "arm", "arm": self.arm_info()})

    def cancel_arm(self) -> None:
        if self.arm:
            self.arm["task"].cancel()
            self.arm.clear()
            log.info("Alarm: Countdown abgebrochen")
            self.broadcast({"type": "arm", "arm": None})

    async def arm_later(self, eid: str, mode: str, total: int) -> None:
        try:
            await asyncio.sleep(total)
        except asyncio.CancelledError:
            return
        self.arm.clear()
        self.broadcast({"type": "arm", "arm": None})
        try:
            reg = await ha.cmd("config/entity_registry/get", entity_id=eid)
            platform = reg.get("platform") if isinstance(reg, dict) else None
        except Exception:  # noqa: BLE001
            platform = None
        try:
            if platform == "alarmo":
                await ha.call("alarmo", "arm", {}, {"entity_id": eid, "mode": mode, "skip_delay": True})
            else:
                a = (ha.states.get(eid) or {}).get("a") or {}
                data = {"code": self.pin} if a.get("code_arm_required") and a.get("code_format") else {}
                await ha.call("alarm_control_panel", f"alarm_arm_{mode}", {"entity_id": eid}, data)
            log.info("Alarm: scharf (%s)", mode)
        except Exception as e:  # noqa: BLE001
            log.warning("Alarm: Scharfschalten fehlgeschlagen: %s", e)
            self.broadcast({"type": "armfail", "entity_id": eid, "error": str(e)})
            return
        await asyncio.sleep(5)
        x = ha.states.get(eid) or {}
        if x.get("s") == "disarmed":
            open_s = (x.get("a") or {}).get("open_sensors") or {}
            names = [layout.friendly(ha.states, k) for k in open_s]
            self.broadcast({"type": "armfail", "entity_id": eid, "error": ", ".join(names)})


panel = Panel()
ha.on_snapshot = lambda: (panel.rebuild(), panel.broadcast(panel.snapshot()))
ha.on_state = panel.on_state


# ====================================================================== web: helpers
def jr(data, status: int = 200) -> web.Response:
    return web.json_response(data, status=status, dumps=lambda o: json.dumps(o, ensure_ascii=False, default=str))


def sign(value: str) -> str:
    return hmac.new(store.secret, value.encode(), hashlib.sha256).hexdigest()


def admin_ok(request: web.Request) -> bool:
    c = request.cookies.get("pineapplehome_admin", "")
    try:
        exp, mac = c.split(".", 1)
        return int(exp) > time.time() and hmac.compare_digest(mac, sign("admin" + exp + store.cfg.get("admin", {}).get("hash", "")))
    except ValueError:
        return False


def panel_ok(request: web.Request) -> bool:
    return hmac.compare_digest(request.cookies.get("pineapplehome_key", ""), store.cfg["panel"]["key"]) or admin_ok(request)


def file(name: str, sub: str = "panel") -> web.FileResponse:
    return web.FileResponse(STATIC / sub / name, headers={"Cache-Control": "no-cache"})


# ====================================================================== web: wall panel
async def index(request: web.Request):
    key = request.query.get("key")
    if key is not None and hmac.compare_digest(key, store.cfg["panel"]["key"]):
        r = web.HTTPFound("/")
        r.set_cookie("pineapplehome_key", key, max_age=10 * 365 * 86400, httponly=True, samesite="Strict")
        raise r
    if not store.cfg.get("admin"):
        raise web.HTTPFound("/admin")
    if not panel_ok(request):
        return file("locked.html", "admin")
    return file("index.html")


async def events(request: web.Request):
    if not panel_ok(request):
        raise web.HTTPForbidden()
    resp = web.StreamResponse(headers={"Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
    await resp.prepare(request)
    q: asyncio.Queue = asyncio.Queue()
    panel.queues.add(q)

    def now() -> dict:
        return {"now": int(time.time() * 1000), "tz": time.localtime().tm_gmtoff // 60}
    try:
        q.put_nowait({**panel.snapshot(), **now()})
        while True:
            try:
                msg = await asyncio.wait_for(q.get(), 25)
            except asyncio.TimeoutError:
                msg = {"type": "time", **now()}
            if msg is None:
                break
            await resp.write(b"data: " + json.dumps(msg, separators=(",", ":"), default=str).encode() + b"\n\n")
    except (ConnectionResetError, asyncio.CancelledError):
        pass
    finally:
        panel.queues.discard(q)
    return resp


async def config(request: web.Request):
    if not panel_ok(request):
        raise web.HTTPForbidden()
    return web.Response(text=panel.public, content_type="application/json", headers={"Cache-Control": "no-store"})


async def action(request: web.Request):
    if not panel_ok(request):
        raise web.HTTPForbidden()
    try:
        b = await request.json()
    except ValueError:
        return jr({"ok": False, "error": "bad request"}, 400)
    act = request.match_info["action"]
    if act == "call":
        domain, service = str(b.get("domain", "")), str(b.get("service", ""))
        target, data = b.get("target") or {}, b.get("data") or {}
        if not panel.allowed(domain, service, target, data):
            log.warning("abgelehnt: %s.%s %s %s", domain, service, target, data)
            return jr({"ok": False, "error": "not_allowed"}, 403)
        if domain == "alarm_control_panel":
            bad = panel.check_pin(b.get("code"))
            if bad:
                return jr(bad, 403)
            a = (ha.states.get(target["entity_id"]) or {}).get("a") or {}
            data = {"code": panel.pin} if a.get("code_format") else {}
        try:
            await ha.call(domain, service, target, data)
            log.info("%s.%s %s %s", domain, service, target.get("entity_id", ""), data or "")
            return jr({"ok": True})
        except Exception as e:  # noqa: BLE001
            return jr({"ok": False, "error": str(e)}, 502)
    if act == "arm":
        eid, mode = b.get("entity_id"), b.get("mode", "away")
        if not eid or eid != panel.layout.get("alarm") or mode not in ("away", "home", "night"):
            return jr({"ok": False, "error": "not_allowed"}, 403)
        if (ha.states.get(eid) or {}).get("s") != "disarmed":
            return jr({"ok": False, "error": "not_disarmed"}, 409)
        panel.start_arm(eid, mode)
        return jr({"ok": True})
    if act == "arm_cancel":
        bad = panel.check_pin(b.get("code"))
        if bad:
            return jr(bad, 403)
        panel.cancel_arm()
        return jr({"ok": True})
    if act == "ring_close":
        panel.stop_ring()
        return jr({"ok": True})
    raise web.HTTPNotFound()


async def cam(request: web.Request):
    if not panel_ok(request):
        raise web.HTTPForbidden()
    try:
        c = panel.cams[int(request.match_info["i"])]
    except (ValueError, IndexError):
        raise web.HTTPNotFound() from None
    kind = request.match_info["kind"]
    if kind not in ("frame.jpg", "stream.mjpeg"):
        raise web.HTTPNotFound()
    session: ClientSession = request.app["http"]
    if c.get("go2rtc"):
        url, params, headers = f"{c['go2rtc'].rstrip('/')}/api/{'frame.jpeg' if kind == 'frame.jpg' else 'stream.mjpeg'}", {"src": c["stream"]}, {}
    else:
        url = f"{ha.url}/api/{'camera_proxy' if kind == 'frame.jpg' else 'camera_proxy_stream'}/{c['entity']}"
        params, headers = {}, ha.headers()
    ssl = None if store.cfg["ha"].get("verify_ssl", True) or c.get("go2rtc") else False
    try:
        if kind == "frame.jpg":
            async with session.get(url, params=params, headers=headers, ssl=ssl, timeout=ClientTimeout(total=12)) as r:
                return web.Response(body=await r.read(), status=r.status, content_type=r.content_type or "image/jpeg",
                                    headers={"Cache-Control": "no-store"})
        async with session.get(url, params=params, headers=headers, ssl=ssl, timeout=ClientTimeout(total=None, sock_connect=8)) as r:
            resp = web.StreamResponse(status=r.status, headers={
                "Content-Type": r.headers.get("Content-Type", "multipart/x-mixed-replace"), "Cache-Control": "no-store"})
            await resp.prepare(request)
            try:
                async for chunk in r.content.iter_any():
                    await resp.write(chunk)
            except (ConnectionResetError, asyncio.CancelledError):
                pass
            return resp
    except (asyncio.TimeoutError, OSError, ClientError) as e:
        log.info("Kamera %s: %s", c.get("name"), e)
        raise web.HTTPBadGateway() from None


# ====================================================================== web: admin
LOGIN = {"fails": 0, "until": 0.0}


def pw_hash(pw: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 600_000).hex()


def set_admin_cookie(resp: web.Response) -> web.Response:
    exp = str(int(time.time()) + 30 * 86400)
    resp.set_cookie("pineapplehome_admin", exp + "." + sign("admin" + exp + store.cfg["admin"]["hash"]),
                    max_age=30 * 86400, httponly=True, samesite="Strict")
    return resp


@web.middleware
async def admin_guard(request: web.Request, handler):
    p = request.path
    if p.startswith("/admin/api/"):
        open_paths = ("/admin/api/login", "/admin/api/setup", "/admin/api/hello", "/admin/api/icons")
        if request.method != "GET" and request.headers.get("X-PineappleHome") != "1":
            return jr({"ok": False, "error": "csrf"}, 403)
        if p not in open_paths and not admin_ok(request):
            return jr({"ok": False, "error": "login"}, 401)
    return await handler(request)


async def admin_page(request: web.Request):
    return file("index.html", "admin")


async def a_hello(request: web.Request):
    return jr({"setup": not store.cfg.get("admin"), "authed": admin_ok(request), "lang": store.cfg["panel"].get("lang", "de"),
               "version": VERSION})


async def a_setup(request: web.Request):
    if store.cfg.get("admin"):
        return jr({"ok": False, "error": "done"}, 409)
    b = await request.json()
    pw = str(b.get("password") or "")
    if len(pw) < 8:
        return jr({"ok": False, "error": "pw_short"}, 400)
    salt = secrets.token_hex(16)
    store.cfg["admin"] = {"salt": salt, "hash": pw_hash(pw, salt)}
    if b.get("lang") in ("de", "en"):
        store.cfg["panel"]["lang"] = b["lang"]
    store.save()
    return set_admin_cookie(jr({"ok": True}))


async def a_login(request: web.Request):
    if LOGIN["until"] > time.monotonic():
        return jr({"ok": False, "error": "locked", "lock": int(LOGIN["until"] - time.monotonic()) + 1}, 429)
    b = await request.json()
    adm = store.cfg.get("admin") or {}
    if adm and hmac.compare_digest(pw_hash(str(b.get("password") or ""), adm["salt"]), adm["hash"]):
        LOGIN["fails"] = 0
        return set_admin_cookie(jr({"ok": True}))
    LOGIN["fails"] += 1
    if LOGIN["fails"] >= 5:
        LOGIN["fails"], LOGIN["until"] = 0, time.monotonic() + 60
    await asyncio.sleep(1)
    return jr({"ok": False, "error": "wrong_password"}, 403)


async def a_logout(request: web.Request):
    r = jr({"ok": True})
    r.del_cookie("pineapplehome_admin")
    return r


async def a_password(request: web.Request):
    b = await request.json()
    adm = store.cfg["admin"]
    if not hmac.compare_digest(pw_hash(str(b.get("old") or ""), adm["salt"]), adm["hash"]):
        return jr({"ok": False, "error": "wrong_password"}, 403)
    if len(str(b.get("new") or "")) < 8:
        return jr({"ok": False, "error": "pw_short"}, 400)
    salt = secrets.token_hex(16)
    store.cfg["admin"] = {"salt": salt, "hash": pw_hash(b["new"], salt)}
    store.save()
    return set_admin_cookie(jr({"ok": True}))


def public_cfg() -> dict:
    c = json.loads(json.dumps(store.cfg))
    c.pop("admin", None)
    c["ha"] = {"url": c["ha"].get("url", ""), "verify_ssl": c["ha"].get("verify_ssl", True), "has_token": bool(c["ha"].get("token"))}
    c["alarm"] = {**c["alarm"], "pin": "", "has_pin": bool(store.cfg["alarm"].get("pin"))}
    return c


def status() -> dict:
    return {"online": ha.online, "error": ha.error, "version": ha.version, "entities": len(ha.states),
            "panel_entities": len(panel.entities), "tablets": len(panel.queues)}


async def a_state(request: web.Request):
    used = {icon for r in store.cfg["rooms"] for icon in [r.get("icon")] + [i.get("icon") for i in r.get("items", [])] if icon}
    used |= {s.get("icon") for s in store.cfg["scenes"] if s.get("icon")}
    names = {layout.icon_name(n) for n in used} | set(layout.KIND_ICONS.values())
    return jr({"config": public_cfg(), "status": status(), "layout": json.loads(panel.public),
               "icons": {n: ICONS[n] for n in names if n in ICONS}})


def clean_items(items) -> list:
    out = []
    for it in items or []:
        if not isinstance(it, dict) or not layout_entity(it.get("entity")):
            continue
        x = {"entity": it["entity"]}
        for k in ("name", "icon"):
            if isinstance(it.get(k), str) and it[k].strip():
                x[k] = it[k].strip()[:80]
        if it.get("kind") in layout.KINDS:
            x["kind"] = it["kind"]
        if it.get("confirm") is True or it.get("confirm") is False or (isinstance(it.get("confirm"), str) and it["confirm"].strip()):
            x["confirm"] = it["confirm"] if isinstance(it["confirm"], bool) else it["confirm"].strip()[:200]
        out.append(x)
    return out


HEX = re.compile(r"^#[0-9a-fA-F]{6}$")


def clean_bg(b) -> dict:
    """Wallpaper: rooms (a colour per room), sun, gradient (two colours) or image (uploaded JPEG)."""
    b = b if isinstance(b, dict) else {}
    old = store.cfg["panel"].get("bg") or {}
    t = b.get("type") if b.get("type") in layout.BG_TYPES else "rooms"
    if t == "image" and not WALLPAPER.exists():
        t = "rooms"
    out = {"type": t, "c1": b.get("c1") if HEX.match(str(b.get("c1") or "")) else "#2f6fb8",
           "c2": b.get("c2") if HEX.match(str(b.get("c2") or "")) else "#f3b54a",
           "angle": int(b.get("angle")) % 360 if str(b.get("angle", "")).lstrip("-").isdigit() else 180}
    try:
        out["dim"] = max(0, min(70, int(b.get("dim"))))
    except (TypeError, ValueError):
        out["dim"] = 15
    if old.get("img") and WALLPAPER.exists():
        out["img"] = old["img"]
    return out


def layout_entity(e) -> bool:
    return isinstance(e, str) and bool(re.match(r"^[a-z_]+\.[a-z0-9_]+$", e))


async def a_config(request: web.Request):
    """Save rooms, scenes, cameras, panel, alarm and doorbell (the HA connection and passwords have their own calls)."""
    b = await request.json()
    cfg = store.cfg
    if "rooms" in b:
        rooms = []
        for r in b["rooms"]:
            rid = str(r.get("id") or "r-" + secrets.token_hex(4))[:40]
            rooms.append({"id": rid, "name": str(r.get("name") or "Raum")[:60], "icon": str(r.get("icon") or "")[:60],
                          "items": clean_items(r.get("items"))})
        cfg["rooms"] = rooms
    if "scenes" in b:
        sc = []
        for s in b["scenes"]:
            x = {"id": str(s.get("id") or "s-" + secrets.token_hex(4)), "name": str(s.get("name") or "")[:60],
                 "icon": str(s.get("icon") or "")[:60], "color": str(s.get("color") or "#FF9F0A")[:20]}
            if s.get("confirm"):
                x["confirm"] = str(s["confirm"])[:200]
            if s.get("fav") is False:
                x["fav"] = False
            if layout_entity(s.get("entity")):
                x["entity"] = s["entity"]
            elif isinstance(s.get("action"), str) and re.match(r"^[a-z_]+\.[a-z0-9_]+$", s["action"]):
                x.update(action=s["action"], target=s.get("target") if isinstance(s.get("target"), dict) else {},
                         data=s.get("data") if isinstance(s.get("data"), dict) else {})
            else:
                continue
            sc.append(x)
        cfg["scenes"] = sc
    if "cameras" in b:
        cams = []
        for c in b["cameras"]:
            x = {"id": str(c.get("id") or "c-" + secrets.token_hex(4)), "name": str(c.get("name") or "")[:60]}
            if layout_entity(c.get("entity")):
                x["entity"] = c["entity"]
            elif isinstance(c.get("go2rtc"), str) and re.match(r"^https?://", c["go2rtc"]) and c.get("stream"):
                x.update(go2rtc=c["go2rtc"].rstrip("/"), stream=str(c["stream"])[:80])
            else:
                continue
            if c.get("hidden"):
                x["hidden"] = True
            cams.append(x)
        cfg["cameras"] = cams
    if "panel" in b:
        p = b["panel"]
        cfg["panel"].update({"title": str(p.get("title") or "")[:60], "lang": p.get("lang") if p.get("lang") in ("de", "en") else "de",
                             "weather": p.get("weather") if layout_entity(p.get("weather")) else "",
                             "outside": p.get("outside") if layout_entity(p.get("outside")) else "",
                             "sidebar": p.get("sidebar") if p.get("sidebar") in layout.SIDEBAR else "auto",
                             "bg": clean_bg(p.get("bg"))})
    if "home" in b:
        h = b["home"] if isinstance(b["home"], dict) else {}
        favs = [e for e in h.get("favs") or [] if layout_entity(e)]
        cfg["home"] = {"mode": h.get("mode") if h.get("mode") in layout.HOME_MODES else "all",
                       "group": h.get("group") if h.get("group") in layout.HOME_GROUPS else "rooms",
                       "cams": h.get("cams") is not False, "favs": list(dict.fromkeys(favs))[:300]}
    if "alarm" in b:
        a = b["alarm"]
        cfg["alarm"]["entity"] = a.get("entity") if layout_entity(a.get("entity")) else ""
        cfg["alarm"]["delay"] = max(0, min(600, int(a.get("delay") or 60)))
        if a.get("pin") is not None and a.get("pin") != "":
            pin = str(a["pin"])
            if not pin.isdigit() or not 4 <= len(pin) <= 8:
                return jr({"ok": False, "error": "pin_format"}, 400)
            cfg["alarm"]["pin"] = pin
        if a.get("clear_pin"):
            cfg["alarm"]["pin"] = ""
    if "doorbell" in b:
        d = b["doorbell"]
        cfg["doorbell"] = {"entity": d.get("entity") if layout_entity(d.get("entity")) else "",
                           "camera": str(d.get("camera") or ""), "seconds": max(5, min(600, int(d.get("seconds") or 60)))}
    store.save()
    panel.rebuild()
    return await a_state(request)


async def a_ha(request: web.Request):
    b = await request.json()
    token = b.get("token") or store.cfg["ha"].get("token", "")
    url, verify = str(b.get("url") or "").rstrip("/"), bool(b.get("verify_ssl", True))
    res = await test_ha(url, token, verify)
    if b.get("save") and res["ok"]:
        store.cfg["ha"] = {"url": url, "token": token, "verify_ssl": verify}
        store.save()
        ha.restart()
        for _ in range(40):
            if ha.online:
                break
            await asyncio.sleep(0.25)
    return jr({**res, "status": status()})


async def a_entities(request: web.Request):
    areas = await registry_areas()
    out = []
    for eid, s in ha.states.items():
        a = s.get("a") or {}
        out.append({"id": eid, "name": a.get("friendly_name") or eid, "dc": a.get("device_class"), "s": s["s"],
                    "u": a.get("unit_of_measurement"), "icon": layout.icon_name(a.get("icon")),
                    "area": areas["entity_area"].get(eid)})
    out.sort(key=lambda x: x["name"].lower())
    return jr({"entities": out, "areas": areas["areas"]})


CACHE: dict = {}


async def registry_areas() -> dict:
    """Areas and entity -> area name, from HA's registries (cached for a minute)."""
    if CACHE.get("t", 0) > time.time() - 60:
        return CACHE["v"]
    v = {"areas": [], "entity_area": {}, "raw": None}
    if ha.online:
        try:
            areas = await ha.cmd("config/area_registry/list")
            devices = await ha.cmd("config/device_registry/list")
            ents = await ha.cmd("config/entity_registry/list")
            names = {a["area_id"]: a["name"] for a in areas}
            dev_area = {d["id"]: d.get("area_id") for d in devices}
            for e in ents:
                aid = e.get("area_id") or dev_area.get(e.get("device_id"))
                if aid in names:
                    v["entity_area"][e["entity_id"]] = names[aid]
            v["areas"] = [{"id": a["area_id"], "name": a["name"], "icon": layout.icon_name(a.get("icon")) or layout.area_icon(a["name"])}
                          for a in areas]
            v["raw"] = (areas, devices, ents)
        except Exception as e:  # noqa: BLE001
            log.warning("Bereiche lesen: %s", e)
    CACHE.update(t=time.time(), v=v)
    return v


async def a_import(request: web.Request):
    b = await request.json()
    CACHE.clear()
    reg = await registry_areas()
    if not reg["raw"]:
        return jr({"ok": False, "error": "unreachable"}, 502)
    areas, devices, ents = reg["raw"]
    wanted = set(b.get("areas") or []) or None
    new = layout.rooms_from_areas(areas, devices, ents, ha.states, wanted)
    if b.get("replace"):
        store.cfg["rooms"] = new
    else:
        have = {r["id"] for r in store.cfg["rooms"]}
        store.cfg["rooms"] += [r for r in new if r["id"] not in have]
    store.save()
    panel.rebuild()
    return await a_state(request)


async def a_icons(request: web.Request):
    q = request.query.get("q", "").strip().lower()
    names = [n for n in ICON_NAMES if q in n] if q else []
    names.sort(key=lambda n: (not n.startswith(q), len(n)))
    want = request.query.get("names")
    if want:
        names = [n for n in want.split(",") if n in ICONS]
    return jr({n: ICONS[n] for n in names[:160]})


async def a_wallpaper(request: web.Request):
    """Uploaded wallpaper: the admin page scales it down and sends it as JPEG (no SVG, no metadata)."""
    if request.method == "DELETE":
        WALLPAPER.unlink(missing_ok=True)
        bg = store.cfg["panel"].setdefault("bg", {})
        bg.pop("img", None)
        if bg.get("type") == "image":
            bg["type"] = "rooms"
    else:
        body = await request.read()
        if not body.startswith(b"\xff\xd8\xff") or len(body) > 6 * 1024 * 1024:
            return jr({"ok": False, "error": "image"}, 400)
        tmp = WALLPAPER.with_suffix(".tmp")
        tmp.write_bytes(body)
        os.replace(tmp, WALLPAPER)
        bg = store.cfg["panel"].setdefault("bg", {})
        bg.update(type="image", img=hashlib.sha256(body).hexdigest()[:10])
        store.cfg["panel"]["bg"] = clean_bg(bg) | {"img": bg["img"]}
    store.save()
    panel.rebuild()
    return await a_state(request)


async def wallpaper(request: web.Request):
    if not panel_ok(request):
        raise web.HTTPForbidden()
    if not WALLPAPER.exists():
        raise web.HTTPNotFound()
    return web.FileResponse(WALLPAPER, headers={"Cache-Control": "private, max-age=31536000, immutable", "Content-Type": "image/jpeg"})


async def a_go2rtc(request: web.Request):
    """Stream names of a go2rtc server, for the camera picker."""
    url = request.query.get("url", "").strip().rstrip("/")
    if not re.match(r"^https?://[^/\s]+", url):
        return jr({"ok": False, "error": "go2rtc_url"}, 400)
    try:
        async with request.app["http"].get(url + "/api/streams", timeout=ClientTimeout(total=6)) as r:
            data = await r.json(content_type=None) if r.status == 200 else None
    except (asyncio.TimeoutError, OSError, ClientError, ValueError):
        data = None
    if not isinstance(data, dict):
        return jr({"ok": False, "error": "go2rtc_unreachable"}, 502)
    return jr({"ok": True, "url": url, "streams": sorted(str(k) for k in data)[:200]})


async def a_go2rtc_frame(request: web.Request):
    """Preview picture of a go2rtc stream in the camera picker (admin only)."""
    url, src = request.query.get("url", "").rstrip("/"), request.query.get("src", "")
    if not re.match(r"^https?://[^/\s]+", url) or not src:
        raise web.HTTPBadRequest()
    try:
        async with request.app["http"].get(url + "/api/frame.jpeg", params={"src": src}, timeout=ClientTimeout(total=12)) as r:
            if r.status != 200:
                raise web.HTTPBadGateway()
            return web.Response(body=await r.read(), content_type="image/jpeg", headers={"Cache-Control": "no-store"})
    except (asyncio.TimeoutError, OSError, ClientError):
        raise web.HTTPBadGateway() from None


async def a_newkey(request: web.Request):
    store.cfg["panel"]["key"] = secrets.token_urlsafe(12)
    store.save()
    return await a_state(request)


async def a_test_ring(request: web.Request):
    panel.start_ring()
    return jr({"ok": True})


async def health(request: web.Request):
    return jr({"ok": True, "ha": ha.online, "version": VERSION})


# ====================================================================== app
async def on_start(app: web.Application) -> None:
    app["http"] = ClientSession(timeout=ClientTimeout(total=None, sock_connect=8))
    panel.rebuild(reload=False)
    ha.restart()


async def on_shutdown(app: web.Application) -> None:
    for q in list(panel.queues):
        q.put_nowait(None)
    if ha.task:
        ha.task.cancel()
    await app["http"].close()


class Quiet(logging.Filter):
    def filter(self, rec: logging.LogRecord) -> bool:
        m = rec.getMessage()
        return "/cam/" not in m and "/events" not in m


def make_app() -> web.Application:
    app = web.Application(middlewares=[admin_guard], client_max_size=7 * 1024 * 1024)
    r = app.router
    r.add_get("/", index)
    r.add_get("/events", events)
    r.add_get("/api/config", config)
    r.add_post("/api/{action}", action)
    r.add_get("/cam/{i}/{kind}", cam)
    r.add_get("/health", health)
    r.add_get("/admin", admin_page)
    r.add_get("/admin/", admin_page)
    r.add_get("/admin/api/hello", a_hello)
    r.add_post("/admin/api/setup", a_setup)
    r.add_post("/admin/api/login", a_login)
    r.add_post("/admin/api/logout", a_logout)
    r.add_post("/admin/api/password", a_password)
    r.add_get("/admin/api/state", a_state)
    r.add_put("/admin/api/config", a_config)
    r.add_post("/admin/api/ha", a_ha)
    r.add_get("/admin/api/entities", a_entities)
    r.add_post("/admin/api/import", a_import)
    r.add_get("/admin/api/icons", a_icons)
    r.add_post("/admin/api/wallpaper", a_wallpaper)
    r.add_delete("/admin/api/wallpaper", a_wallpaper)
    r.add_get("/wallpaper", wallpaper)
    r.add_get("/admin/api/go2rtc", a_go2rtc)
    r.add_get("/admin/api/go2rtc_frame", a_go2rtc_frame)
    r.add_post("/admin/api/newkey", a_newkey)
    r.add_post("/admin/api/test_ring", a_test_ring)
    r.add_static("/static/", STATIC)
    app.on_startup.append(on_start)
    app.on_shutdown.append(on_shutdown)
    logging.getLogger("aiohttp.access").addFilter(Quiet())
    return app


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    log.info("PineappleHome %s, Daten in %s, Port %d", VERSION, DATA, PORT)
    web.run_app(make_app(), port=PORT, print=None, shutdown_timeout=3)
