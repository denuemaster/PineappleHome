'use strict';
/* PineappleHome admin: Home Assistant connection, rooms and devices, scenes, cameras, alarm, doorbell, display. Saves automatically. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function H(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uid = p => p + '-' + Math.random().toString(36).slice(2, 8);
let A = { cfg: null, status: {}, layout: {}, icons: {}, ents: null, areas: [], lang: 'de', page: 'overview' };
let ICONS = {};

/* ------------------------------------------------------------------ texts */
const STR = {
  de: {
    overview: 'Übersicht', rooms: 'Räume', home: 'Zuhause', scenes: 'Szenen', cameras: 'Kameras', security: 'Sicherheit', display: 'Anzeige',
    connection: 'Home Assistant', account: 'Konto', addRoom: 'Raum hinzufügen', newRoom: 'Neuer Raum', addDevice: 'Gerät hinzufügen',
    saved: 'Gespeichert', saveFail: 'Speichern fehlgeschlagen', devices: 'Geräte', noDevices: 'Noch keine Geräte in diesem Raum.',
    search: 'Suchen', all: 'Alle', lights: 'Licht', switches: 'Schalter', covers: 'Rollos & Tore', climate: 'Klima', locks: 'Schlösser',
    sensors: 'Sensoren', alarm: 'Alarm', added: 'Hinzugefügt', inRoom: 'in $1', allAreas: 'Alle Bereiche', noArea: 'Ohne Bereich',
    showing: '$1 von $2', done: 'Fertig', cancel: 'Abbrechen', del: 'Löschen', remove: 'Aus dem Raum entfernen', name: 'Name', icon: 'Symbol',
    type: 'Darstellung', auto: 'Automatisch', confirm: 'Rückfrage vor dem Schalten', confirmAuto: 'Automatisch (Schloss, Tor)', confirmNo: 'Nie',
    confirmStd: 'Immer, Standardtext', confirmOwn: 'Immer, eigener Text', confirmText: 'Text der Rückfrage', room: 'Raum', order: 'Reihenfolge',
    earlier: 'Nach vorne', later: 'Nach hinten', entity: 'Entität', delRoomQ: 'Raum „$1“ löschen?', delRoomT: 'Die Geräte verschwinden nur von der Anzeige, in Home Assistant bleibt alles.',
    up: 'Nach oben', down: 'Nach unten', changeIcon: 'Symbol wählen', iconHint: 'Suche auf Englisch, z. B. lamp, fan, door, sofa',
    k_light: 'Licht', k_switch: 'Schalter', k_outlet: 'Steckdose', k_fan: 'Ventilator', k_cover: 'Rollo', k_garage: 'Garagentor', k_pulse: 'Taster (Tor, Türöffner)',
    k_climate: 'Thermostat', k_lock: 'Schloss', k_alarm: 'Alarmanlage', k_contact: 'Tür/Fenster', k_motion: 'Bewegung', k_alert: 'Warnmelder', k_sensor: 'Messwert', k_binary: 'Ein/Aus-Sensor',
    importHA: 'Aus Home Assistant übernehmen', importT: 'Räume aus Home Assistant', importL: 'Die Bereiche aus Home Assistant werden zu Räumen, mit allen Lichtern, Schaltern, Rollos, Thermostaten, Schlössern und Sensoren darin. Danach kannst du alles umbenennen und ausblenden.',
    importAdd: 'Ausgewählte hinzufügen', importReplace: 'Alle Räume ersetzen', importNone: 'Keine Bereiche gefunden. Lege in Home Assistant Bereiche an oder füge Geräte von Hand hinzu.',
    status: 'Status', connected: 'Verbunden', disconnected: 'Nicht verbunden', haVersion: 'Home Assistant $1', entities: 'Entitäten auf der Anzeige', tablets: 'Tablets verbunden',
    tabletLink: 'Tablet-Link', tabletHint: 'Öffne diesen Link einmal auf jedem Wandtablet (z. B. in Fully Kiosk). Danach merkt sich das Tablet den Zugang.',
    copy: 'Kopieren', copied: 'Kopiert', newKey: 'Neuen Schlüssel erzeugen', newKeyQ: 'Neuen Schlüssel erzeugen?', newKeyT: 'Alle Tablets verlieren den Zugang und brauchen den neuen Link.',
    openPanel: 'Anzeige öffnen', preview: 'Vorschau', testRing: 'Klingel testen',
    sceneAdd: 'Szene hinzufügen', sceneHA: 'Szene oder Skript aus Home Assistant', sceneOwn: 'Eigene Aktion', action: 'Aktion', target: 'Ziel (JSON)', data: 'Daten (JSON)',
    color: 'Farbe', badJson: 'Kein gültiges JSON', sceneHint: 'Eine eigene Aktion wird genau so ausgeführt, wie sie hier steht, z. B. light.turn_off mit Ziel {"entity_id": ["light.a", "light.b"]}.',
    go2rtcLoad: 'Streams laden', go2rtcStreams: 'Streams auf diesem go2rtc', go2rtcManual: 'Oder Stream-Namen eingeben', go2rtcEmpty: 'go2rtc meldet keine Streams.',
    go2rtcMissing: 'Bitte Adresse (http://…) und Stream-Namen angeben.', go2rtcHave: 'Diese Kamera ist schon angelegt.', add: 'Hinzufügen',
    e_go2rtc_url: 'Die Adresse muss mit http:// oder https:// beginnen.', e_go2rtc_unreachable: 'go2rtc ist unter dieser Adresse nicht erreichbar (Port meist 1984).',
    camAdd: 'Kamera hinzufügen', camHA: 'Kamera aus Home Assistant', camGo: 'go2rtc-Stream', go2rtcUrl: 'go2rtc-Adresse', stream: 'Stream-Name',
    camHidden: 'Nur für die Klingel', camHint: 'go2rtc ist leichter als der Kamera-Proxy von Home Assistant. Adresse z. B. http://192.168.1.10:1984.',
    alarmSys: 'Alarmanlage', pin: 'PIN am Tablet', pinSet: 'gesetzt', pinNone: 'keine', countdown: 'Countdown vor dem Scharfschalten', seconds: '$1 s',
    alarmHint: 'Scharfschalten startet einen Countdown nur auf diesem Server; Home Assistant bekommt den Befehl erst danach. Solange der Alarm an ist, zeigen die Tablets ein Vollbild mit PIN-Feld. Ohne PIN gibt es kein Scharfschalten am Tablet.',
    doorbell: 'Klingel', trigger: 'Auslöser', ringCam: 'Kamera beim Klingeln', ringSecs: 'Vollbild für', ringHint: 'Auslöser kann ein Ereignis (z. B. event.klingel), ein Binärsensor oder ein Schalter sein.',
    none: 'Keine', choose: 'Auswählen', title: 'Titel', language: 'Sprache', weather: 'Wetter', outside: 'Außentemperatur',
    homePage: 'Zuhause-Seite', hmContent: 'Inhalt', hm_favorites: 'Nur Favoriten', hm_all: 'Alle Geräte', hmGroup: 'Nach Räumen trennen', hmCams: 'Kameras zeigen',
    hmHint: 'Nur Favoriten: die Zuhause-Seite zeigt nur Geräte mit Stern. Die Raum-Seiten und Klima, Licht und Sicherheit zeigen weiter alles.',
    favorites: 'Favoriten', favAdd: 'Favoriten auswählen', favNone: 'Noch keine Favoriten.', favHint: 'Reihenfolge mit den Pfeilen. Mit Raumtrennung gilt sie innerhalb jedes Raums, die Räume stehen in ihrer eigenen Reihenfolge.',
    favToggle: 'Favorit (auf der Zuhause-Seite)', sceneHome: 'Auf der Zuhause-Seite zeigen', scenesHint: 'Szenen ohne Haken stehen nicht auf der Zuhause-Seite.', noScenes: 'Noch keine Szenen angelegt.',
    sidebar: 'Seitenleiste', sb_auto: 'Automatisch', sb_show: 'Eingeblendet', sb_hide: 'Ausgeblendet',
    sbHint: 'Automatisch: quer eingeblendet, hochkant ausgeblendet. Mit dem Knopf neben dem Titel lässt sie sich auf dem Tablet jederzeit ein- und ausblenden.',
    background: 'Hintergrund', bg_rooms: 'Farben je Raum', bg_sun: 'Sonne', bg_gradient: 'Farbverlauf', bg_image: 'Eigenes Bild',
    color1: 'Farbe oben/Anfang', color2: 'Farbe unten/Ende', direction: 'Richtung', dir180: 'Von oben nach unten', dir135: 'Diagonal', dir90: 'Von links nach rechts', dir45: 'Diagonal (aufsteigend)',
    dim: 'Abdunkeln', chooseImg: 'Bild auswählen …', replaceImg: 'Anderes Bild auswählen …', removeImg: 'Bild entfernen', uploading: 'Bild wird hochgeladen …',
    imgHint: 'Das Bild wird vor dem Hochladen auf höchstens 2560 Pixel verkleinert und als JPEG gespeichert.', e_image: 'Das Bild konnte nicht gelesen werden.',
    bgHint: 'Abdunkeln hält Schrift auf hellen Hintergründen lesbar.',
    url: 'Adresse', token: 'Token', tokenSaved: 'gespeichert', verify: 'Zertifikat prüfen', testSave: 'Testen und speichern', testing: 'Teste …',
    haHint: 'Token in Home Assistant erstellen: Profil → Sicherheit → Langlebige Zugriffstoken. Das Token bleibt auf diesem Server.',
    e_auth_invalid: 'Token abgelehnt', e_unreachable: 'Home Assistant nicht erreichbar', e_bad_url: 'Adresse muss mit http:// oder https:// beginnen',
    e_not_configured: 'Noch nicht eingerichtet', e_pin_format: 'Die PIN muss 4–8 Ziffern haben', e_wrong_password: 'Falsches Passwort', e_pw_short: 'Mindestens 8 Zeichen',
    e_locked: 'Zu viele Versuche, bitte kurz warten', password: 'Passwort', pwOld: 'Aktuelles Passwort', pwNew: 'Neues Passwort', pwChange: 'Passwort ändern', logout: 'Abmelden',
    welcome: 'Willkommen bei PineappleHome', welcomeL: 'Eine Wandanzeige für Home Assistant. Lege zuerst ein Passwort für diesen Admin-Bereich fest.',
    pw2: 'Passwort wiederholen', pwMismatch: 'Die Passwörter sind verschieden', next: 'Weiter', skip: 'Überspringen',
    connectT: 'Mit Home Assistant verbinden', connectL: 'Adresse deines Home Assistant und ein langlebiges Zugriffstoken.',
    login: 'Anmelden', loginT: 'PineappleHome', loginL: 'Admin-Bereich', ready: 'Fertig!', readyL: 'Öffne den Tablet-Link auf deinen Wandtablets.',
    pickEntity: 'Entität wählen', unnamed: 'Ohne Namen', on: 'Ein', off: 'Aus', open: 'Offen', closed: 'Geschlossen', locked: 'Verriegelt', unlocked: 'Entriegelt',
    unavailable: 'Keine Antwort', disarmed: 'Aus', armed_away: 'Abwesend', armed_home: 'Zuhause', armed_night: 'Nacht', triggered: 'Ausgelöst',
    show: 'Anzeigen', sideHint: 'Tipp: Das Symbol einer Kachel bestimmt die Darstellung auf den Tablets. Tippe auf eine Kachel, um sie zu bearbeiten.',
    ringSent: 'Klingel ausgelöst', autoName: 'automatisch: $1', moveTo: 'Verschieben nach'
  },
  en: {
    overview: 'Overview', rooms: 'Rooms', home: 'Home', scenes: 'Scenes', cameras: 'Cameras', security: 'Security', display: 'Display',
    connection: 'Home Assistant', account: 'Account', addRoom: 'Add room', newRoom: 'New room', addDevice: 'Add device',
    saved: 'Saved', saveFail: 'Saving failed', devices: 'Devices', noDevices: 'No devices in this room yet.',
    search: 'Search', all: 'All', lights: 'Lights', switches: 'Switches', covers: 'Blinds & gates', climate: 'Climate', locks: 'Locks',
    sensors: 'Sensors', alarm: 'Alarm', added: 'Added', inRoom: 'in $1', allAreas: 'All areas', noArea: 'No area',
    showing: '$1 of $2', done: 'Done', cancel: 'Cancel', del: 'Delete', remove: 'Remove from room', name: 'Name', icon: 'Icon',
    type: 'Shown as', auto: 'Automatic', confirm: 'Ask before switching', confirmAuto: 'Automatic (lock, gate)', confirmNo: 'Never',
    confirmStd: 'Always, default text', confirmOwn: 'Always, own text', confirmText: 'Question', room: 'Room', order: 'Order',
    earlier: 'Move earlier', later: 'Move later', entity: 'Entity', delRoomQ: 'Delete room “$1”?', delRoomT: 'The devices only disappear from the panel; nothing changes in Home Assistant.',
    up: 'Move up', down: 'Move down', changeIcon: 'Choose icon', iconHint: 'Search in English, e.g. lamp, fan, door, sofa',
    k_light: 'Light', k_switch: 'Switch', k_outlet: 'Outlet', k_fan: 'Fan', k_cover: 'Blind', k_garage: 'Garage door', k_pulse: 'Button (gate, door opener)',
    k_climate: 'Thermostat', k_lock: 'Lock', k_alarm: 'Alarm system', k_contact: 'Door/window', k_motion: 'Motion', k_alert: 'Alarm sensor', k_sensor: 'Reading', k_binary: 'On/off sensor',
    importHA: 'Import from Home Assistant', importT: 'Rooms from Home Assistant', importL: 'Your Home Assistant areas become rooms, with all lights, switches, blinds, thermostats, locks and sensors in them. Rename and hide anything afterwards.',
    importAdd: 'Add selected', importReplace: 'Replace all rooms', importNone: 'No areas found. Create areas in Home Assistant or add devices by hand.',
    status: 'Status', connected: 'Connected', disconnected: 'Not connected', haVersion: 'Home Assistant $1', entities: 'Entities on the panel', tablets: 'Tablets connected',
    tabletLink: 'Tablet link', tabletHint: 'Open this link once on every wall tablet (e.g. in Fully Kiosk). The tablet remembers the access afterwards.',
    copy: 'Copy', copied: 'Copied', newKey: 'Create new key', newKeyQ: 'Create a new key?', newKeyT: 'All tablets lose access and need the new link.',
    openPanel: 'Open panel', preview: 'Preview', testRing: 'Test doorbell',
    sceneAdd: 'Add scene', sceneHA: 'Scene or script from Home Assistant', sceneOwn: 'Own action', action: 'Action', target: 'Target (JSON)', data: 'Data (JSON)',
    color: 'Color', badJson: 'Not valid JSON', sceneHint: 'An own action runs exactly as written here, e.g. light.turn_off with target {"entity_id": ["light.a", "light.b"]}.',
    go2rtcLoad: 'Load streams', go2rtcStreams: 'Streams on this go2rtc', go2rtcManual: 'Or enter a stream name', go2rtcEmpty: 'go2rtc reports no streams.',
    go2rtcMissing: 'Please enter an address (http://…) and a stream name.', go2rtcHave: 'This camera is already there.', add: 'Add',
    e_go2rtc_url: 'The address has to start with http:// or https://.', e_go2rtc_unreachable: 'go2rtc cannot be reached at this address (usually port 1984).',
    camAdd: 'Add camera', camHA: 'Camera from Home Assistant', camGo: 'go2rtc stream', go2rtcUrl: 'go2rtc address', stream: 'Stream name',
    camHidden: 'Doorbell only', camHint: 'go2rtc is lighter than Home Assistant\'s camera proxy. Address e.g. http://192.168.1.10:1984.',
    alarmSys: 'Alarm system', pin: 'PIN on the tablet', pinSet: 'set', pinNone: 'none', countdown: 'Countdown before arming', seconds: '$1 s',
    alarmHint: 'Arming starts a countdown on this server only; Home Assistant gets the command afterwards. While armed, tablets show a full screen PIN pad. Without a PIN there is no arming on the tablet.',
    doorbell: 'Doorbell', trigger: 'Trigger', ringCam: 'Camera when it rings', ringSecs: 'Full screen for', ringHint: 'The trigger can be an event (e.g. event.doorbell), a binary sensor or a toggle.',
    none: 'None', choose: 'Choose', title: 'Title', language: 'Language', weather: 'Weather', outside: 'Outdoor temperature',
    homePage: 'Home page', hmContent: 'Content', hm_favorites: 'Favourites only', hm_all: 'All devices', hmGroup: 'Separate by room', hmCams: 'Show cameras',
    hmHint: 'Favourites only: the Home page shows only devices with a star. Room pages and Climate, Lights and Security still show everything.',
    favorites: 'Favourites', favAdd: 'Choose favourites', favNone: 'No favourites yet.', favHint: 'Change the order with the arrows. Separated by room, the order applies within each room; rooms keep their own order.',
    favToggle: 'Favourite (on the Home page)', sceneHome: 'Show on the Home page', scenesHint: 'Scenes without a tick are not on the Home page.', noScenes: 'No scenes yet.',
    sidebar: 'Sidebar', sb_auto: 'Automatic', sb_show: 'Shown', sb_hide: 'Hidden',
    sbHint: 'Automatic: shown in landscape, hidden in portrait. The button next to the title shows or hides it on the tablet at any time.',
    background: 'Background', bg_rooms: 'Colours per room', bg_sun: 'Sun', bg_gradient: 'Gradient', bg_image: 'Own picture',
    color1: 'Colour at the start', color2: 'Colour at the end', direction: 'Direction', dir180: 'Top to bottom', dir135: 'Diagonal', dir90: 'Left to right', dir45: 'Diagonal (rising)',
    dim: 'Darken', chooseImg: 'Choose picture …', replaceImg: 'Choose another picture …', removeImg: 'Remove picture', uploading: 'Uploading picture …',
    imgHint: 'The picture is scaled down to at most 2560 pixels and saved as JPEG before upload.', e_image: 'The picture could not be read.',
    bgHint: 'Darkening keeps text readable on bright backgrounds.',
    url: 'Address', token: 'Token', tokenSaved: 'saved', verify: 'Verify certificate', testSave: 'Test and save', testing: 'Testing …',
    haHint: 'Create a token in Home Assistant: Profile → Security → Long-lived access tokens. The token stays on this server.',
    e_auth_invalid: 'Token refused', e_unreachable: 'Home Assistant cannot be reached', e_bad_url: 'The address must start with http:// or https://',
    e_not_configured: 'Not set up yet', e_pin_format: 'The PIN must have 4–8 digits', e_wrong_password: 'Wrong password', e_pw_short: 'At least 8 characters',
    e_locked: 'Too many attempts, wait a moment', password: 'Password', pwOld: 'Current password', pwNew: 'New password', pwChange: 'Change password', logout: 'Sign out',
    welcome: 'Welcome to PineappleHome', welcomeL: 'A wall panel for Home Assistant. First set a password for this admin area.',
    pw2: 'Repeat password', pwMismatch: 'The passwords differ', next: 'Continue', skip: 'Skip',
    connectT: 'Connect to Home Assistant', connectL: 'The address of your Home Assistant and a long-lived access token.',
    login: 'Sign in', loginT: 'PineappleHome', loginL: 'Admin area', ready: 'Done!', readyL: 'Open the tablet link on your wall tablets.',
    pickEntity: 'Choose entity', unnamed: 'Unnamed', on: 'On', off: 'Off', open: 'Open', closed: 'Closed', locked: 'Locked', unlocked: 'Unlocked',
    unavailable: 'No Response', disarmed: 'Off', armed_away: 'Away', armed_home: 'Home', armed_night: 'Night', triggered: 'Triggered',
    show: 'Show', sideHint: 'Tip: tap a tile to edit it.', ringSent: 'Doorbell triggered', autoName: 'automatic: $1', moveTo: 'Move to'
  }
};
let L = STR.de;
const t = (k, ...a) => { let s = L[k] != null ? L[k] : k; a.forEach((v, i) => { s = s.replace('$' + (i + 1), v); }); return s; };
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS['help-circle'] || ''}"/></svg>`;
const KINDS = ['light', 'switch', 'outlet', 'fan', 'cover', 'garage', 'pulse', 'climate', 'lock', 'alarm', 'contact', 'motion', 'alert', 'sensor', 'binary'];
const COLORS = ['#FF9F0A', '#FFB800', '#30D158', '#64D2FF', '#0A84FF', '#5E5CE6', '#BF5AF2', '#FF375F', '#FF453A', '#8E8E93'];

/* ------------------------------------------------------------------ server */
async function api(method, path, body) {
  const r = await fetch('/admin/api/' + path, { method, headers: { 'Content-Type': 'application/json', 'X-PineappleHome': '1' },
    body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({ ok: false, error: 'http_' + r.status }));
  if (r.status === 401) { showLogin(); throw new Error('login'); }
  return j;
}
function take(j) {
  if (j && j.config) { A.cfg = j.config; A.status = j.status; A.layout = j.layout; Object.assign(ICONS, j.icons || {}, j.layout.icons || {}); }
}
let saveT = null, saveParts = {};
function save(part) {
  saveParts[part] = true;
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    const body = {};
    for (const p of Object.keys(saveParts)) body[p] = A.cfg[p];
    saveParts = {};
    const j = await api('PUT', 'config', body).catch(() => null);
    if (j && j.config) {
      const mine = A.cfg;
      take(j);
      for (const k of ['rooms', 'scenes', 'cameras', 'panel', 'alarm', 'doorbell', 'home']) if (mine[k]) A.cfg[k] = mine[k];
      if (j.config.panel && mine.panel) mine.panel.key = j.config.panel.key;
      banner(t('saved')); side();
    } else banner(j && j.error ? t('e_' + j.error) : t('saveFail'), true);
  }, 450);
}
async function needIcons(names) {
  const miss = [...new Set(names.filter(n => n && !ICONS[n]))];
  if (!miss.length) return;
  Object.assign(ICONS, await api('GET', 'icons?names=' + encodeURIComponent(miss.join(','))));
}
async function loadEntities(force) {
  if (A.ents && !force) return;
  const j = await api('GET', 'entities');
  A.ents = j.entities || []; A.areas = j.areas || [];
  A.byId = Object.fromEntries(A.ents.map(e => [e.id, e]));
}

/* ------------------------------------------------------------------ common UI */
let bannerT;
function banner(text, bad) {
  const b = $('#banner');
  b.innerHTML = `<span class="bdot${bad ? ' bad' : ''}">${ic(bad ? 'alert-circle' : 'check-circle')}</span><span>${esc(text)}</span>`;
  b.hidden = false; requestAnimationFrame(() => b.classList.add('show'));
  clearTimeout(bannerT); bannerT = setTimeout(() => { b.classList.remove('show'); setTimeout(() => { b.hidden = true; }, 300); }, 2200);
}
function alertBox(title, text, okText, fn, danger) {
  const a = $('#alert');
  a.innerHTML = `<div class="al"><div class="alb"><b>${esc(title)}</b><p>${esc(text)}</p></div>
    <div class="alr"><button class="cn">${t('cancel')}</button><button class="ok"${danger ? ' style="color:#FF453A"' : ''}>${esc(okText)}</button></div></div>`;
  a.hidden = false; requestAnimationFrame(() => a.classList.add('show'));
  const close = () => { a.classList.remove('show'); setTimeout(() => { a.hidden = true; }, 200); };
  $('.cn', a).onclick = close;
  $('.ok', a).onclick = () => { close(); fn(); };
}
let sheetStack = [];
function sheet(title, build, opts = {}) {
  const sh = $('#sheet');
  sh.innerHTML = `<div class="sp form"><div class="sph"><div class="sht2"><div class="sn">${esc(title)}</div></div>
    <button class="ib blue done">${opts.done || t('done')}</button></div><div class="sc"></div></div>`;
  const sc = $('.sc', sh);
  const close = () => { sh.classList.remove('show'); setTimeout(() => { if (!sh.classList.contains('show')) { sh.hidden = true; sh.innerHTML = ''; } }, 260); if (opts.onClose) opts.onClose(); };
  $('.done', sh).onclick = close;
  sh.onclick = e => { if (e.target === sh) close(); };
  build(sc, close);
  sh.hidden = false; requestAnimationFrame(() => sh.classList.add('show'));
  return close;
}
const group = (header, rows, footer) => {
  const f = document.createDocumentFragment();
  if (header) f.append(H('div', 'gh', esc(header)));
  const g = H('div', 'group');
  rows.filter(Boolean).forEach(r => g.append(r));
  f.append(g);
  if (footer) f.append(H('div', 'gf', footer));
  return f;
};
function rowInput(label, value, onChange, opts = {}) {
  const r = H('div', 'row' + (opts.stack ? ' stack' : ''));
  r.append(H('div', 'rl', esc(label)));
  const i = H(opts.area ? 'textarea' : 'input', 'in');
  if (!opts.area) i.type = opts.type || 'text';
  i.value = value == null ? '' : value; i.placeholder = opts.ph || '';
  if (opts.inputmode) i.inputMode = opts.inputmode;
  i.autocomplete = 'off'; i.spellcheck = false;
  i.onchange = () => onChange(i.value.trim());
  if (opts.live) i.oninput = () => onChange(i.value.trim(), true);
  r.append(i);
  return r;
}
function rowSelect(label, value, options, onChange) {
  const r = H('div', 'row');
  r.append(H('div', 'rl', esc(label)));
  const s = H('select', 'in');
  for (const [v, l] of options) { const o = H('option', '', esc(l)); o.value = v; if (String(v) === String(value)) o.selected = true; s.append(o); }
  s.onchange = () => onChange(s.value);
  r.append(s);
  return r;
}
function rowToggle(label, on, onChange) {
  const r = H('div', 'row');
  const tg = H('button', 'tgl' + (on ? ' on' : ''));
  r.append(H('div', 'rl', esc(label)), tg);
  tg.onclick = () => { tg.classList.toggle('on'); onChange(tg.classList.contains('on')); };
  return r;
}
function rowNav(label, value, onClick, iconName, color) {
  const r = H('button', 'row');
  if (iconName) { const ri = H('span', 'ri', ic(iconName)); if (color) ri.style.setProperty('--c', color); r.append(ri); }
  r.append(H('div', 'rl', esc(label)), H('span', 'rv' + (value ? ' set' : ''), esc(value || t('none'))), H('span', '', `<svg class="chev" viewBox="0 0 24 24"><path d="${ICONS['chevron-right'] || ''}"/></svg>`));
  r.onclick = onClick;
  return r;
}
const rowAct = (label, fn, cls = 'act') => { const r = H('button', 'row ' + cls, esc(label)); r.onclick = fn; return r; };
const entName = id => (A.byId && A.byId[id] && A.byId[id].name) || id || '';

/* ------------------------------------------------------------------ entity picker */
const FILTERS = [
  ['all', null], ['lights', ['light']], ['switches', ['switch', 'input_boolean', 'fan', 'humidifier']], ['covers', ['cover', 'valve']],
  ['climate', ['climate']], ['locks', ['lock']], ['sensors', ['binary_sensor', 'sensor']], ['alarm', ['alarm_control_panel']]
];
const ITEM_DOMAINS = ['light', 'switch', 'fan', 'cover', 'climate', 'lock', 'alarm_control_panel', 'binary_sensor', 'sensor', 'input_boolean', 'humidifier', 'valve'];
const DOM_ICON = { light: 'lightbulb', switch: 'toggle-switch', fan: 'fan', cover: 'window-shutter', climate: 'thermostat', lock: 'lock',
  alarm_control_panel: 'shield-home', binary_sensor: 'checkbox-blank-circle-outline', sensor: 'thermometer', input_boolean: 'toggle-switch',
  humidifier: 'air-humidifier', valve: 'pipe-valve', scene: 'palette', script: 'script-text', camera: 'cctv', weather: 'weather-partly-cloudy', event: 'bell' };
const HV = { de: { heat: 'Heizen', cool: 'Kühlen', auto: 'Auto', heat_cool: 'Auto', dry: 'Entfeuchten', fan_only: 'Lüften', opening: 'Öffnet', closing: 'Schließt', unknown: '–', idle: 'Bereit', home: 'Zuhause', not_home: 'Abwesend' },
  en: { heat: 'Heat', cool: 'Cool', auto: 'Auto', heat_cool: 'Auto', dry: 'Dry', fan_only: 'Fan', opening: 'Opening', closing: 'Closing', unknown: '–', idle: 'Idle', home: 'Home', not_home: 'Away' } };
const stText = e => {
  const k = e.s, n = parseFloat(k);
  if (L[k] && !['all', 'none'].includes(k)) return t(k);
  if ((HV[A.lang] || HV.de)[k]) return (HV[A.lang] || HV.de)[k];
  if (!isNaN(n) && /^-?[0-9.]+$/.test(k)) return n.toLocaleString(A.lang === 'de' ? 'de-DE' : 'en-US', { maximumFractionDigits: 1 }) + (e.u ? ' ' + e.u : '');
  if (/^\d{4}-\d\d-\d\dT/.test(k)) return new Date(k).toLocaleString(A.lang === 'de' ? 'de-DE' : 'en-US', { dateStyle: 'short', timeStyle: 'short' });
  return k + (e.u ? ' ' + e.u : '');
};

async function pickEntity({ title, domains, multi, used, onPick, filters, dc, prefer }) {
  await loadEntities();
  let q = '', f = 'all', area = '';
  sheet(title || t('pickEntity'), (sc, close) => {
    sc.innerHTML = `<div class="search">${ic('magnify')}<input placeholder="${t('search')}" autocomplete="off"></div>
      ${filters ? `<div class="fchips">${FILTERS.map(([k]) => `<button data-f="${k}" class="${k === 'all' ? 'sel' : ''}">${t(k)}</button>`).join('')}</div>` : ''}
      <div class="fchips"><select class="in areasel" style="text-align:left;flex:none;color:var(--lbl)"><option value="">${t('allAreas')}</option>
      ${A.areas.map(a => `<option value="${esc(a.name)}">${esc(a.name)}</option>`).join('')}<option value="-">${t('noArea')}</option></select></div><div class="list"></div>`;
    const inp = $('input', sc), list = $('.list', sc);
    const draw = () => {
      const fd = (FILTERS.find(x => x[0] === f) || [])[1];
      const ql = q.toLowerCase();
      const all = A.ents.filter(e => {
        const d = e.id.split('.')[0];
        if (domains && !domains.includes(d)) return false;
        if (fd && !fd.includes(d)) return false;
        if (dc && e.dc !== dc) return false;
        if (area === '-' ? e.area : area && e.area !== area) return false;
        return !ql || e.name.toLowerCase().includes(ql) || e.id.includes(ql) || (e.area || '').toLowerCase().includes(ql);
      });
      const rank = e => (prefer && e.area === prefer ? 0 : 2) + (e.s === 'unavailable' || e.s === 'unknown' ? 1 : 0) + (/^0x[0-9a-f]/.test(e.name) ? 2 : 0);
      all.sort((x, y) => rank(x) - rank(y));
      list.innerHTML = '';
      for (const e of all.slice(0, 150)) {
        const d = e.id.split('.')[0], u = used && used(e.id);
        const r = H('button', 'erow' + (u ? ' used' : ''), `<span class="ti">${ic(e.icon && ICONS[e.icon] ? e.icon : DOM_ICON[d] || 'help-circle')}</span>
          <span class="el"><b>${esc(e.name)}</b><small>${esc(e.id)}${e.area ? ' · ' + esc(e.area) : ''}</small></span><span class="ea">${u ? esc(u === true ? t('added') : u) : esc(stText(e))}</span>`);
        r.onclick = () => { onPick(e.id); if (multi) { r.classList.add('used'); $('.ea', r).textContent = t('added'); } else close(); };
        list.append(r);
      }
      if (all.length > 150) list.append(H('div', 'more', t('showing', 150, all.length)));
    };
    inp.oninput = () => { q = inp.value.trim(); draw(); };
    $$('.fchips button', sc).forEach(b => b.onclick = () => { f = b.dataset.f; $$('.fchips button', sc).forEach(x => x.classList.toggle('sel', x === b)); draw(); });
    $('.areasel', sc).onchange = e => { area = e.target.value; draw(); };
    draw();
    setTimeout(() => inp.focus(), 300);
  });
}
async function pickIcon(cur, onPick) {
  const COMMON = ['lightbulb', 'ceiling-light', 'floor-lamp', 'lamp', 'desk-lamp', 'led-strip-variant', 'string-lights', 'wall-sconce', 'outdoor-lamp', 'coach-lamp',
    'power-socket-de', 'toggle-switch', 'television', 'speaker', 'fan', 'air-conditioner', 'radiator', 'thermostat', 'thermometer', 'water-percent',
    'window-shutter', 'blinds', 'curtains', 'window-closed-variant', 'door', 'garage', 'gate', 'lock', 'shield-home', 'cctv', 'doorbell-video', 'bell',
    'coffee-maker', 'washing-machine', 'dishwasher', 'robot-vacuum', 'car', 'car-defrost-front', 'pool', 'sprinkler', 'flower', 'tree',
    'sofa', 'bed', 'desk', 'countertop', 'shower', 'toilet', 'stairs', 'teddy-bear', 'toy-brick', 'silverware-fork-knife', 'home', 'palette', 'power', 'weather-night'];
  await needIcons(COMMON);
  sheet(t('changeIcon'), (sc, close) => {
    sc.innerHTML = `<div class="search">${ic('magnify')}<input placeholder="${t('search')}" autocomplete="off"></div><div class="gf">${t('iconHint')}</div><div class="igrid"></div>`;
    const grid = $('.igrid', sc), inp = $('input', sc);
    const draw = names => {
      grid.innerHTML = '';
      for (const n of names) {
        const b = H('button', n === cur ? 'sel' : '', ic(n)); b.title = n;
        b.onclick = () => { onPick(n); close(); };
        grid.append(b);
      }
    };
    let qt;
    inp.oninput = () => {
      clearTimeout(qt);
      qt = setTimeout(async () => {
        const q = inp.value.trim().toLowerCase();
        if (!q) return draw(COMMON);
        const res = await api('GET', 'icons?q=' + encodeURIComponent(q));
        Object.assign(ICONS, res); draw(Object.keys(res));
      }, 250);
    };
    draw(COMMON);
  });
}

/* ------------------------------------------------------------------ sidebar and pages */
function side() {
  const s = $('#side');
  s.innerHTML = `<div class="sht">PineappleHome</div>`;
  const row = (id, name, icon, extra) => {
    const b = H('button', 'nv' + (A.page === id ? ' sel' : ''), `<span class="ni">${ic(icon)}</span><span>${esc(name)}</span>${extra ? `<span class="badge2">${extra}</span>` : ''}`);
    b.onclick = () => go(id); return b;
  };
  s.append(row('overview', t('overview'), 'home-variant'));
  s.append(H('div', 'shd', t('rooms')));
  for (const r of A.cfg.rooms) s.append(row('room:' + r.id, r.name, r.icon || 'home-outline', r.items.length || ''));
  const add = H('button', 'nv add', `<span class="ni">${ic('plus')}</span><span>${t('addRoom')}</span>`);
  add.onclick = addRoom; s.append(add);
  s.append(H('div', 'shd', t('home')));
  s.append(row('homepage', t('homePage'), 'star', (A.cfg.home && A.cfg.home.mode === 'favorites') ? (A.cfg.home.favs || []).length || '' : ''));
  s.append(row('scenes', t('scenes'), 'palette', A.cfg.scenes.length || ''));
  s.append(row('cameras', t('cameras'), 'cctv', A.cfg.cameras.length || ''));
  s.append(row('security', t('security'), 'shield-home'));
  s.append(row('display', t('display'), 'tablet'));
  s.append(row('connection', t('connection'), 'home-assistant', `<span style="color:${A.status.online ? '#30D158' : '#FF453A'}">●</span>`));
  s.append(row('account', t('account'), 'account-circle'));
}
function go(page) {
  A.page = page; side();
  const c = $('#content'); c.innerHTML = ''; $('#sub').innerHTML = ''; $('#hact').innerHTML = '';
  const [p, id] = page.split(':');
  ({ overview, room: () => roomPage(id), homepage: homePage, scenes: scenesPage, cameras: camerasPage, security: securityPage, display: displayPage,
    connection: connectionPage, account: accountPage }[p] || overview)(c);
  $('#main').scrollTop = 0;
}
const setTitle = s => { $('#title').textContent = s; };

/* overview */
function overview(c) {
  setTitle(t('overview'));
  const st = A.status, link = location.origin + '/?key=' + A.cfg.panel.key;
  const open = H('a', 'ib blue', `${ic('tablet')}<span>${t('openPanel')}</span>`); open.href = '/'; open.target = '_blank';
  $('#hact').append(open);
  c.append(H('div', 'cards', `<div class="card"><b><span class="dot${st.online ? '' : ' off'}"></span>${st.online ? t('connected') : t('disconnected')}</b>
      <span>${st.online ? t('haVersion', esc(st.version)) : esc(t('e_' + (st.error || 'unreachable')))}</span></div>
    <div class="card"><b>${st.panel_entities}</b><span>${t('entities')}</span></div><div class="card"><b>${st.tablets}</b><span>${t('tablets')}</span></div>`));
  const lr = H('div', 'row stack', `<div class="link">${esc(link)}</div>`);
  const copy = rowAct(t('copy'), async () => { try { await navigator.clipboard.writeText(link); banner(t('copied')); } catch (e) { banner(link); } });
  const nk = rowAct(t('newKey'), () => alertBox(t('newKeyQ'), t('newKeyT'), t('newKey'), async () => { take(await api('POST', 'newkey', {})); go('overview'); }, true), 'danger');
  c.append(group(t('tabletLink'), [lr, copy, nk], t('tabletHint')));
  const imp = rowAct(t('importHA'), importAreas);
  c.append(group(t('rooms'), [imp], A.cfg.rooms.length ? null : t('importL')));
  c.append(H('div', 'gh', t('preview')));
  const pv = H('div', 'preview', '<iframe src="/" loading="lazy"></iframe>');
  c.append(pv);
}
async function importAreas() {
  await loadEntities(true);
  const chosen = new Set(A.areas.map(a => a.id));
  sheet(t('importT'), (sc, close) => {
    sc.append(H('p', 'hint', t('importL')));
    if (!A.areas.length) { sc.append(H('p', 'hint', t('importNone'))); return; }
    const rows = A.areas.map(a => {
      const cnt = A.ents.filter(e => e.area === a.name && ITEM_DOMAINS.includes(e.id.split('.')[0])).length;
      return rowToggle(`${a.name} (${cnt})`, true, on => { on ? chosen.add(a.id) : chosen.delete(a.id); });
    });
    sc.append(group(null, rows));
    const doIt = async replace => { take(await api('POST', 'import', { areas: [...chosen], replace })); close(); banner(t('saved')); go(A.cfg.rooms[0] ? 'room:' + A.cfg.rooms[0].id : 'overview'); };
    sc.append(group(null, [rowAct(t('importAdd'), () => doIt(false)),
      rowAct(t('importReplace'), () => alertBox(t('importReplace'), t('delRoomT'), t('importReplace'), () => doIt(true), true), 'danger')]));
  });
}

/* rooms */
function addRoom() {
  const r = { id: uid('r'), name: t('newRoom'), icon: 'home-outline', items: [] };
  A.cfg.rooms.push(r); save('rooms'); go('room:' + r.id);
  setTimeout(() => { const i = $('input.titlein'); if (i) { i.focus(); i.select(); } }, 50);
}
function tileStatus(it) {
  const e = A.byId && A.byId[it.entity];
  if (!e) return { text: '…', on: false };
  const on = ['on', 'open', 'locked', 'heat', 'cool', 'auto', 'armed_away', 'armed_home', 'armed_night', 'opening'].includes(e.s);
  return { text: stText(e), on: on && !['binary_sensor'].includes(it.entity.split('.')[0]) || (e.s === 'on'), na: e.s === 'unavailable' };
}
const COLK = { light: '#FFB800', outlet: '#30D158', switch: '#30D158', fan: '#64D2FF', cover: '#0A84FF', climate: '#FF9F0A', lock: '#40C8E0',
  alarm: '#FF453A', contact: '#FF9F0A', garage: '#FF9F0A', pulse: '#FF9F0A', sensor: '#64D2FF', motion: '#5E5CE6', alert: '#FF453A', binary: '#30D158' };
async function roomPage(id) {
  const room = A.cfg.rooms.find(r => r.id === id);
  if (!room) return go('overview');
  const pub = (A.layout.rooms || []).find(r => r.id === id) || { items: [] };
  const head = H('div', 'roomhead');
  const ib = H('button', 'roomicon', ic(room.icon || 'home-outline'));
  ib.onclick = () => pickIcon(room.icon, n => { room.icon = n; save('rooms'); go('room:' + id); });
  const ti = H('input', 'titlein'); ti.value = room.name;
  ti.onchange = () => { room.name = ti.value.trim() || room.name; save('rooms'); };
  head.append(ib, ti);
  $('#title').innerHTML = ''; $('#title').append(head);
  const idx = A.cfg.rooms.indexOf(room);
  const mv = d => { const a = A.cfg.rooms; const j = idx + d; if (j < 0 || j >= a.length) return; [a[idx], a[j]] = [a[j], a[idx]]; save('rooms'); go('room:' + id); };
  const up = H('button', 'ib', ic('arrow-up')); up.title = t('up'); up.onclick = () => mv(-1);
  const dn = H('button', 'ib', ic('arrow-down')); dn.title = t('down'); dn.onclick = () => mv(1);
  const del = H('button', 'ib red', ic('delete'));
  del.onclick = () => alertBox(t('delRoomQ', room.name), t('delRoomT'), t('del'), () => { A.cfg.rooms.splice(idx, 1); save('rooms'); go('overview'); }, true);
  $('#hact').append(up, dn, del);
  await loadEntities();
  await needIcons(pub.items.map(i => i.icon));
  const [sec, grid] = section(t('devices'));
  room.items.forEach((it, i) => {
    const p = pub.items.find(x => x.entity === it.entity) || { name: it.name || entName(it.entity), icon: it.icon || 'help-circle', kind: it.kind || 'binary' };
    const s = tileStatus(it);
    const el = H('div', 'tile' + (s.on ? ' on' : '') + (s.na ? ' na' : ''));
    el.style.setProperty('--c', COLK[p.kind] || '#30D158');
    el.innerHTML = `<span class="ti">${ic(p.icon)}</span><div class="tt"><div class="tn">${esc(p.name)}</div><div class="ts">${esc(s.text)}</div></div><span class="kindtag">${esc(t('k_' + p.kind))}</span>`;
    el.onclick = () => editItem(room, i);
    grid.append(el);
  });
  const add = H('div', 'tile addt', `${ic('plus')}<span>${t('addDevice')}</span>`);
  add.onclick = () => addDevices(room);
  grid.append(add);
  $('#content').append(sec, H('div', 'gf', t('sideHint')));
}
function section(title) {
  const sec = H('section', 'sec'), g = H('div', 'grid');
  sec.append(H('div', 'sh', `<span>${esc(title)}</span>`), g);
  return [sec, g];
}
function whereUsed(eid) {
  const r = A.cfg.rooms.find(r => r.items.some(i => i.entity === eid));
  return r ? t('inRoom', r.name) : null;
}
function addDevices(room) {
  pickEntity({ title: t('addDevice'), domains: ITEM_DOMAINS, multi: true, filters: true, used: whereUsed, prefer: room.name,
    onPick: eid => { if (!room.items.some(i => i.entity === eid)) { room.items.push({ entity: eid }); save('rooms'); } },
    onClose: null });
  const sh = $('#sheet');
  const obs = new MutationObserver(() => { if (sh.hidden) { obs.disconnect(); setTimeout(() => go('room:' + room.id), 500); } });
  obs.observe(sh, { attributes: true, attributeFilter: ['hidden'] });
}
function editItem(room, i) {
  const it = room.items[i];
  const pub = ((A.layout.rooms || []).find(r => r.id === room.id) || { items: [] }).items.find(x => x.entity === it.entity) || {};
  const autoName = pub.name && !it.name ? pub.name : entName(it.entity);
  sheet(it.name || pub.name || entName(it.entity), sc => {
    const conf = it.confirm === undefined ? 'auto' : it.confirm === false ? 'no' : it.confirm === true ? 'std' : 'own';
    const confText = typeof it.confirm === 'string' ? it.confirm : '';
    sc.append(group(null, [
      rowInput(t('name'), it.name || '', v => { if (v) it.name = v; else delete it.name; save('rooms'); }, { ph: autoName }),
      rowNav(t('icon'), it.icon || (pub.icon ? t('autoName', pub.icon) : ''), () => pickIcon(it.icon || pub.icon, n => { it.icon = n; save('rooms'); setTimeout(() => editItem(room, i), 300); }), it.icon || pub.icon || 'help-circle', COLK[pub.kind]),
      rowSelect(t('type'), it.kind || '', [['', t('auto') + (pub.kind && !it.kind ? ' (' + t('k_' + pub.kind) + ')' : '')], ...KINDS.map(k => [k, t('k_' + k)])],
        v => { if (v) it.kind = v; else delete it.kind; save('rooms'); }),
    ], `${t('entity')}: <code>${esc(it.entity)}</code>`));
    sc.append(group(null, [rowToggle(t('favToggle'), homeCfg().favs.includes(it.entity), on => setFav(it.entity, on))]));
    const ownRow = rowInput(t('confirmText'), confText, v => { it.confirm = v || true; save('rooms'); }, { stack: true });
    ownRow.style.display = conf === 'own' ? '' : 'none';
    sc.append(group(t('confirm'), [
      rowSelect(t('confirm'), conf, [['auto', t('confirmAuto')], ['no', t('confirmNo')], ['std', t('confirmStd')], ['own', t('confirmOwn')]], v => {
        if (v === 'auto') delete it.confirm; else if (v === 'no') it.confirm = false; else if (v === 'std') it.confirm = true; else it.confirm = confText || true;
        ownRow.style.display = v === 'own' ? '' : 'none'; save('rooms');
      }), ownRow]));
    sc.append(group(t('room'), [
      rowSelect(t('moveTo'), room.id, A.cfg.rooms.map(r => [r.id, r.name]), v => {
        const to = A.cfg.rooms.find(r => r.id === v); if (!to || to === room) return;
        room.items.splice(room.items.indexOf(it), 1); to.items.push(it); save('rooms'); $('#sheet .done').click(); go('room:' + room.id);
      }),
      rowAct(t('earlier'), () => { const j = room.items.indexOf(it); if (j > 0) { room.items.splice(j, 1); room.items.splice(j - 1, 0, it); save('rooms'); go('room:' + room.id); } }),
      rowAct(t('later'), () => { const j = room.items.indexOf(it); if (j < room.items.length - 1) { room.items.splice(j, 1); room.items.splice(j + 1, 0, it); save('rooms'); go('room:' + room.id); } }),
      rowAct(t('remove'), () => { room.items.splice(room.items.indexOf(it), 1); save('rooms'); $('#sheet .done').click(); go('room:' + room.id); }, 'danger'),
    ]));
  }, { onClose: () => setTimeout(() => { if (A.page === 'room:' + room.id) go(A.page); }, 600) });
}

/* Zuhause-Seite: was sie zeigt, Favoriten und ihre Reihenfolge, welche Szenen */
const homeCfg = () => (A.cfg.home = { mode: 'all', group: 'rooms', cams: true, favs: [], ...(A.cfg.home || {}) });
function setFav(eid, on) {
  const h = homeCfg(), i = h.favs.indexOf(eid);
  if (on && i < 0) h.favs.push(eid); else if (!on && i >= 0) h.favs.splice(i, 1);
  save('home');
}
const pubItem = eid => { for (const r of A.layout.rooms || []) for (const it of r.items) if (it.entity === eid) return [it, r]; return [null, null]; };
async function homePage(c) {
  setTitle(t('homePage'));
  const h = homeCfg(), again = () => setTimeout(() => go('homepage'), 500);
  h.favs = h.favs.filter(e => pubItem(e)[0]);
  await needIcons(h.favs.map(e => pubItem(e)[0].icon));
  c.append(group(null, [
    rowSelect(t('hmContent'), h.mode, ['favorites', 'all'].map(v => [v, t('hm_' + v)]), v => { h.mode = v; save('home'); again(); }),
    rowToggle(t('hmGroup'), h.group !== 'none', on => { h.group = on ? 'rooms' : 'none'; save('home'); }),
    rowToggle(t('hmCams'), h.cams !== false, on => { h.cams = on; save('home'); }),
  ], esc(t('hmHint'))));
  const rows = h.favs.map((e, i) => {
    const [it, r] = pubItem(e), row = H('div', 'row');
    const ri = H('span', 'ri', ic(it.icon || 'help-circle')); ri.style.setProperty('--c', COLK[it.kind] || '#636366');
    row.append(ri, H('div', 'rl', `${esc(it.name)}<small>${esc(r.name)}</small>`));
    const mv = d => { const j = i + d; if (j < 0 || j >= h.favs.length) return; [h.favs[i], h.favs[j]] = [h.favs[j], h.favs[i]]; save('home'); go('homepage'); };
    const up = H('button', 'ib rnd', ic('arrow-up')), dn = H('button', 'ib rnd', ic('arrow-down')), rm = H('button', 'ib rnd red', ic('star-off'));
    up.disabled = i === 0; dn.disabled = i === h.favs.length - 1;
    up.onclick = () => mv(-1); dn.onclick = () => mv(1); rm.onclick = () => { setFav(e, false); go('homepage'); };
    row.append(up, dn, rm); return row;
  });
  if (!rows.length) rows.push(H('div', 'row', `<div class="rl" style="color:var(--lbl2)">${t('favNone')}</div>`));
  rows.push(rowAct(t('favAdd'), chooseFavs));
  c.append(group(t('favorites'), rows, esc(t('favHint'))));
  c.append(group(t('scenes'), A.cfg.scenes.length ? A.cfg.scenes.map(s => {
    const p = (A.layout.scenes || []).find(x => x.id === s.id) || s;
    return rowToggle(p.name || s.entity || s.action, s.fav !== false, on => { if (on) delete s.fav; else s.fav = false; save('scenes'); });
  }) : [H('div', 'row', `<div class="rl" style="color:var(--lbl2)">${t('noScenes')}</div>`)], esc(t('scenesHint'))));
}
function chooseFavs() {
  sheet(t('favAdd'), sc => {
    for (const r of A.layout.rooms || []) {
      if (!r.items.length) continue;
      sc.append(group(r.name, r.items.map(it => rowToggle(it.name, homeCfg().favs.includes(it.entity), on => setFav(it.entity, on)))));
    }
  }, { onClose: () => setTimeout(() => go('homepage'), 600) });
}

/* scenes */
async function scenesPage(c) {
  setTitle(t('scenes'));
  await loadEntities();
  await needIcons(A.cfg.scenes.map(s => s.icon).concat((A.layout.scenes || []).map(s => s.icon)));
  const [sec, grid] = section(t('scenes'));
  A.cfg.scenes.forEach((s, i) => {
    const p = (A.layout.scenes || []).find(x => x.id === s.id) || s;
    const el = H('div', 'tile scene');
    el.style.setProperty('--c', s.color || '#FF9F0A');
    el.innerHTML = `<span class="ti">${ic(p.icon || 'palette')}</span><div class="tt"><div class="tn">${esc(p.name || entName(s.entity))}</div><div class="ts">${esc(s.entity || s.action)}</div></div>`;
    el.onclick = () => editScene(i);
    grid.append(el);
  });
  const add = H('div', 'tile addt', `${ic('plus')}<span>${t('sceneAdd')}</span>`);
  add.onclick = () => sheet(t('sceneAdd'), (sc, close) => {
    sc.append(group(null, [
      rowNav(t('sceneHA'), '', () => { close(); setTimeout(() => pickEntity({ domains: ['scene', 'script'], used: id => A.cfg.scenes.some(s => s.entity === id),
        onPick: id => { A.cfg.scenes.push({ id: uid('s'), entity: id, color: '#FF9F0A' }); save('scenes'); setTimeout(() => go('scenes'), 600); } }), 300); }, 'palette', '#FF9F0A'),
      rowNav(t('sceneOwn'), '', () => { close(); A.cfg.scenes.push({ id: uid('s'), name: t('sceneOwn'), icon: 'power', color: '#8E8E93', action: 'light.turn_off', target: {}, data: {} });
        save('scenes'); setTimeout(() => editScene(A.cfg.scenes.length - 1), 300); }, 'code-braces', '#5E5CE6')]));
  });
  grid.append(add);
  c.append(sec);
}
function editScene(i) {
  const s = A.cfg.scenes[i];
  sheet(s.name || entName(s.entity), sc => {
    const colors = H('div', 'row', `<div class="rl">${t('color')}</div>`);
    const cw = H('div', 'colors');
    COLORS.forEach(col => { const b = H('button', col === s.color ? 'sel' : ''); b.style.setProperty('--c', col); b.onclick = () => { s.color = col; $$('button', cw).forEach(x => x.classList.toggle('sel', x === b)); save('scenes'); }; cw.append(b); });
    colors.append(cw);
    sc.append(group(null, [
      rowInput(t('name'), s.name || '', v => { s.name = v; save('scenes'); }, { ph: entName(s.entity) }),
      rowNav(t('icon'), s.icon || '', () => pickIcon(s.icon, n => { s.icon = n; save('scenes'); setTimeout(() => editScene(i), 300); }), s.icon || 'palette', s.color),
      colors,
      rowInput(t('confirmText'), s.confirm || '', v => { s.confirm = v; save('scenes'); }, { ph: t('confirmNo') }),
      rowToggle(t('sceneHome'), s.fav !== false, on => { if (on) delete s.fav; else s.fav = false; save('scenes'); }),
    ], s.entity ? `${t('entity')}: <code>${esc(s.entity)}</code>` : null));
    if (!s.entity) {
      const js = (k, v) => { try { s[k] = v ? JSON.parse(v) : {}; save('scenes'); } catch (e) { banner(t('badJson'), true); } };
      sc.append(group(t('action'), [
        rowInput(t('action'), s.action, v => { s.action = v; save('scenes'); }, { ph: 'light.turn_off' }),
        rowInput(t('target'), JSON.stringify(s.target || {}), v => js('target', v), { area: true, stack: true }),
        rowInput(t('data'), JSON.stringify(s.data || {}), v => js('data', v), { area: true, stack: true }),
      ], t('sceneHint')));
    }
    sc.append(group(null, [
      rowAct(t('earlier'), () => { if (i > 0) { const a = A.cfg.scenes; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save('scenes'); $('#sheet .done').click(); } }),
      rowAct(t('del'), () => { A.cfg.scenes.splice(i, 1); save('scenes'); $('#sheet .done').click(); }, 'danger')]));
  }, { onClose: () => setTimeout(() => go('scenes'), 600) });
}

/* cameras */
async function camerasPage(c) {
  setTitle(t('cameras'));
  await loadEntities();
  const rows = A.cfg.cameras.map((cam, i) => {
    const r = H('button', 'row');
    const pi = (A.layout.cams || []).findIndex(x => x.name === (cam.name || entName(cam.entity)));
    r.innerHTML = `<img class="camthumb" alt="" src="${pi >= 0 ? '/cam/' + pi + '/frame.jpg?t=' + Date.now() : ''}"><div class="rl">${esc(cam.name || entName(cam.entity))}<small>${esc(cam.entity || cam.go2rtc + ' · ' + cam.stream)}${cam.hidden ? ' · ' + t('camHidden') : ''}</small></div>`;
    r.onclick = () => editCam(i);
    return r;
  });
  rows.push(rowAct(t('camHA'), () => pickEntity({ domains: ['camera'], used: id => A.cfg.cameras.some(x => x.entity === id),
    onPick: id => { A.cfg.cameras.push({ id: uid('c'), entity: id, name: entName(id) }); save('cameras'); setTimeout(() => go('cameras'), 600); } })));
  rows.push(rowAct(t('camGo'), addGo2rtc));
  c.append(group(t('cameras'), rows, t('camHint')));
}
function addGo2rtc() {
  const last = A.cfg.cameras.find(x => x.go2rtc);
  const d = { url: last ? last.go2rtc : localStorage.getItem('ph_go2rtc') || '', stream: '' };
  const add = (stream, name) => {
    if (!/^https?:\/\/\S+/.test(d.url) || !stream) return banner(t('go2rtcMissing'), true);
    if (A.cfg.cameras.some(x => x.go2rtc === d.url.replace(/\/+$/, '') && x.stream === stream)) return banner(t('go2rtcHave'), true);
    A.cfg.cameras.push({ id: uid('c'), name: name || stream, go2rtc: d.url.replace(/\/+$/, ''), stream });
    localStorage.setItem('ph_go2rtc', d.url);
    save('cameras'); banner(t('saved'));
  };
  sheet(t('camGo'), sc => {
    const list = H('div');
    const load = async () => {
      list.innerHTML = `<div class="more"><span class="spin"></span></div>`;
      const j = await api('GET', 'go2rtc?url=' + encodeURIComponent(d.url)).catch(() => ({}));
      list.innerHTML = '';
      if (!j.ok) { list.append(H('div', 'gf', esc(t('e_' + (j.error || 'go2rtc_unreachable'))))); return; }
      list.append(group(t('go2rtcStreams'), j.streams.length ? j.streams.map(st => {
        const have = A.cfg.cameras.some(x => x.go2rtc === j.url && x.stream === st);
        const r = H('div', 'row', `<img class="camthumb" alt="" src="/admin/api/go2rtc_frame?url=${encodeURIComponent(j.url)}&src=${encodeURIComponent(st)}"><div class="rl">${esc(st)}</div>`);
        const b = H('button', 'ib' + (have ? ' rnd' : ' blue'), have ? ic('check') : `${ic('plus')}<span>${t('add')}</span>`);
        if (!have) b.onclick = () => { add(st); b.className = 'ib rnd'; b.innerHTML = ic('check'); b.onclick = null; };
        r.append(b); return r;
      }) : [H('div', 'row', `<div class="rl" style="color:var(--lbl2)">${t('go2rtcEmpty')}</div>`)]));
    };
    sc.append(group(null, [
      rowInput(t('go2rtcUrl'), d.url, v => { d.url = v; }, { ph: 'http://192.168.1.10:1984', live: true }),
      rowAct(t('go2rtcLoad'), load),
    ], esc(t('camHint'))));
    sc.append(list);
    sc.append(group(t('go2rtcManual'), [
      rowInput(t('stream'), '', v => { d.stream = v; }, { ph: 'front_door', live: true }),
      rowAct(t('add'), () => add(d.stream)),
    ]));
    if (d.url) load();
  }, { onClose: () => setTimeout(() => go('cameras'), 600) });
}
function editCam(i) {
  const cam = A.cfg.cameras[i];
  sheet(cam.name || entName(cam.entity), sc => {
    const rows = [rowInput(t('name'), cam.name || '', v => { cam.name = v; save('cameras'); }, { ph: entName(cam.entity) })];
    if (!cam.entity) {
      rows.push(rowInput(t('go2rtcUrl'), cam.go2rtc, v => { cam.go2rtc = v; save('cameras'); }, { ph: 'http://192.168.1.10:1984' }));
      rows.push(rowInput(t('stream'), cam.stream, v => { cam.stream = v; save('cameras'); }, { ph: 'front_door' }));
    }
    rows.push(rowToggle(t('camHidden'), !!cam.hidden, on => { cam.hidden = on; save('cameras'); }));
    sc.append(group(null, rows, cam.entity ? `${t('entity')}: <code>${esc(cam.entity)}</code>` : t('camHint')));
    sc.append(group(null, [
      rowAct(t('earlier'), () => { if (i > 0) { const a = A.cfg.cameras; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save('cameras'); $('#sheet .done').click(); } }),
      rowAct(t('del'), () => { A.cfg.cameras.splice(i, 1); save('cameras'); $('#sheet .done').click(); }, 'danger')]));
  }, { onClose: () => setTimeout(() => go('cameras'), 600) });
}

/* security */
async function securityPage(c) {
  setTitle(t('security'));
  await loadEntities();
  const al = A.cfg.alarm, door = A.cfg.doorbell;
  c.append(group(t('alarmSys'), [
    rowNav(t('alarmSys'), entName(al.entity), () => pickEntity({ domains: ['alarm_control_panel'], onPick: id => { al.entity = id; save('alarm'); setTimeout(() => go('security'), 500); } }), 'shield-home', '#FF453A'),
    rowInput(t('pin'), '', v => { if (!v) return; al.pin = v; save('alarm'); setTimeout(() => { al.pin = ''; go('security'); }, 700); },
      { type: 'password', inputmode: 'numeric', ph: al.has_pin ? '•••• (' + t('pinSet') + ')' : t('pinNone') }),
    rowInput(t('countdown'), al.delay, v => { al.delay = parseInt(v, 10) || 60; save('alarm'); }, { type: 'number', inputmode: 'numeric' }),
    al.entity ? rowAct(t('del'), () => { al.entity = ''; al.clear_pin = true; save('alarm'); setTimeout(() => { delete al.clear_pin; go('security'); }, 700); }, 'danger') : null,
  ], t('alarmHint')));
  c.append(group(t('doorbell'), [
    rowNav(t('trigger'), entName(door.entity), () => pickEntity({ domains: ['event', 'binary_sensor', 'input_boolean'], onPick: id => { door.entity = id; save('doorbell'); setTimeout(() => go('security'), 500); } }), 'bell-ring', '#FF9F0A'),
    rowSelect(t('ringCam'), door.camera || '', [['', t('none')], ...A.cfg.cameras.map(x => [x.id, x.name || entName(x.entity)])], v => { door.camera = v; save('doorbell'); }),
    rowInput(t('ringSecs'), door.seconds, v => { door.seconds = parseInt(v, 10) || 60; save('doorbell'); }, { type: 'number', inputmode: 'numeric' }),
    door.entity ? rowAct(t('testRing'), async () => { await api('POST', 'test_ring', {}); banner(t('ringSent')); }) : null,
  ], t('ringHint')));
}

/* display */
async function displayPage(c) {
  setTitle(t('display'));
  await loadEntities();
  const p = A.cfg.panel;
  const seg = H('div', 'row', `<div class="rl">${t('language')}</div>`);
  const sg = H('div', 'segc');
  [['de', 'Deutsch'], ['en', 'English']].forEach(([v, l]) => { const b = H('button', p.lang === v ? 'sel' : '', l); b.onclick = () => { p.lang = v; save('panel'); L = STR[v]; A.lang = v; setTimeout(() => go('display'), 300); }; sg.append(b); });
  seg.append(sg);
  c.append(group(null, [
    rowInput(t('title'), p.title, v => { p.title = v; save('panel'); }, { ph: p.lang === 'de' ? 'Zuhause' : 'Home' }),
    seg,
    rowNav(t('weather'), entName(p.weather), () => pickEntity({ domains: ['weather'], onPick: id => { p.weather = id; save('panel'); setTimeout(() => go('display'), 500); } }), 'weather-partly-cloudy', '#64D2FF'),
    rowNav(t('outside'), entName(p.outside), () => pickEntity({ domains: ['sensor'], dc: 'temperature', onPick: id => { p.outside = id; save('panel'); setTimeout(() => go('display'), 500); } }), 'thermometer', '#FF9F0A'),
  ]));
  c.append(group(t('sidebar'), [
    rowSelect(t('sidebar'), p.sidebar || 'auto', ['auto', 'show', 'hide'].map(v => [v, t('sb_' + v)]), v => { p.sidebar = v; save('panel'); }),
  ], esc(t('sbHint'))));
  bgSection(c, p);
}

/* Hintergrund: Auswahl mit Vorschau, darunter die Einstellungen der gewählten Art */
function bgSection(c, p) {
  const bg = p.bg = { type: 'rooms', c1: '#2f6fb8', c2: '#f3b54a', angle: 180, dim: 15, ...(p.bg || {}) };
  const redraw = () => setTimeout(() => go('display'), 500);
  c.append(H('div', 'gh', esc(t('background'))));
  const pick = H('div', 'bgs');
  const look = {
    rooms: 'radial-gradient(60% 70% at 12% 8%, #2b3a8c 0%, transparent 70%), radial-gradient(55% 65% at 95% 20%, #7a2f6b 0%, transparent 70%), radial-gradient(70% 70% at 60% 110%, #c2673a 0%, transparent 70%), #07080d',
    sun: '', gradient: `linear-gradient(${bg.angle}deg, ${bg.c1}, ${bg.c2})`,
    image: bg.img ? `#000 url('/wallpaper?v=${bg.img}') center / cover` : '#1c1c1e'
  };
  for (const ty of ['rooms', 'sun', 'gradient', 'image']) {
    const b = H('button', 'bgc' + (bg.type === ty ? ' sel' : ''), `<div class="bgp${ty === 'sun' ? ' bg-sun' : ''}">${ty === 'image' && !bg.img ? ic('image-plus') : ''}</div><span>${esc(t('bg_' + ty))}</span>`);
    if (look[ty]) $('.bgp', b).style.background = look[ty];
    b.onclick = () => {
      if (ty === 'image' && !bg.img) return chooseImage();
      bg.type = ty; save('panel'); redraw();
    };
    pick.append(b);
  }
  c.append(pick);
  const rows = [];
  if (bg.type === 'gradient') {
    const color = (label, key) => {
      const r = H('div', 'row', `<div class="rl">${esc(label)}</div>`);
      const i = H('input', 'colin'); i.type = 'color'; i.value = bg[key];
      i.onchange = () => { bg[key] = i.value; save('panel'); redraw(); };
      r.append(i); return r;
    };
    rows.push(color(t('color1'), 'c1'), color(t('color2'), 'c2'),
      rowSelect(t('direction'), bg.angle, [180, 135, 90, 45].map(v => [v, t('dir' + v)]), v => { bg.angle = +v; save('panel'); redraw(); }));
    const pr = H('div', 'row'), cs = H('div', 'grads');
    for (const [a, b] of [['#2f6fb8', '#f3b54a'], ['#0f2027', '#2c5364'], ['#41295a', '#2f0743'], ['#ff7e5f', '#feb47b'], ['#134e5e', '#71b280'], ['#232526', '#414345'], ['#1d2b64', '#f8cdda']]) {
      const g = H('button', ''); g.style.background = `linear-gradient(180deg, ${a}, ${b})`;
      g.onclick = () => { bg.c1 = a; bg.c2 = b; save('panel'); redraw(); };
      cs.append(g);
    }
    pr.append(cs); rows.push(pr);
  }
  if (bg.type === 'image' || bg.img) {
    rows.push(rowAct(t(bg.img ? 'replaceImg' : 'chooseImg'), chooseImage));
    if (bg.img) rows.push(rowAct(t('removeImg'), async () => { take(await api('DELETE', 'wallpaper')); banner(t('saved')); go('display'); }, 'danger'));
  }
  if (bg.type !== 'rooms')
    rows.push(rowSelect(t('dim'), bg.dim, [0, 15, 30, 45, 60].map(v => [v, v ? v + ' %' : t('none')]), v => { bg.dim = +v; save('panel'); }));
  if (rows.length) c.append(group(null, rows, esc(bg.type === 'image' ? t('imgHint') + ' ' + t('bgHint') : t('bgHint'))));
}
function chooseImage() {
  const f = H('input'); f.type = 'file'; f.accept = 'image/*';
  f.onchange = async () => {
    const file = f.files[0]; if (!file) return;
    banner(t('uploading'));
    try {
      const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = URL.createObjectURL(file); });
      const k = Math.min(1, 2560 / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = H('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(img.src);
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .86));
      const r = await fetch('/admin/api/wallpaper', { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'X-PineappleHome': '1' }, body: blob });
      const j = await r.json();
      if (!j.config) throw new Error(j.error);
      take(j); banner(t('saved')); go('display');
    } catch (e) { banner(t('e_image'), true); }
  };
  f.click();
}

/* connection */
function connectionPage(c) {
  setTitle(t('connection'));
  const h = A.cfg.ha, form = { url: h.url, token: '', verify_ssl: h.verify_ssl };
  const st = H('div', 'row', `<div class="rl">${t('status')}</div><span class="rv set"><span style="color:${A.status.online ? '#30D158' : '#FF453A'}">●</span> ${A.status.online ? t('haVersion', esc(A.status.version)) : esc(t('e_' + (A.status.error || 'unreachable')))}</span>`);
  const btn = rowAct(t('testSave'), async () => {
    btn.innerHTML = `<span class="spin"></span>&nbsp; ${t('testing')}`;
    const j = await api('POST', 'ha', { ...form, save: true });
    if (j.ok) { banner(t('saved')); A.status = j.status; A.ents = null; take(await api('GET', 'state')); go('connection'); }
    else { btn.textContent = t('testSave'); banner(t('e_' + j.error), true); }
  });
  c.append(group(null, [st,
    rowInput(t('url'), form.url, v => { form.url = v; }, { ph: 'http://homeassistant.local:8123', live: true }),
    rowInput(t('token'), '', v => { form.token = v; }, { type: 'password', ph: h.has_token ? t('tokenSaved') : 'eyJ…', live: true }),
    rowToggle(t('verify'), form.verify_ssl, on => { form.verify_ssl = on; }), btn], t('haHint')));
}

/* account */
function accountPage(c) {
  setTitle(t('account'));
  const f = { old: '', new: '' };
  c.append(group(t('pwChange'), [
    rowInput(t('pwOld'), '', v => { f.old = v; }, { type: 'password', live: true }),
    rowInput(t('pwNew'), '', v => { f.new = v; }, { type: 'password', live: true }),
    rowAct(t('pwChange'), async () => { const j = await api('POST', 'password', f); banner(j.ok ? t('saved') : t('e_' + j.error), !j.ok); })]));
  c.append(group(null, [rowAct(t('logout'), async () => { await api('POST', 'logout', {}); location.reload(); }, 'danger')]));
}

/* ------------------------------------------------------------------ first start, sign in */
function wizard(step) {
  const w = $('#wiz'); w.hidden = false;
  const steps = n => `<div class="steps">${[0, 1, 2].map(i => `<i class="${i === n ? 'on' : ''}"></i>`).join('')}</div>`;
  if (step === 0) {
    w.innerHTML = `<div class="wcard">${steps(0)}<div class="wicon">${ic('home-variant')}</div><h2>${t('welcome')}</h2><p class="lead">${t('welcomeL')}</p>
      <div class="segc" style="justify-content:center;margin:0 auto 16px;width:max-content"><button data-l="de" class="${A.lang === 'de' ? 'sel' : ''}">Deutsch</button><button data-l="en" class="${A.lang === 'en' ? 'sel' : ''}">English</button></div>
      <div class="group"><div class="row"><input class="in p1" type="password" placeholder="${t('password')}" style="text-align:left"></div>
      <div class="row"><input class="in p2" type="password" placeholder="${t('pw2')}" style="text-align:left"></div></div>
      <div class="werr"></div><button class="wbtn">${t('next')}</button></div>`;
    $$('.segc button', w).forEach(b => b.onclick = () => { A.lang = b.dataset.l; L = STR[A.lang]; wizard(0); });
    $('.wbtn', w).onclick = async () => {
      const p1 = $('.p1', w).value, p2 = $('.p2', w).value;
      if (p1 !== p2) { $('.werr', w).textContent = t('pwMismatch'); return; }
      const j = await api('POST', 'setup', { password: p1, lang: A.lang });
      if (!j.ok) { $('.werr', w).textContent = t('e_' + j.error); return; }
      take(await api('GET', 'state')); wizard(1);
    };
  } else if (step === 1) {
    w.innerHTML = `<div class="wcard">${steps(1)}<div class="wicon" style="background:linear-gradient(#41BDF5,#0A84FF)">${ic('home-assistant')}</div><h2>${t('connectT')}</h2><p class="lead">${t('connectL')}</p>
      <div class="group"><div class="row"><input class="in u" placeholder="http://homeassistant.local:8123" style="text-align:left" value="${esc(A.cfg.ha.url || '')}"></div>
      <div class="row"><input class="in k" type="password" placeholder="${t('token')}" style="text-align:left"></div></div>
      <div class="gf">${t('haHint')}</div><div class="werr"></div><button class="wbtn">${t('next')}</button><button class="wbtn plain">${t('skip')}</button></div>`;
    $('.wbtn', w).onclick = async () => {
      const b = $('.wbtn', w); b.disabled = true; b.innerHTML = `<span class="spin"></span>&nbsp; ${t('testing')}`;
      const j = await api('POST', 'ha', { url: $('.u', w).value.trim(), token: $('.k', w).value.trim(), verify_ssl: true, save: true });
      b.disabled = false; b.textContent = t('next');
      if (!j.ok) { $('.werr', w).textContent = t('e_' + j.error); return; }
      take(await api('GET', 'state')); wizard(2);
    };
    $('.wbtn.plain', w).onclick = () => finish();
  } else {
    w.innerHTML = `<div class="wcard">${steps(2)}<div class="wicon" style="background:linear-gradient(#5EE07A,#30D158)">${ic('sofa')}</div><h2>${t('importT')}</h2><p class="lead">${t('importL')}</p>
      <div class="werr"></div><button class="wbtn">${t('importHA')}</button><button class="wbtn plain">${t('skip')}</button></div>`;
    $('.wbtn', w).onclick = async () => {
      const b = $('.wbtn', w); b.disabled = true; b.innerHTML = `<span class="spin"></span>`;
      const j = await api('POST', 'import', { replace: true });
      if (!j.config) { b.disabled = false; b.textContent = t('importHA'); $('.werr', w).textContent = t('e_' + (j.error || 'unreachable')); return; }
      take(j); finish();
    };
    $('.wbtn.plain', w).onclick = () => finish();
  }
}
function finish() { $('#wiz').hidden = true; start(); }
function showLogin() {
  const w = $('#wiz'); w.hidden = false;
  w.innerHTML = `<div class="wcard"><div class="wicon">${ic('home-variant')}</div><h2>${t('loginT')}</h2><p class="lead">${t('loginL')}</p>
    <div class="group"><div class="row"><input class="in p" type="password" placeholder="${t('password')}" style="text-align:left" autofocus></div></div>
    <div class="werr"></div><button class="wbtn">${t('login')}</button></div>`;
  const go2 = async () => {
    const j = await api('POST', 'login', { password: $('.p', w).value });
    if (j.ok) { w.hidden = true; start(); } else $('.werr', w).textContent = t('e_' + j.error);
  };
  $('.wbtn', w).onclick = go2;
  $('.p', w).onkeydown = e => { if (e.key === 'Enter') go2(); };
}

async function start() {
  take(await api('GET', 'state'));
  L = STR[A.cfg.panel.lang] || STR.de; A.lang = A.cfg.panel.lang;
  $('#wall').innerHTML = '<div></div>';
  side(); go(A.page);
  loadEntities().then(() => { if (A.page.startsWith('room:')) go(A.page); }).catch(() => {});
  setInterval(async () => { try { const j = await api('GET', 'state'); A.status = j.status; } catch (e) { /* login shown */ } }, 15000);
}
async function boot() {
  const base = await fetch('/static/ui-icons.json').then(r => r.json());
  const extra = await fetch('/admin/api/hello').then(r => r.json());
  ICONS = base;
  A.lang = extra.lang || ((navigator.language || 'de').startsWith('de') ? 'de' : 'en');
  L = STR[A.lang] || STR.de;
  Object.assign(ICONS, await fetch('/admin/api/icons?names=magnify,tablet,home-assistant,account-circle,delete,code-braces,home-outline,palette,pipe-valve,air-humidifier,script-text,bell')
    .then(r => r.ok ? r.json() : {}).catch(() => ({})));
  if (extra.setup) return wizard(0);
  if (!extra.authed) return showLogin();
  start();
}
boot();
