'use strict';
/* PineappleHome: wall panel for Home Assistant. Layout from <base>/api/config, live states via SSE from <base>/events. */

const BASE = location.pathname.replace(/\/+$/, '');
const $ = (s, r = document) => r.querySelector(s);
function H(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
let CFG, ICONS = {}, S = {}, OFF = 0, TZ = null, ARMST = null, LOC = 'en-US', L = {};
const PERM = new Map(), VIEW = new Map(), SHEET = new Map();
const ROOM = {};
const NA = new Set(['unavailable', 'unknown']);
const dom = e => e.split('.')[0];
const st = e => S[e] || null;
const now = () => Date.now() + OFF;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (v, d = 1) => Number(v).toLocaleString(LOC, { maximumFractionDigits: d });
function ic(n) { return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS['help-circle'] || ''}"/></svg>`; }
const t = (k, ...a) => { let s = L[k] != null ? L[k] : k; a.forEach((v, i) => { s = s.replace('$' + (i + 1), v); }); return s; };

const STR = {
  en: {
    home: 'Home', climate: 'Climate', lights: 'Lights', security: 'Security', cameras: 'Cameras', rooms: 'Rooms', scenes: 'Scenes', favorites: 'Favourites', devices: 'Devices',
    scene: 'Scene', running: 'Running …', done: 'Done', run: 'Run', cancel: 'Cancel', allCams: 'All cameras',
    on: 'On', off: 'Off', noResp: 'No Response', noRespLong: 'The device cannot be reached right now.',
    opening: 'Opening …', closing: 'Closing …', open: 'Open', closed: 'Closed', pctOpen: '$1 % open',
    heatTo: 'Heat to $1', idle: 'Idle · $1', setTo: 'Set to', current: 'Currently $1', heat: 'Heat', cool: 'Cool', auto: 'Auto',
    locked: 'Locked', unlocked: 'Unlocked', locking: 'Locking …', unlocking: 'Unlocking …', jammed: 'Jammed',
    motion: 'Motion detected', noMotion: 'No motion', detected: 'Detected', clear: 'OK',
    tapOperate: 'Tap to operate', operating: 'Operating …', operate: 'Operate', turnOn: 'Turn on', turnOff: 'Turn off',
    lock: 'Lock', unlock: 'Unlock', openV: 'Open', close: 'Close', stop: 'Stop',
    confirmLock: 'Lock or unlock $1?', confirmGarage: 'Really operate $1?', confirmDefault: 'Really switch $1?',
    allOff: 'All off', nOn: '$1 on', nOpen: '$1 open', allClosed: 'All closed', allOpen: 'All open', blinds: 'Blinds',
    nHeating: '$1 heating', armedS: 'Armed', doorUnl: 'Door unlocked', nUnl: '$1 unlocked', allSafe: 'All secure',
    secSystem: 'Security system', armHint: 'After choosing, you have $1 seconds to leave. Turning off needs the PIN.',
    a_disarmed: 'Off', a_armed_away: 'Away', a_armed_home: 'Home', a_armed_night: 'Night', a_armed_vacation: 'Vacation',
    a_armed_custom_bypass: 'Custom', a_arming: 'Arming …', a_pending: 'Entry delay', a_triggered: 'Alarm triggered',
    arming: 'Arming …', enterCode: 'Enter passcode', locked2: 'Locked · $1 s', del: 'Delete',
    ovArming: 'Alarm is arming', ovArmed: 'Alarm is on', ovPending: 'Enter passcode', ovTriggered: 'Alarm triggered',
    ovCancelHint: 'Enter the PIN to cancel', ovOffHint: 'Enter the PIN to turn off', ovPendingHint: 'Otherwise the alarm goes off',
    ovWait: 'One moment …', ovFail: 'Not armed', ovFailOpen: 'Still open: $1', ovFailHA: 'Home Assistant refused.',
    cancelled: 'Cancelled', staysOff: 'The alarm stays off.', alarmOff: 'Alarm off', welcome: 'Welcome home.',
    rang: 'Someone is at the door.', noConn: 'No connection to Home Assistant', noServer: 'No connection', failed: 'That did not work',
    not_allowed: 'Not allowed', wrong_code: 'Wrong PIN', locked: 'Locked', live: 'LIVE', sensors: 'Sensors', outlets: 'Outlets',
    access: 'Access & alarm', doorsWin: 'Doors & windows', weather: 'Weather', moisture: 'Moisture'
  },
  de: {
    home: 'Zuhause', climate: 'Klima', lights: 'Licht', security: 'Sicherheit', cameras: 'Kameras', rooms: 'Räume', scenes: 'Szenen', favorites: 'Favoriten', devices: 'Geräte',
    scene: 'Szene', running: 'Wird ausgeführt …', done: 'Ausgeführt', run: 'Ausführen', cancel: 'Abbrechen', allCams: 'Alle Kameras',
    on: 'Ein', off: 'Aus', noResp: 'Keine Antwort', noRespLong: 'Das Gerät ist gerade nicht erreichbar.',
    opening: 'Wird geöffnet …', closing: 'Wird geschlossen …', open: 'Offen', closed: 'Geschlossen', pctOpen: '$1 % offen',
    heatTo: 'Heizen auf $1', idle: 'Leerlauf · $1', setTo: 'Eingestellt auf', current: 'Aktuell $1', heat: 'Heizen', cool: 'Kühlen', auto: 'Auto',
    locked: 'Verriegelt', unlocked: 'Entriegelt', locking: 'Wird verriegelt …', unlocking: 'Wird entriegelt …', jammed: 'Blockiert',
    motion: 'Bewegung erkannt', noMotion: 'Keine Bewegung', detected: 'Erkannt', clear: 'OK',
    tapOperate: 'Tippen zum Betätigen', operating: 'Wird betätigt …', operate: 'Betätigen', turnOn: 'Einschalten', turnOff: 'Ausschalten',
    lock: 'Abschließen', unlock: 'Aufschließen', openV: 'Öffnen', close: 'Schließen', stop: 'Stopp',
    confirmLock: '$1 auf- oder abschließen?', confirmGarage: '$1 wirklich betätigen?', confirmDefault: '$1 wirklich schalten?',
    allOff: 'Alle aus', nOn: '$1 an', nOpen: '$1 offen', allClosed: 'Alle zu', allOpen: 'Alle offen', blinds: 'Rollos',
    nHeating: '$1 heizt', armedS: 'Scharf', doorUnl: 'Tür entriegelt', nUnl: '$1 entriegelt', allSafe: 'Alles zu',
    secSystem: 'Sicherheitssystem', armHint: 'Nach der Auswahl bleiben $1 Sekunden, um das Haus zu verlassen. Ausschalten nur mit PIN.',
    a_disarmed: 'Aus', a_armed_away: 'Abwesend', a_armed_home: 'Zuhause', a_armed_night: 'Nacht', a_armed_vacation: 'Urlaub',
    a_armed_custom_bypass: 'Benutzerdefiniert', a_arming: 'Wird aktiviert …', a_pending: 'Eintrittsverzögerung', a_triggered: 'Alarm ausgelöst',
    arming: 'Wird scharf …', enterCode: 'Code eingeben', locked2: 'Gesperrt · $1 s', del: 'Löschen',
    ovArming: 'Alarm wird scharf', ovArmed: 'Alarm ist scharf', ovPending: 'Code eingeben', ovTriggered: 'Alarm ausgelöst',
    ovCancelHint: 'Zum Abbrechen Code eingeben', ovOffHint: 'Zum Ausschalten Code eingeben', ovPendingHint: 'Sonst wird der Alarm ausgelöst',
    ovWait: 'Einen Moment …', ovFail: 'Nicht scharf geschaltet', ovFailOpen: 'Noch offen: $1', ovFailHA: 'Home Assistant hat abgelehnt.',
    cancelled: 'Abgebrochen', staysOff: 'Der Alarm bleibt aus.', alarmOff: 'Alarm aus', welcome: 'Willkommen zu Hause.',
    rang: 'Es hat geklingelt.', noConn: 'Keine Verbindung zu Home Assistant', noServer: 'Keine Verbindung', failed: 'Das hat nicht geklappt',
    not_allowed: 'Nicht erlaubt', wrong_code: 'Falscher Code', locked: 'Gesperrt', live: 'LIVE', sensors: 'Sensoren', outlets: 'Steckdosen',
    access: 'Zugang & Alarm', doorsWin: 'Türen & Fenster', weather: 'Wetter', moisture: 'Feuchtigkeit'
  }
};

function listen(map, ents, fn) {
  for (const e of ents) { if (!e) continue; if (!map.has(e)) map.set(e, new Set()); map.get(e).add(fn); }
  fn();
}
const watch = (ents, fn) => listen(PERM, ents, fn);
const watchV = (ents, fn) => listen(VIEW, ents, fn);
const watchS = (ents, fn) => listen(SHEET, ents, fn);
function fire(e) { for (const m of [PERM, VIEW, SHEET]) { const s = m.get(e); if (s) s.forEach(f => f()); } }
function fireAll() {
  const done = new Set();
  for (const m of [PERM, VIEW, SHEET]) m.forEach(s => s.forEach(f => { if (!done.has(f)) { done.add(f); f(); } }));
}

/* ------------------------------------------------------------------ Server */
async function post(path, body) {
  try {
    const r = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ ok: r.ok }));
    if (!j.ok && !j.wrong) banner(L[j.error] || j.error || t('failed'), true);
    return j;
  } catch (e) {
    banner(t('noServer'), true);
    return { ok: false };
  }
}
function call(domain, service, entity, data, extra) {
  return post('/api/call', { domain, service, target: entity ? { entity_id: entity } : {}, data: data || {}, ...extra });
}

function connect() {
  const es = new EventSource(BASE + '/events');
  es.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.now) OFF = m.now - Date.now();
    if (m.tz != null) TZ = m.tz;
    if (m.type === 'snapshot') {
      S = m.states || {}; ARMST = m.arm || null;
      online(true); fireAll(); ovSync(); ringSet(m.ring);
    } else if (m.type === 'state') {
      if (m.state) S[m.entity_id] = m.state; else delete S[m.entity_id];
      fire(m.entity_id);
    } else if (m.type === 'arm') armSet(m.arm);
    else if (m.type === 'armfail') armFail(m);
    else if (m.type === 'ring') ringSet(m.ring);
    else if (m.type === 'reload') setTimeout(() => location.reload(), 500 + Math.random() * 2000);
  };
  es.onerror = () => online(false);
}
function online(v) {
  document.body.classList.toggle('offline', !v);
  if (!v) banner(t('noConn'), true, true);
  else if (banner.sticky) hideBanner();
}

/* ------------------------------------------------------------------ How each kind of device looks */
const COL = {
  light: '#FFB800', outlet: '#30D158', switch: '#30D158', fan: '#64D2FF', cover: '#0A84FF', climate: '#FF9F0A', lock: '#40C8E0',
  alarm: '#FF453A', contact: '#FF9F0A', garage: '#FF9F0A', pulse: '#FF9F0A', sensor: '#64D2FF', motion: '#5E5CE6', alert: '#FF453A', binary: '#30D158'
};
const kindOf = it => it.kind || 'binary';
const dimmable = a => (a.supported_color_modes || []).some(m => m !== 'onoff');
const coverPos = x => x.a.current_position != null ? x.a.current_position : x.s === 'open' ? 100 : 0;
const TOGGLE = new Set(['light', 'outlet', 'switch', 'fan']);

function info(it) {
  const x = st(it.entity), k = kindOf(it);
  const r = { k, on: false, icon: it.icon, color: COL[k] || '#30D158', status: '', badge: null, na: false, warn: false };
  if (!x || NA.has(x.s)) { r.na = true; r.status = t('noResp'); return r; }
  const a = x.a || {};
  switch (k) {
    case 'light': case 'outlet': case 'switch': case 'fan':
      r.on = x.s === 'on';
      r.status = !r.on ? t('off') : k === 'light' && dimmable(a) && a.brightness != null
        ? Math.max(1, Math.round(a.brightness / 2.55)) + ' %' : k === 'fan' && a.percentage ? a.percentage + ' %' : t('on');
      break;
    case 'pulse':
      r.on = x.s === 'on'; r.status = r.on ? t('operating') : t('tapOperate');
      break;
    case 'cover': case 'garage': {
      const p = coverPos(x);
      r.on = p > 0 || x.s === 'opening';
      r.status = x.s === 'opening' ? t('opening') : x.s === 'closing' ? t('closing')
        : p >= 100 || (k === 'garage' && x.s === 'open') ? t('open') : p <= 0 ? t('closed') : t('pctOpen', p);
      if (k === 'garage') r.icon = r.on ? 'garage-open' : 'garage';
      else if (r.on && it.icon === 'window-shutter') r.icon = 'window-shutter-open';
      break;
    }
    case 'climate': {
      r.on = x.s !== 'off';
      if (a.current_temperature != null) r.badge = num(a.current_temperature, 0) + '°';
      const tt = a.temperature != null ? num(a.temperature) + '°' : '';
      r.status = !r.on ? t('off') + (a.current_temperature != null ? ' · ' + num(a.current_temperature) + '°' : '')
        : a.hvac_action === 'heating' ? t('heatTo', tt) : t('idle', tt);
      break;
    }
    case 'lock':
      r.on = x.s === 'locked'; r.icon = r.on || x.s === 'locking' ? 'lock' : 'lock-open-variant';
      r.status = t({ locked: 'locked', unlocked: 'unlocked', locking: 'locking', unlocking: 'unlocking', jammed: 'jammed', open: 'open', opening: 'opening' }[x.s] || x.s);
      r.warn = x.s === 'jammed';
      break;
    case 'alarm':
      r.on = x.s !== 'disarmed'; r.status = t('a_' + x.s);
      r.icon = r.on ? 'shield-lock' : it.icon;
      if (ARMST && x.s === 'disarmed') { r.on = true; r.color = '#FF9F0A'; r.status = t('arming'); r.icon = 'shield-lock'; }
      r.warn = x.s === 'triggered';
      break;
    case 'contact':
      r.on = x.s === 'on'; r.status = r.on ? t('open') : t('closed');
      if (r.on) r.icon = it.icon === 'door' ? 'door-open' : it.icon === 'garage' ? 'garage-open' : it.icon === 'window-closed-variant' ? 'window-open-variant' : it.icon;
      break;
    case 'motion':
      r.on = x.s === 'on'; r.status = r.on ? t('motion') : t('noMotion');
      break;
    case 'alert':
      r.on = x.s === 'on'; r.status = r.on ? t('detected') : t('clear'); r.warn = r.on;
      break;
    case 'sensor': {
      const v = parseFloat(x.s);
      if (isNaN(v)) { r.status = x.s; break; }
      if (a.device_class === 'temperature') r.badge = num(v, Math.abs(v) < 10 ? 1 : 0) + '°';
      else if (a.device_class === 'humidity') r.badge = num(v, 0) + '%';
      r.status = num(v) + ' ' + (a.unit_of_measurement || '');
      break;
    }
    default:
      r.on = x.s === 'on'; r.status = r.on ? t('on') : t('off');
  }
  return r;
}

/* ------------------------------------------------------------------ Tiles */
function tile(it, label) {
  const el = H('div', 'tile');
  el.innerHTML = `<button class="ti"></button><div class="tt"><div class="tn">${esc(label || it.name)}</div><div class="ts"></div></div>`;
  const ti = el.firstChild, ts = $('.ts', el);
  watchV([it.entity], () => {
    const r = info(it);
    el.classList.toggle('on', r.on && !r.na);
    el.classList.toggle('na', r.na);
    el.classList.toggle('warn', r.warn);
    el.style.setProperty('--c', r.color);
    ti.innerHTML = r.badge ? `<span class="badge">${r.badge}</span>` : ic(r.icon);
    ts.textContent = r.status;
  });
  ti.onclick = e => { e.stopPropagation(); press(el); primary(it); };
  el.onclick = () => openSheet(it);
  return el;
}
function press(el) { el.classList.remove('press'); void el.offsetWidth; el.classList.add('press'); }

function primary(it) {
  const k = kindOf(it), x = st(it.entity), e = it.entity;
  if (!x || NA.has(x.s) || !['light', 'outlet', 'switch', 'fan', 'pulse', 'cover', 'garage', 'lock'].includes(k)) return openSheet(it);
  const go = () => {
    if (k === 'cover' || k === 'garage') {
      const d = dom(e), opened = coverPos(x) > 0 || x.s === 'opening' || x.s === 'open';
      return d === 'valve' ? call(d, opened ? 'close_valve' : 'open_valve', e) : call(d, opened ? 'close_cover' : 'open_cover', e);
    }
    if (k === 'lock') return call('lock', x.s === 'locked' ? 'unlock' : 'lock', e);
    return call(dom(e), 'toggle', e);
  };
  if (it.confirm) {
    const lbl = k === 'lock' ? (x.s === 'locked' ? t('unlock') : t('lock')) : k === 'garage' || k === 'pulse' ? t('operate')
      : x.s === 'on' ? t('turnOff') : t('turnOn');
    const text = it.confirm === true ? t(k === 'lock' ? 'confirmLock' : k === 'garage' ? 'confirmGarage' : 'confirmDefault', it.name) : it.confirm;
    return alertBox(it.name, text, lbl, go);
  }
  go();
}

function sceneTile(sc) {
  const el = H('div', 'tile scene');
  el.style.setProperty('--c', sc.color || '#FF9F0A');
  el.innerHTML = `<button class="ti">${ic(sc.icon)}</button><div class="tt"><div class="tn">${esc(sc.name)}</div><div class="ts">${t('scene')}</div></div>`;
  const exec = async () => {
    el.classList.add('on'); $('.ts', el).textContent = t('running');
    const j = sc.entity ? await call(dom(sc.entity), 'turn_on', sc.entity)
      : await post('/api/call', { domain: dom(sc.action), service: sc.action.split('.')[1], target: sc.target || {}, data: sc.data || {} });
    $('.ts', el).textContent = j.ok ? t('done') : t('scene');
    setTimeout(() => { el.classList.remove('on'); $('.ts', el).textContent = t('scene'); }, 2500);
  };
  el.onclick = () => { press(el); sc.confirm ? alertBox(sc.name, sc.confirm, t('run'), exec) : exec(); };
  return el;
}

/* ------------------------------------------------------------------ Cameras (still images every 2 s) */
let CAMT = [], camIO = null;
const camUrl = (i, kind) => `${BASE}/cam/${i}/${kind}`;
function camTile(c) {
  const el = H('div', 'camt');
  el.innerHTML = `<img alt=""><div class="cn">${esc(c.name)}</div><div class="ct"></div>`;
  const o = { el, img: $('img', el), i: c.i, vis: false, busy: false, t: $('.ct', el) };
  CAMT.push(o); camIO.observe(el); el._cam = o;
  el.onclick = () => openCam(c);
  return el;
}
function camLoop() {
  if (document.hidden || !$('#cam').hidden || !$('#ring').hidden || !$('#ov').hidden) return;
  for (const o of CAMT) {
    if (!o.vis || o.busy) continue;
    o.busy = true;
    const n = new Image();
    n.onload = () => { o.img.src = n.src; o.el.classList.add('ok'); o.busy = false; o.t.textContent = clock(true); };
    n.onerror = () => { o.busy = false; };
    n.src = camUrl(o.i, 'frame.jpg') + '?t=' + Date.now();
  }
}
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
let camTimer = null;
function openCam(c) {
  const v = $('#cam');
  v.innerHTML = `<img alt=""><div class="cvh"><div><b>${esc(c.name)}</b><span class="livep">${t('live')}</span></div>
    <button class="x">${ic('close')}</button></div>`;
  $('img', v).src = camUrl(c.i, 'stream.mjpeg');
  v.hidden = false; requestAnimationFrame(() => v.classList.add('show'));
  const close = () => {
    $('img', v).src = BLANK; v.classList.remove('show'); clearTimeout(camTimer);
    setTimeout(() => { v.hidden = true; v.innerHTML = ''; }, 250);
  };
  $('.x', v).onclick = close;
  clearTimeout(camTimer); camTimer = setTimeout(close, 180000);
}

/* ------------------------------------------------------------------ Summary chips */
const isTemp = it => kindOf(it) === 'sensor' && it.dc === 'temperature';
const lightLike = it => kindOf(it) === 'light';
function chips(items, home) {
  const box = H('div', 'chips');
  if (home && (CFG.weather || CFG.outside)) {
    const c = H('div', 'chip');
    box.append(c);
    watchV([CFG.weather, CFG.outside], () => {
      const w = st(CFG.weather), o = st(CFG.outside);
      const tv = o && !NA.has(o.s) ? parseFloat(o.s) : w && w.a.temperature;
      c.style.setProperty('--c', '#64D2FF');
      c.innerHTML = `${ic(WI[w && w.s] || 'weather-cloudy')}<div><b>${tv != null && !isNaN(tv) ? num(tv) + '°' : '–'}</b><span>${(w && L['w_' + w.s]) || t('weather')}</span></div>`;
    });
  }
  const climate = items.filter(it => kindOf(it) === 'climate');
  const temps = climate.length ? [] : items.filter(isTemp);
  if (climate.length || temps.length) {
    const c = H('button', 'chip');
    c.style.setProperty('--c', COL.climate); c.onclick = () => setView('climate');
    box.append(c);
    watchV([...climate, ...temps].map(i => i.entity), () => {
      const vals = climate.length
        ? climate.map(i => st(i.entity)).filter(x => x && x.a.current_temperature != null).map(x => x.a.current_temperature)
        : temps.map(i => parseFloat((st(i.entity) || {}).s)).filter(v => !isNaN(v));
      const heat = climate.filter(i => (st(i.entity) || { a: {} }).a.hvac_action === 'heating').length;
      const lo = Math.min(...vals), hi = Math.max(...vals);
      c.innerHTML = `${ic('thermometer')}<div><b>${t('climate')}</b><span>${!vals.length ? '–' : Math.round(lo) === Math.round(hi)
        ? num(lo, 0) + '°' : num(lo, 0) + '–' + num(hi, 0) + '°'}${heat ? ' · ' + t('nHeating', heat) : ''}</span></div>`;
    });
  }
  const lights = items.filter(lightLike);
  if (lights.length) {
    const c = H('button', 'chip');
    c.style.setProperty('--c', COL.light); c.onclick = () => setView('lights');
    box.append(c);
    watchV(lights.map(i => i.entity), () => {
      const n = lights.filter(i => (st(i.entity) || {}).s === 'on').length;
      c.innerHTML = `${ic(n ? 'lightbulb-on' : 'lightbulb')}<div><b>${t('lights')}</b><span>${n ? t('nOn', n) : t('allOff')}</span></div>`;
    });
  }
  const sec = items.filter(it => ['alarm', 'lock', 'contact', 'garage'].includes(kindOf(it)));
  if (sec.length) {
    const c = H('button', 'chip');
    c.onclick = () => setView('security');
    box.append(c);
    watchV(sec.map(i => i.entity), () => {
      const open = sec.filter(i => ['contact', 'garage'].includes(kindOf(i)) && info(i).on).length;
      const locks = sec.filter(i => kindOf(i) === 'lock');
      const unl = locks.filter(i => (st(i.entity) || {}).s === 'unlocked').length;
      const al = sec.find(i => kindOf(i) === 'alarm'), ax = al && st(al.entity);
      const parts = [];
      if (ax && ax.s !== 'disarmed' && !NA.has(ax.s)) parts.push(t('armedS'));
      if (open) parts.push(t('nOpen', open));
      if (unl) parts.push(unl === 1 && locks.length === 1 ? t('doorUnl') : t('nUnl', unl));
      c.style.setProperty('--c', open || unl ? '#FF9F0A' : '#0A84FF');
      c.innerHTML = `${ic(open || unl ? 'shield-alert' : 'shield-check')}<div><b>${t('security')}</b><span>${parts.join(' · ') || t('allSafe')}</span></div>`;
    });
  }
  const cov = items.filter(it => kindOf(it) === 'cover');
  if (cov.length) {
    const c = H('div', 'chip');
    c.style.setProperty('--c', COL.cover);
    box.append(c);
    watchV(cov.map(i => i.entity), () => {
      const n = cov.filter(i => info(i).on).length;
      c.innerHTML = `${ic(n ? 'window-shutter-open' : 'window-shutter')}<div><b>${t('blinds')}</b><span>${!n ? t('allClosed') : n === cov.length ? t('allOpen') : t('nOpen', n)}</span></div>`;
    });
  }
  return box;
}
const WT = {
  en: { 'clear-night': 'Clear', cloudy: 'Cloudy', exceptional: 'Severe', fog: 'Fog', hail: 'Hail', lightning: 'Thunderstorm',
    'lightning-rainy': 'Thunderstorm', partlycloudy: 'Partly cloudy', pouring: 'Heavy rain', rainy: 'Rain', snowy: 'Snow',
    'snowy-rainy': 'Sleet', sunny: 'Sunny', windy: 'Windy', 'windy-variant': 'Windy' },
  de: { 'clear-night': 'Klar', cloudy: 'Bewölkt', exceptional: 'Unwetter', fog: 'Nebel', hail: 'Hagel', lightning: 'Gewitter',
    'lightning-rainy': 'Gewitter', partlycloudy: 'Teils bewölkt', pouring: 'Starkregen', rainy: 'Regen', snowy: 'Schnee',
    'snowy-rainy': 'Schneeregen', sunny: 'Sonnig', windy: 'Windig', 'windy-variant': 'Windig' }
};
const WI = {
  'clear-night': 'weather-night', cloudy: 'weather-cloudy', exceptional: 'alert', fog: 'weather-fog', hail: 'weather-hail',
  lightning: 'weather-lightning', 'lightning-rainy': 'weather-lightning-rainy', partlycloudy: 'weather-partly-cloudy',
  pouring: 'weather-pouring', rainy: 'weather-rainy', snowy: 'weather-snowy', 'snowy-rainy': 'weather-snowy-rainy',
  sunny: 'weather-sunny', windy: 'weather-windy', 'windy-variant': 'weather-windy-variant'
};

/* ------------------------------------------------------------------ Views */
const PALETTES = [
  ['#8a4a1f', '#6b2f3a', '#2b2f6b'], ['#1f6b4a', '#2b5b3a', '#6b5a1f'], ['#8a2f5b', '#5b2f7a', '#2f4a8a'],
  ['#5b2f8a', '#2f3a8a', '#8a2f6b'], ['#2b2f7a', '#1c1f4c', '#4a2f6b'], ['#1f6b6b', '#1f4a6b', '#3a2f6b'],
  ['#1f5b8a', '#1f7a8a', '#2b3a6b'], ['#3a4a5b', '#2b3a4c', '#5b4a3a'], ['#2f6b3a', '#1f5b5b', '#6b6b2f'], ['#7a3a12', '#5b2f3a', '#2f2f6b']
];
const WALL = {
  home: ['#2b3a8c', '#7a2f6b', '#c2673a'], climate: ['#7a3a12', '#a3471f', '#3a2a6b'], lights: ['#6b5212', '#8a6a1a', '#3a2a5b'],
  security: ['#123a6b', '#1f2f7a', '#2a5b6b'], cameras: ['#1c2733', '#2b3a4c', '#3a2b4c']
};
/* Fester Hintergrund (statt Farben je Raum): Sonne, Farbverlauf oder eigenes Bild */
function bgCss(bg) {
  if (bg.type === 'sun') return '';
  if (bg.type === 'gradient') return `linear-gradient(${bg.angle || 180}deg, ${bg.c1}, ${bg.c2})`;
  if (bg.type === 'image' && bg.img) return `#000 url('${BASE}/wallpaper?v=${bg.img}') center / cover no-repeat`;
  return null;
}
let wallTop = 0;
function wall(id) {
  const bg = CFG.bg || {}, fixed = bgCss(bg), w = $('#wall');
  if (fixed != null) {
    if (!w.classList.contains('fixed')) {
      w.classList.add('fixed'); w.style.setProperty('--dim', (bg.dim == null ? 15 : bg.dim) / 100);
      if (bg.type === 'sun') w.children[0].className = 'bg-sun'; else w.children[0].style.background = fixed;
      w.children[0].style.opacity = 1;
      document.body.classList.add('bright');
    }
    return;
  }
  const ri = CFG.rooms.findIndex(r => r.id === id);
  const [a, b, c] = WALL[id] || PALETTES[Math.max(0, ri) % PALETTES.length], ls = $('#wall').children, n = ls[wallTop ^ 1];
  n.style.background = `radial-gradient(60% 70% at 12% 8%, ${a} 0%, transparent 70%),
    radial-gradient(55% 65% at 95% 20%, ${b} 0%, transparent 70%),
    radial-gradient(70% 70% at 60% 110%, ${c} 0%, transparent 70%), #07080d`;
  n.style.opacity = 1; ls[wallTop].style.opacity = 0; wallTop ^= 1;
}

const allItems = () => CFG.rooms.flatMap(r => r.items);
const visCams = () => CFG.cams.filter(c => !c.hidden);
const CATS = {
  climate: it => kindOf(it) === 'climate' || isTemp(it),
  lights: lightLike,
  security: it => ['alarm', 'lock', 'garage', 'pulse', 'contact', 'alert'].includes(kindOf(it))
};
function nav() {
  const n = [['home', t('home'), 'home-variant']];
  if (allItems().some(CATS.climate)) n.push(['climate', t('climate'), 'thermometer']);
  if (allItems().some(CATS.lights)) n.push(['lights', t('lights'), 'lightbulb']);
  if (allItems().some(CATS.security) || visCams().length) n.push(['security', t('security'), 'shield-home']);
  if (visCams().length) n.push(['cameras', t('cameras'), 'cctv']);
  return n;
}
/* Seitenleiste: auto = quer angedockt, hochkant ausgeblendet (Knopf öffnet sie als Overlay); show/hide = Startzustand */
const narrowQ = matchMedia('(orientation: portrait), (max-width: 899px)');
let sideOpen = true;
function sideMode() {
  const m = CFG.sidebar || 'auto';
  document.body.classList.toggle('overlay', narrowQ.matches && m !== 'show');
  sideSet(m === 'show' || (m === 'auto' && !narrowQ.matches));
}
function sideSet(open) {
  sideOpen = open;
  document.body.classList.toggle('side-off', !open);
  $('#stog').innerHTML = ic('dock-left');
}
function sideInit() {
  $('#stog').onclick = () => { document.body.classList.add('anim'); sideSet(!sideOpen); };
  $('#scrim').onclick = () => sideSet(false);
  narrowQ.addEventListener ? narrowQ.addEventListener('change', sideMode) : narrowQ.addListener(sideMode);
  sideMode();
}
function side() {
  const s = $('#side');
  s.innerHTML = `<div class="sht">${esc(CFG.title)}</div>`;
  const row = (id, name, icon) => {
    const b = H('button', 'nv', `<span class="ni">${ic(icon)}</span><span>${esc(name)}</span>`);
    b.dataset.v = id; b.onclick = () => { setView(id); if (document.body.classList.contains('overlay')) sideSet(false); }; return b;
  };
  for (const [id, n, i] of nav()) s.append(row(id, n, i));
  if (CFG.rooms.length) s.append(H('div', 'shd', t('rooms')));
  for (const r of CFG.rooms) s.append(row(r.id, r.name, r.icon));
}
function section(title, onTitle) {
  const sec = H('section', 'sec');
  const h = H(onTitle ? 'button' : 'div', 'sh', `<span>${esc(title)}</span>${onTitle ? ic('chevron-right') : ''}`);
  if (onTitle) h.onclick = onTitle;
  const g = H('div', 'grid');
  sec.append(h, g);
  return [sec, g];
}
const fullName = it => ROOM[it.entity] && !it.name.includes(ROOM[it.entity].name) && it.name.split(' ').length < 2
  ? it.name + ' ' + ROOM[it.entity].name : it.name;
function camSection(title, big) {
  const [cs, cg] = section(title, big ? null : () => setView('cameras'));
  cg.className = 'grid cams' + (big ? ' big' : '');
  visCams().forEach(cm => cg.append(camTile(cm)));
  return cs;
}

function setView(id) {
  VIEW.clear(); CAMT = []; camIO.disconnect();
  const c = $('#content'), sub = $('#sub');
  c.innerHTML = ''; sub.innerHTML = '';
  for (const b of document.querySelectorAll('.nv')) b.classList.toggle('sel', b.dataset.v === id);
  wall(id);
  const room = CFG.rooms.find(r => r.id === id);
  $('#title').textContent = room ? room.name : id === 'home' ? CFG.title : t(id);
  if (id === 'home') {
    sub.append(chips(allItems(), true));
    const hm = CFG.home || { mode: 'all', group: 'rooms', cams: true, favs: [] }, fav = hm.mode === 'favorites';
    if (hm.cams !== false && visCams().length) c.append(camSection(t('cameras')));
    const scs = CFG.scenes.filter(sc => sc.fav !== false);
    if (scs.length) {
      const [ss, sg] = section(t('scenes'));
      scs.forEach(sc => sg.append(sceneTile(sc)));
      c.append(ss);
    }
    const byEnt = Object.fromEntries(allItems().map(it => [it.entity, it]));
    if (hm.group === 'none') {
      const its = fav ? hm.favs.map(e => byEnt[e]).filter(Boolean) : allItems();
      if (its.length) {
        const [fs, fg] = section(t(fav ? 'favorites' : 'devices'));
        its.forEach(it => fg.append(tile(it, fullName(it))));
        c.append(fs);
      }
    } else {
      for (const r of CFG.rooms) {
        const its = fav ? hm.favs.filter(e => ROOM[e] === r).map(e => byEnt[e]) : r.items;
        if (!its.length) continue;
        const [rs, rg] = section(r.name, () => setView(r.id));
        its.forEach(it => rg.append(tile(it)));
        c.append(rs);
      }
    }
  } else if (room) {
    sub.append(chips(room.items));
    const groups = [['security', ['lock', 'alarm', 'garage', 'pulse']], ['lights', ['light']], ['climate', ['climate']],
      ['blinds', ['cover']], ['outlets', ['outlet', 'switch', 'fan']], ['sensors', ['contact', 'motion', 'alert', 'sensor', 'binary']]];
    for (const [title, ks] of groups) {
      const its = room.items.filter(it => ks.includes(kindOf(it)));
      if (!its.length) continue;
      const [s, g] = section(t(title));
      its.forEach(it => g.append(tile(it)));
      c.append(s);
    }
  } else if (id === 'cameras') {
    c.append(camSection(t('allCams'), true));
  } else {
    const f = CATS[id];
    sub.append(chips(allItems().filter(f)));
    if (id === 'security') {
      const acc = allItems().filter(it => ['alarm', 'lock', 'garage', 'pulse'].includes(kindOf(it)));
      if (acc.length) { const [as, ag] = section(t('access')); acc.forEach(it => ag.append(tile(it))); c.append(as); }
      if (visCams().length) c.append(camSection(t('cameras')));
      const dw = allItems().filter(it => ['contact', 'alert'].includes(kindOf(it)));
      if (dw.length) { const [ds, dg] = section(t('doorsWin')); dw.forEach(it => dg.append(tile(it, fullName(it)))); c.append(ds); }
    } else {
      for (const r of CFG.rooms) {
        const its = r.items.filter(f);
        if (!its.length) continue;
        const [rs, rg] = section(r.name, () => setView(r.id));
        its.forEach(it => rg.append(tile(it)));
        c.append(rs);
      }
    }
  }
  $('#main').scrollTop = 0;
  setTimeout(camLoop, 50);
}

/* ------------------------------------------------------------------ Detail sheet */
function openSheet(it) {
  SHEET.clear();
  const sh = $('#sheet'), k = kindOf(it), room = ROOM[it.entity];
  sh.innerHTML = `<div class="sp"><div class="sph"><div class="si"></div><div class="sht2"><div class="sn">${esc(it.name)}</div>
    <div class="ss"></div></div><button class="x">${ic('close')}</button></div><div class="sc"></div></div>`;
  const si = $('.si', sh), ss = $('.ss', sh), sc = $('.sc', sh);
  watchS([it.entity], () => {
    const r = info(it);
    si.style.setProperty('--c', r.color);
    si.classList.toggle('on', r.on && !r.na);
    si.innerHTML = r.badge ? `<span class="badge">${r.badge}</span>` : ic(r.icon);
    ss.textContent = (room ? room.name + ' · ' : '') + r.status;
  });
  const x = st(it.entity);
  if (!x || NA.has(x.s)) sc.append(H('div', 'big na', `${ic('alert-circle')}<div>${t('noResp')}</div><p>${t('noRespLong')}</p>`));
  else if (k === 'light' && dimmable(x.a)) sc.append(slider(it, 'light'));
  else if (k === 'cover' && dom(it.entity) === 'cover' && (x.a.supported_features & 4)) sc.append(slider(it, 'cover'), coverButtons(it));
  else if (k === 'cover' || k === 'garage') sc.append(toggleCap(it), coverButtons(it));
  else if (TOGGLE.has(k) || k === 'lock' || k === 'pulse') sc.append(toggleCap(it));
  else if (k === 'climate') sc.append(thermostat(it));
  else if (k === 'alarm') sc.append(alarmList(it));
  else sc.append(bigState(it));
  sh.hidden = false;
  requestAnimationFrame(() => sh.classList.add('show'));
  const close = () => { SHEET.clear(); sh.classList.remove('show'); setTimeout(() => { if (!sh.classList.contains('show')) { sh.hidden = true; sh.innerHTML = ''; } }, 260); };
  $('.x', sh).onclick = close;
  sh.onclick = e => { if (e.target === sh) close(); };
  sh._close = close;
}
const closeSheet = () => { const sh = $('#sheet'); if (!sh.hidden && sh._close) sh._close(); };

function toggleCap(it) {
  const box = H('div', 'ctl'), cap = H('button', 'cap tog'), lbl = H('div', 'clbl');
  box.append(lbl, cap);
  watchS([it.entity], () => {
    const r = info(it);
    cap.classList.toggle('on', r.on); cap.style.setProperty('--c', r.color);
    cap.innerHTML = `<div class="knob">${ic(r.icon)}</div>`;
    lbl.textContent = r.status;
  });
  cap.onclick = () => primary(it);
  return box;
}
function slider(it, mode) {
  const box = H('div', 'ctl'), lbl = H('div', 'clbl'), cap = H('div', 'cap sl');
  cap.innerHTML = `<div class="fill"></div><div class="sg"></div>`;
  box.append(lbl, cap);
  const fill = $('.fill', cap), sg = $('.sg', cap);
  let drag = false, val = 0;
  const show = (v, live) => {
    val = v; fill.style.height = v + '%';
    const r = info(it);
    cap.style.setProperty('--c', r.color);
    lbl.textContent = mode === 'light' ? (v ? v + ' %' : t('off'))
      : live ? (v >= 100 ? t('open') : v <= 0 ? t('closed') : t('pctOpen', v)) : r.status;
    sg.innerHTML = ic(mode === 'light' ? it.icon : v > 0 && it.icon === 'window-shutter' ? 'window-shutter-open' : it.icon);
    cap.classList.toggle('dark', v > 18);
  };
  watchS([it.entity], () => {
    if (drag) return;
    const x = st(it.entity); if (!x) return;
    show(mode === 'light' ? (x.s === 'on' ? Math.max(1, Math.round((x.a.brightness || 255) / 2.55)) : 0) : coverPos(x));
  });
  const at = e => { const b = cap.getBoundingClientRect(); return Math.round(Math.min(100, Math.max(0, (b.bottom - e.clientY) / b.height * 100))); };
  cap.onpointerdown = e => { drag = true; cap.setPointerCapture(e.pointerId); cap.classList.add('drag'); show(at(e), true); };
  cap.onpointermove = e => { if (drag) show(at(e), true); };
  cap.onpointerup = cap.onpointercancel = async () => {
    if (!drag) return;
    cap.classList.remove('drag');
    let v = val;
    if (mode === 'light') await (v ? call('light', 'turn_on', it.entity, { brightness_pct: v }) : call('light', 'turn_off', it.entity));
    else { v = Math.round(v / 5) * 5; show(v, true); await call('cover', 'set_cover_position', it.entity, { position: v }); }
    setTimeout(() => { drag = false; }, 1500);
  };
  return box;
}
function coverButtons(it) {
  const row = H('div', 'rbtn'), d = dom(it.entity);
  const btns = d === 'valve' ? [['open_valve', 'arrow-up', t('openV')], ['close_valve', 'arrow-down', t('close')]]
    : [['open_cover', 'arrow-up', t('openV')], ['stop_cover', 'stop', t('stop')], ['close_cover', 'arrow-down', t('close')]];
  for (const [svc, icon, label] of btns) {
    const b = H('button', 'rb', `${ic(icon)}<span>${label}</span>`);
    const go = () => { press(b); call(d, svc, it.entity); };
    b.onclick = () => it.confirm ? alertBox(it.name, it.confirm === true ? t('confirmGarage', it.name) : it.confirm, label, go) : go();
    row.append(b);
  }
  return row;
}
function thermostat(it) {
  const box = H('div', 'ctl thermo');
  const R = 130, C = 160, A0 = 135, SPAN = 270;
  box.innerHTML = `<svg class="dial" viewBox="0 0 320 320">
      <defs><linearGradient id="tg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FFB340"/><stop offset="1" stop-color="#FF6A00"/></linearGradient></defs>
      <path class="trk" d="${arc(C, R, A0, A0 + SPAN)}"/><path class="val" d=""/><circle class="cur" r="5"/><circle class="knob" r="17"/>
    </svg>
    <div class="dc"><div class="dm"></div><div class="dv"></div><div class="dn"></div></div>
    <div class="pm"><button class="mi">${ic('minus')}</button><button class="pl">${ic('plus')}</button></div>
    <div class="seg"></div>`;
  const svg = $('svg', box), val = $('.val', svg), knob = $('.knob', svg), cur = $('.cur', svg);
  const dm = $('.dm', box), dv = $('.dv', box), dn = $('.dn', box), seg = $('.seg', box);
  let drag = false, tv = 20, timer = null, lo = 7, hi = 30, step = 0.5;
  const ang = v => A0 + (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo) * SPAN;
  const pt = a => [C + R * Math.cos(a * Math.PI / 180), C + R * Math.sin(a * Math.PI / 180)];
  const draw = (v, x) => {
    tv = v;
    box.classList.toggle('off', x.s === 'off');
    val.setAttribute('d', arc(C, R, A0, Math.max(A0 + 0.5, ang(v))));
    const [kx, ky] = pt(ang(v)); knob.setAttribute('cx', kx); knob.setAttribute('cy', ky);
    if (x.a.current_temperature != null) { const [cx, cy] = pt(ang(x.a.current_temperature)); cur.setAttribute('cx', cx); cur.setAttribute('cy', cy); }
    dm.textContent = x.s === 'off' ? t('off') : x.a.hvac_action === 'heating' ? t('heatTo', '').trim() : t('setTo');
    dv.innerHTML = num(v) + '<small>°</small>';
    dn.textContent = x.a.current_temperature != null ? t('current', num(x.a.current_temperature) + '°') : '';
  };
  watchS([it.entity], () => {
    const x = st(it.entity); if (!x) return;
    lo = x.a.min_temp != null ? x.a.min_temp : 7; hi = x.a.max_temp != null ? x.a.max_temp : 30;
    step = Math.max(0.5, x.a.target_temp_step || 0.5);
    if (!drag && !timer) draw(x.a.temperature != null ? x.a.temperature : lo, x);
    seg.innerHTML = '';
    const modes = (x.a.hvac_modes || ['heat', 'off']).filter(m => ['off', 'heat', 'cool', 'auto', 'heat_cool'].includes(m));
    modes.sort((p, q) => (p === 'off' ? -1 : 0) - (q === 'off' ? -1 : 0));
    for (const m of modes) {
      const b = H('button', x.s === m ? 'sel' : '', t({ off: 'off', heat: 'heat', cool: 'cool', auto: 'auto', heat_cool: 'auto' }[m]));
      b.onclick = () => call('climate', 'set_hvac_mode', it.entity, { hvac_mode: m });
      seg.append(b);
    }
  });
  const send = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => { await call('climate', 'set_temperature', it.entity, { temperature: tv }); setTimeout(() => { timer = null; }, 1500); }, 700);
  };
  const fromEv = e => {
    const b = svg.getBoundingClientRect();
    let a = Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2)) * 180 / Math.PI;
    a = (a - A0 + 720) % 360;
    if (a > SPAN) a = a > SPAN + (360 - SPAN) / 2 ? 0 : SPAN;
    return Math.round((lo + a / SPAN * (hi - lo)) / step) * step;
  };
  svg.onpointerdown = e => { drag = true; svg.setPointerCapture(e.pointerId); draw(fromEv(e), st(it.entity)); };
  svg.onpointermove = e => { if (drag) draw(fromEv(e), st(it.entity)); };
  svg.onpointerup = svg.onpointercancel = () => { if (drag) { drag = false; send(); } };
  $('.mi', box).onclick = () => { draw(Math.max(lo, +(tv - step).toFixed(1)), st(it.entity)); send(); };
  $('.pl', box).onclick = () => { draw(Math.min(hi, +(tv + step).toFixed(1)), st(it.entity)); send(); };
  return box;
}
function arc(c, r, a0, a1) {
  const p = a => [c + r * Math.cos(a * Math.PI / 180), c + r * Math.sin(a * Math.PI / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}
function alarmList(it) {
  const box = H('div', 'ctl list');
  watchS([it.entity], () => {
    const x = st(it.entity); if (!x) return;
    const f = x.a.supported_features || 0;
    const modes = [['disarmed', null, 'shield-off-outline']];
    if (f & 1) modes.push(['armed_home', 'home', 'home-lock']);
    if (f & 2) modes.push(['armed_away', 'away', 'shield-lock']);
    if (f & 4) modes.push(['armed_night', 'night', 'shield-moon']);
    box.innerHTML = `<div class="lh">${t('secSystem')}</div>`;
    const grp = H('div', 'lg');
    for (const [s, mode, icon] of modes) {
      const cur = ARMST ? ARMST.mode === mode : x.s === s;
      const row = H('button', 'lr' + (cur ? ' sel' : ''), `<span class="li">${ic(icon)}</span><span class="lt">${t('a_' + s)}</span>${cur ? ic('check') : ''}`);
      row.onclick = async () => {
        if (cur || !mode || it.entity !== CFG.alarm) return;
        const j = await post('/api/arm', { entity_id: it.entity, mode });
        if (j.ok) closeSheet();
      };
      grp.append(row);
    }
    box.append(grp, H('p', 'hint', t('armHint', CFG.armdelay)));
  });
  return box;
}
function bigState(it) {
  const box = H('div', 'ctl'), b = H('div', 'big');
  box.append(b);
  watchS([it.entity], () => {
    const r = info(it), x = st(it.entity);
    b.style.setProperty('--c', r.color);
    b.classList.toggle('on', r.on);
    const v = kindOf(it) === 'sensor' && x && !isNaN(parseFloat(x.s)) ? num(parseFloat(x.s)) + ' ' + (x.a.unit_of_measurement || '') : r.status;
    b.innerHTML = `<div class="bi">${ic(r.icon)}</div><div class="bv">${esc(v)}</div>`;
  });
  return box;
}

/* ------------------------------------------------------------------ Alert and banner */
function alertBox(title, text, okText, fn) {
  const a = $('#alert');
  a.innerHTML = `<div class="al"><div class="alb"><b>${esc(title)}</b><p>${esc(text)}</p></div>
    <div class="alr"><button class="cn">${t('cancel')}</button><button class="ok">${esc(okText)}</button></div></div>`;
  a.hidden = false; requestAnimationFrame(() => a.classList.add('show'));
  const close = () => { a.classList.remove('show'); setTimeout(() => { a.hidden = true; }, 200); };
  $('.cn', a).onclick = close;
  $('.ok', a).onclick = () => { close(); fn(); };
}
let bannerT = null;
function banner(text, bad, sticky) {
  const b = $('#banner');
  b.innerHTML = `<span class="bdot${bad ? ' bad' : ''}">${ic(bad ? 'alert-circle' : 'check-circle')}</span><span>${esc(text)}</span>`;
  b.hidden = false; requestAnimationFrame(() => b.classList.add('show'));
  banner.sticky = !!sticky;
  clearTimeout(bannerT);
  if (!sticky) bannerT = setTimeout(hideBanner, 3500);
}
function hideBanner() { const b = $('#banner'); b.classList.remove('show'); banner.sticky = false; setTimeout(() => { if (!b.classList.contains('show')) b.hidden = true; }, 300); }

/* ------------------------------------------------------------------ Clock (time of the HA server) */
function clock(short, ms) {
  const d = new Date((ms || now()) + (TZ != null ? TZ * 60000 : -new Date().getTimezoneOffset() * 60000));
  const tm = String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  if (short) return tm;
  $('#time').textContent = tm;
  $('#date').textContent = d.toLocaleDateString(LOC, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
}

/* ------------------------------------------------------------------ Doorbell: camera full screen */
let RING = null;
function ringSet(r) {
  const v = $('#ring');
  RING = r && r.until > now() ? r : null;
  if (!RING) {
    const img = $('img', v); if (img) img.src = BLANK;
    v.classList.remove('show');
    setTimeout(() => { if (!v.classList.contains('show')) { v.hidden = true; v.innerHTML = ''; } }, 300);
    return;
  }
  if (!v.hidden && v.dataset.at === String(RING.at)) return;
  const cam = RING.cam != null ? CFG.cams[RING.cam] : null;
  closeSheet();
  v.dataset.at = RING.at;
  v.innerHTML = `${cam ? '<img alt="">' : `<div class="nocam">${ic('bell-ring')}</div>`}<div class="note"><div class="nap">${ic('bell-ring')}</div><div class="nt"><div class="nh"><b>${esc((cam ? cam.name : t('home')).toUpperCase())}</b>
    <span>${clock(true, RING.at)}</span></div><div class="nb">${t('rang')}</div></div></div><button class="rx">${t('close')}</button>`;
  if (cam) $('img', v).src = camUrl(cam.i, 'stream.mjpeg');
  $('.rx', v).onclick = () => { ringSet(null); post('/api/ring_close', {}); };
  v.hidden = false; requestAnimationFrame(() => v.classList.add('show'));
}

/* ------------------------------------------------------------------ Alarm: full screen with passcode */
const OVS = {
  counting: { c: '#FF9F0A', t: 'ovArming', s: 'ovCancelHint', i: 'shield-lock' },
  arming: { c: '#FF9F0A', t: 'ovArming', s: 'ovCancelHint', i: 'shield-lock' },
  armed: { c: '#FF453A', t: 'ovArmed', s: 'ovOffHint', i: 'shield-lock' },
  pending: { c: '#FF9F0A', t: 'ovPending', s: 'ovPendingHint', i: 'shield-alert' },
  triggered: { c: '#FF3B30', t: 'ovTriggered', s: 'ovOffHint', i: 'alarm-light' },
  wait: { c: '#FF9F0A', t: 'ovArming', s: 'ovWait', i: 'shield-lock' },
  fail: { c: '#FF9F0A', t: 'ovFail', s: '', i: 'shield-alert' },
  ok: { c: '#30D158', t: 'alarmOff', s: '', i: 'check' }
};
let ovMsg = null, ovTimer = null, armWait = 0, ovBuilt = null, ovTick = null, pin = '', lockUntil = 0;
function ovState() {
  if (!CFG || !CFG.alarm) return null;
  if (ovMsg && ovMsg.until > Date.now()) return ovMsg.kind;
  if (ARMST) return 'counting';
  const x = st(CFG.alarm);
  if (x && x.s.startsWith('armed_')) return 'armed';
  if (x && ['arming', 'pending', 'triggered'].includes(x.s)) return x.s;
  if (armWait > Date.now()) return 'wait';
  return null;
}
function armSet(a) {
  const was = ARMST;
  ARMST = a || null;
  if (!a && was) {
    if (now() >= was.until - 2000) armWait = Date.now() + 8000;
    else if (!ovMsg) flash('ok', t('cancelled'), t('staysOff'));
  }
  ovSync(); fire(CFG.alarm);
}
function armFail(m) { armWait = 0; flash('fail', t('ovFail'), m.error ? t('ovFailOpen', m.error) : t('ovFailHA'), 8000); }
function flash(kind, title, text, ms = 1800) { ovMsg = { kind, title, text, until: Date.now() + ms }; ovSync(); clearTimeout(ovTimer); ovTimer = setTimeout(() => { ovMsg = null; ovSync(); }, ms + 50); }
function ovSync() {
  const v = $('#ov'), k = ovState();
  if (!k) {
    if (!v.hidden) { v.classList.remove('show'); clearInterval(ovTick); setTimeout(() => { if (!ovState()) { v.hidden = true; v.innerHTML = ''; ovBuilt = null; } }, 400); }
    return;
  }
  closeSheet();
  if (v.hidden || !ovBuilt) build();
  const d = OVS[k], x = st(CFG.alarm) || { a: {} };
  v.style.setProperty('--c', d.c);
  v.className = 'show k-' + k;
  $('.ot', v).textContent = ovMsg && ovMsg.kind === k ? ovMsg.title : t(d.t);
  $('.os', v).textContent = ovMsg && ovMsg.kind === k ? ovMsg.text : k === 'armed' ? t('a_' + x.s) + ' · ' + t(d.s) : d.s ? t(d.s) : '';
  $('.oi', v).innerHTML = ic(d.i);
  tick();
}
function build() {
  const v = $('#ov');
  const LT = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ'];
  v.innerHTML = `<div class="oleft"><div class="ring"><svg viewBox="0 0 220 220"><circle class="rt" cx="110" cy="110" r="100"/>
      <circle class="rp" cx="110" cy="110" r="100"/></svg><div class="oi"></div><div class="onum"></div></div>
      <div class="ot"></div><div class="os"></div></div>
    <div class="oright"><div class="ol"></div><div class="dots"></div><div class="pad">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}"><b>${n}</b><i>${LT[n - 1]}</i></button>`).join('')}
      <span></span><button data-n="0"><b>0</b></button><button class="del" data-n="del"></button></div></div>`;
  v.hidden = false;
  ovBuilt = true; pin = ''; dots();
  v.querySelectorAll('.pad button').forEach(b => b.onpointerdown = e => {
    e.preventDefault();
    if (lockUntil > Date.now()) return;
    b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
    const n = b.dataset.n;
    if (n === 'del') pin = pin.slice(0, -1);
    else if (pin.length < 8) pin += n;
    dots();
    if (pin.length >= (CFG.codelen || 4)) submit();
  });
  clearInterval(ovTick); ovTick = setInterval(tick, 250);
}
function dots() {
  const d = $('#ov .dots'); if (!d) return;
  const n = Math.max(CFG.codelen || 4, pin.length);
  d.innerHTML = Array.from({ length: n }, (_, i) => `<span class="${i < pin.length ? 'f' : ''}"></span>`).join('');
  const del = $('#ov .del'); if (del) del.textContent = pin ? t('del') : '';
}
async function submit() {
  const code = pin, counting = !!ARMST;
  const j = counting ? await post('/api/arm_cancel', { code })
    : await call('alarm_control_panel', 'alarm_disarm', CFG.alarm, {}, { code });
  pin = ''; dots();
  if (j.ok) { armWait = 0; flash('ok', counting ? t('cancelled') : t('alarmOff'), counting ? t('staysOff') : t('welcome')); return; }
  const d = $('#ov .dots');
  if (d) { d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); }
  if (navigator.vibrate) navigator.vibrate(200);
  if (j.lock) lockUntil = Date.now() + j.lock * 1000;
}
function tick() {
  const v = $('#ov'); if (v.hidden || !ovBuilt) return;
  const k = ovState(), x = st(CFG.alarm) || { a: {} }, rp = $('.rp', v), on = $('.onum', v), ol = $('.ol', v);
  let left = null, total = null;
  if (k === 'counting' && ARMST) { left = (ARMST.until - now()) / 1000; total = ARMST.total; }
  else if ((k === 'arming' || k === 'pending') && x.a.delay && x.lc) { total = x.a.delay; left = total - (now() - x.lc) / 1000; }
  const C = 2 * Math.PI * 100;
  rp.style.strokeDasharray = C;
  if (left != null && total) {
    left = Math.max(0, left);
    rp.style.strokeDashoffset = C * (1 - left / total);
    on.textContent = Math.ceil(left); v.classList.add('count');
  } else { rp.style.strokeDashoffset = 0; on.textContent = ''; v.classList.remove('count'); }
  const lk = lockUntil - Date.now();
  ol.textContent = lk > 0 ? t('locked2', Math.ceil(lk / 1000)) : t('enterCode');
  v.classList.toggle('locked', lk > 0);
}

/* ------------------------------------------------------------------ Start */
async function start() {
  const [cfg, ui] = await Promise.all([
    fetch(BASE + '/api/config', { cache: 'no-store' }).then(r => r.json()),
    fetch('/static/ui-icons.json?v=0.4.0').then(r => r.json())]);
  CFG = cfg; ICONS = { ...ui, ...cfg.icons };
  const lang = CFG.lang === 'de' ? 'de' : 'en';
  L = { ...STR[lang] }; for (const [k, v] of Object.entries(WT[lang])) L['w_' + k] = v;
  LOC = lang === 'de' ? 'de-DE' : /^en\b/.test(navigator.language || '') ? navigator.language : 'en-US';
  document.documentElement.lang = lang;
  document.title = CFG.title;
  for (const r of CFG.rooms) for (const it of r.items) ROOM[it.entity] = r;
  $('#wall').innerHTML = '<div></div><div></div>';
  camIO = new IntersectionObserver(es => { for (const e of es) if (e.target._cam) e.target._cam.vis = e.isIntersecting; setTimeout(camLoop, 30); },
    { root: $('#main'), rootMargin: '40px' });
  side(); sideInit();
  setView('home');
  if (CFG.alarm) watch([CFG.alarm], ovSync);
  clock(); setInterval(clock, 1000);
  setInterval(camLoop, 2000);
  setInterval(() => { if (RING && RING.until < now()) ringSet(null); }, 1000);
  document.addEventListener('visibilitychange', camLoop);
  connect();
}
start();
