// main.js — Iya-chan · proceso principal de Electron: ventana flotante, arrastre, gravedad, API y guardado
const { app, BrowserWindow, ipcMain, screen, Menu, globalShortcut, shell, dialog, safeStorage, nativeImage, systemPreferences, nativeTheme } = require('electron');
const { execFile } = require('child_process');
const { extractPalette } = require('./palette');
const path = require('path');
const fs = require('fs');

// Linux: en sesiones Wayland usamos Wayland nativo (XWayland no muestra ventanas de Electron en algunos equipos).
//   IYA_X11=1 → forzar X11 (permite que se mueva sola, caiga y pasee)     IYA_NOGPU=1 → renderizar sin GPU
const WAYLAND = process.platform === 'linux' && process.env.XDG_SESSION_TYPE === 'wayland' && !process.env.IYA_X11;
const KDE = /kde/i.test(process.env.XDG_CURRENT_DESKTOP || '');
if (process.platform === 'linux') {
  if (!WAYLAND) { app.commandLine.appendSwitch('ozone-platform', 'x11'); app.commandLine.appendSwitch('enable-transparent-visuals'); }
  else app.commandLine.appendSwitch('ozone-platform', 'wayland');
  if (process.env.IYA_NOGPU) { app.disableHardwareAcceleration(); app.commandLine.appendSwitch('disable-gpu'); }
}
// ¿puede la app mover su propia ventana? (en Wayland no: la mueve el usuario con el gestor de ventanas)
const CAN_MOVE = !WAYLAND;

const W = 320, H = 520;
const PLAIN = !!process.env.IYA_PLAIN; // ventana completamente normal, para diagnóstico
const DEBUG = PLAIN || process.argv.includes('--debug') || !!process.env.IYA_DEBUG;
const log = (...a) => console.log('[iya]', ...a);
// En Linux Electron no reenvía el ratón en ventanas "atravesables", así que ahí no las hacemos atravesables
const CAN_PASSTHROUGH = process.platform !== 'linux';
// Proveedores de IA. Todos menos Anthropic hablan el formato "OpenAI chat completions".
const PROVIDERS = {
  gemini: {
    name: 'Google Gemini', free: true, needsKey: true, keyPrefix: 'AIza',
    keyHint: 'Consíguela gratis en aistudio.google.com → «Get API key» (no pide tarjeta).',
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    model: 'gemini-3.5-flash-lite', extra: { reasoning_effort: 'low' },
  },
  groq: {
    name: 'Groq', free: true, needsKey: true, keyPrefix: 'gsk_',
    keyHint: 'Consíguela gratis en console.groq.com → API Keys (no pide tarjeta).',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    model: 'llama-3.3-70b-versatile',
  },
  ollama: {
    name: 'Ollama (local)', free: true, needsKey: false,
    url: 'http://localhost:11434/v1/chat/completions',
    model: 'gemma3:4b',
  },
  anthropic: {
    name: 'Claude (Anthropic)', free: false, needsKey: true, keyPrefix: 'sk-ant-',
    keyHint: 'Consíguela en console.anthropic.com → API Keys (de pago, por uso).',
    url: 'https://api.anthropic.com/v1/messages',
    model: 'claude-haiku-5-5',
  },
};

const DEFAULT_CONFIG = {
  provider: null,               // gemini | groq | ollama | anthropic
  models: {},                   // para cambiar el modelo de un proveedor, p. ej. { "ollama": "qwen3.5:4b" }
  keys: {},                     // claves cifradas por proveedor
  maxTokens: 700,
  contextMessages: 40,          // cuántos mensajes recientes se envían como contexto
  hotkey: 'CommandOrControl+Shift+Space',
  barVisible: true,
  bubbleClosed: false,
  theme: 'desktop',            // 'desktop' = colores a juego con el fondo de pantalla, 'classic' = terracota
  position: null,
};

let win, dataDir, convPath, cfgPath, config, conversation = [];
let drag = null, fallTimer = null;

// ---------- persistencia ----------
function readJSON(p, fallback) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; } }
function writeJSON(p, v) {
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(v, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}
function saveConfig() { writeJSON(cfgPath, config); }
function saveConversation() { writeJSON(convPath, conversation); }

const ENV_KEYS = { gemini: 'GEMINI_API_KEY', groq: 'GROQ_API_KEY', anthropic: 'ANTHROPIC_API_KEY' };
function getKey(prov = config.provider) {
  if (!prov) return null;
  if (ENV_KEYS[prov] && process.env[ENV_KEYS[prov]]) return process.env[ENV_KEYS[prov]];
  const k = config.keys[prov];
  if (!k) return null;
  if (k.enc) { try { return safeStorage.decryptString(Buffer.from(k.enc, 'base64')); } catch { return null; } }
  return k.plain || null;
}
function setKey(prov, key) {
  if (!prov) return;
  delete config.keys[prov];
  if (key) {
    config.keys[prov] = safeStorage.isEncryptionAvailable()
      ? { enc: safeStorage.encryptString(key).toString('base64') }
      : { plain: key };
  }
  saveConfig();
}
function providerInfo(id = config.provider) {
  const p = PROVIDERS[id];
  if (!p) return null;
  return { id, name: p.name, free: p.free, needsKey: p.needsKey, keyHint: p.keyHint || '', hasKey: !p.needsKey || !!getKey(id), model: modelFor(id) };
}
function modelFor(id) { return (config.models && config.models[id]) || PROVIDERS[id].model; }
function isReady() { const i = providerInfo(); return !!(i && i.hasKey); }

// ---------- ventana ----------
function clampToScreen(x, y) {
  const d = screen.getDisplayNearestPoint({ x: x + W / 2, y: y + H / 2 }).workArea;
  const minX = d.x - W / 2 + 50, maxX = d.x + d.width - W / 2 - 50;
  return { x: Math.round(Math.min(maxX, Math.max(minX, x))), y: Math.round(Math.min(d.y + d.height - H, Math.max(d.y - H + 120, y))), d };
}

function inside(p, r) { return p.x >= r.x && p.y >= r.y && p.x < r.x + r.width && p.y < r.y + r.height; }

function createWindow() {
  // aparece en la pantalla donde está el ratón (no en la "principal", que puede ser la del portátil)
  const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  let x = wa.x + wa.width - W - 30, y = wa.y + wa.height - H;
  const saved = config.position;
  if (saved && !process.argv.includes('--reset') && inside({ x: saved.x + W / 2, y: wa.y + 1 }, wa)) {
    x = Math.round(Math.min(wa.x + wa.width - W / 2 - 50, Math.max(wa.x - W / 2 + 50, saved.x)));
  }
  if (DEBUG) { x = Math.round(wa.x + (wa.width - W) / 2); y = Math.round(wa.y + (wa.height - H) / 2); }
  log('pantallas:', JSON.stringify(screen.getAllDisplays().map((d) => ({ bounds: d.bounds, workArea: d.workArea, scale: d.scaleFactor }))));
  log('electron', process.versions.electron, '· sesión', process.env.XDG_SESSION_TYPE, '· escritorio', process.env.XDG_CURRENT_DESKTOP,
    '· modo:', WAYLAND ? 'Wayland (ventana movida por KDE)' : 'X11/normal', '· GPU desactivada:', !!process.env.IYA_NOGPU);
  log('posición inicial:', x, y, DEBUG ? '(modo diagnóstico: ventana con fondo y marco, centrada)' : '');

  if (PLAIN) {
    log('modo ventana normal (IYA_PLAIN)');
    win = new BrowserWindow({ width: W, height: H, title: 'Iya-chan (prueba)', backgroundColor: '#7894b0',
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  } else win = new BrowserWindow({
    width: W, height: H, x, y,
    frame: DEBUG, transparent: !DEBUG, resizable: false, maximizable: false, fullscreenable: false,
    alwaysOnTop: true, skipTaskbar: !DEBUG, hasShadow: false, backgroundColor: DEBUG ? '#7894b0' : '#00000000',
    title: 'Iya-chan',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (!PLAIN) {
    win.setAlwaysOnTop(true, 'floating');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  if (CAN_PASSTHROUGH && !DEBUG) win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.on('closed', () => { win = null; });

  // si arrancó flotando en el aire, que caiga al suelo
  win.webContents.once('did-finish-load', () => {
    log('interfaz cargada');
    if (!DEBUG) setTimeout(() => startFall({ vx: 0, vy: 0 }), 400);
    setTimeout(() => { if (win) log('ventana en', JSON.stringify(win.getBounds()), 'visible:', win.isVisible()); }, 2500);
  });
  win.webContents.on('console-message', (...args) => {
    const e = args[0] && typeof args[0] === 'object' && 'message' in args[0] ? args[0] : { level: args[1], message: args[2], lineNumber: args[3] };
    log('consola:', e.message, e.lineNumber ? '(línea ' + e.lineNumber + ')' : '');
  });
  win.webContents.on('render-process-gone', (_e, d) => log('el renderizador se ha cerrado:', JSON.stringify(d)));
  win.webContents.on('did-fail-load', (_e, code, desc) => log('fallo al cargar:', code, desc));
}

// si está en otra pantalla, la trae a la pantalla del ratón y la deja caer
function bringToCursorDisplay() {
  if (!win || drag || !CAN_MOVE) return;
  const c = screen.getCursorScreenPoint();
  const target = screen.getDisplayNearestPoint(c);
  const [x, y] = win.getPosition();
  const current = screen.getDisplayNearestPoint({ x: x + W / 2, y: y + H / 2 });
  if (current.id === target.id) return;
  const wa = target.workArea;
  stopFall();
  win.setPosition(Math.round(Math.min(wa.x + wa.width - W - 10, Math.max(wa.x + 10, c.x - W / 2))), wa.y + 20);
  startFall({ vx: 0, vy: 0 });
}

function send(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }

// ---------- arrastre y gravedad ----------
function stopFall() { if (fallTimer) { clearInterval(fallTimer); fallTimer = null; } }

ipcMain.on('drag-start', (_e, { gx, gy }) => {
  if (!CAN_MOVE) return;
  stopFall();
  if (drag) clearInterval(drag.timer);
  const c = screen.getCursorScreenPoint();
  drag = { gx, gy, last: c, vx: 0, vy: 0 };
  win.setIgnoreMouseEvents(false);
  drag.timer = setInterval(() => {
    if (!win) return;
    const p = screen.getCursorScreenPoint();
    drag.vx = drag.vx * 0.5 + (p.x - drag.last.x) * 0.5;
    drag.vy = drag.vy * 0.5 + (p.y - drag.last.y) * 0.5;
    drag.last = p;
    win.setPosition(Math.round(p.x - drag.gx), Math.round(p.y - drag.gy));
    send('drag-move', { vx: drag.vx, vy: drag.vy });
  }, 16);
});

ipcMain.on('drag-end', () => {
  if (!drag) return;
  clearInterval(drag.timer);
  const v = { vx: drag.vx, vy: drag.vy };
  drag = null;
  startFall(v);
});

function startFall({ vx, vy }) {
  if (!win || !CAN_MOVE) return;
  stopFall();
  let [x, y] = win.getPosition();
  let fvx = Math.max(-45, Math.min(45, vx)), fvy = Math.max(-35, Math.min(45, vy));
  fallTimer = setInterval(() => {
    if (!win) return stopFall();
    const d = screen.getDisplayNearestPoint({ x: Math.round(x + W / 2), y: Math.round(y + H / 2) }).workArea;
    const ground = d.y + d.height - H;
    const minX = d.x - W / 2 + 50, maxX = d.x + d.width - W / 2 - 50;
    fvy += 1.7; fvx *= 0.985;
    x += fvx; y += fvy;
    if (x < minX) { x = minX; fvx = -fvx * 0.45; }
    if (x > maxX) { x = maxX; fvx = -fvx * 0.45; }
    if (y >= ground) {
      y = ground;
      win.setPosition(Math.round(x), Math.round(y));
      stopFall();
      send('landed', { speed: fvy });
      config.position = { x: Math.round(x), y: Math.round(y) }; saveConfig();
      return;
    }
    win.setPosition(Math.round(x), Math.round(y));
  }, 16);
}

ipcMain.handle('move-by', (_e, dx) => {
  if (!win || drag || fallTimer || !CAN_MOVE) return { edge: true };
  const [x, y] = win.getPosition();
  const d = screen.getDisplayNearestPoint({ x: x + W / 2, y: y + H / 2 }).workArea;
  const minX = d.x - W / 2 + 50, maxX = d.x + d.width - W / 2 - 50;
  const nx = Math.min(maxX, Math.max(minX, x + dx));
  win.setPosition(Math.round(nx), y);
  config.position = { x: Math.round(nx), y };
  return { edge: nx === minX || nx === maxX };
});

ipcMain.on('set-ignore', (_e, v) => { if (win && !drag && CAN_PASSTHROUGH) win.setIgnoreMouseEvents(!!v, { forward: true }); });

// ---------- estado de la interfaz ----------
ipcMain.on('set-ui', (_e, patch) => {
  for (const k of ['barVisible', 'bubbleClosed']) if (k in patch) config[k] = !!patch[k];
  saveConfig();
});

ipcMain.handle('get-state', () => {
  const last = [...conversation].reverse().find((m) => m.role === 'assistant');
  return { canMove: CAN_MOVE, suggestKeepAbove: WAYLAND && KDE && !config.kdeRule, ready: isReady(), provider: providerInfo(), barVisible: config.barVisible, bubbleClosed: config.bubbleClosed, last: last ? last.content : null };
});

ipcMain.handle('set-provider', (_e, id) => {
  if (!PROVIDERS[id]) return null;
  config.provider = id; saveConfig();
  return providerInfo();
});

// Guarda una clave. Si por el prefijo es de otro proveedor, cambia a ese proveedor.
ipcMain.handle('set-key', (_e, raw) => {
  const key = String(raw).trim();
  const match = Object.keys(PROVIDERS).find((id) => PROVIDERS[id].keyPrefix && key.startsWith(PROVIDERS[id].keyPrefix));
  const prov = match || config.provider;
  if (!prov || !PROVIDERS[prov].needsKey || key.length < 20 || /\s/.test(key)) return { ok: false };
  config.provider = prov;
  setKey(prov, key);
  return { ok: true, provider: providerInfo() };
});
ipcMain.handle('reset-key', () => { setKey(config.provider, null); return true; });

ipcMain.handle('check-ollama', async () => {
  try {
    const r = await fetch('http://localhost:11434/api/tags');
    const d = await r.json();
    const models = (d.models || []).map((m) => m.name);
    const want = modelFor('ollama');
    const has = models.some((m) => m === want || m === want + ':latest' || m.split(':')[0] === want);
    return { running: true, models, model: want, hasModel: has };
  } catch { return { running: false, model: modelFor('ollama') }; }
});
ipcMain.handle('clear-conversation', () => confirmClear());

function confirmClear() {
  const r = dialog.showMessageBoxSync(win, {
    type: 'question', buttons: ['Borrar', 'Cancelar'], defaultId: 1, cancelId: 1,
    title: 'Iya-chan', message: '¿Borrar toda nuestra conversación?',
    detail: 'Se guardará una copia de seguridad en la carpeta de datos por si acaso.',
  });
  if (r !== 0) return false;
  if (conversation.length) writeJSON(path.join(dataDir, `conversacion-backup-${Date.now()}.json`), conversation);
  conversation = []; saveConversation();
  config.bubbleClosed = true; saveConfig();
  return true;
}

// ---------- chat con la API de Anthropic ----------
function systemPrompt() {
  const now = new Date().toLocaleString('es-ES', { dateStyle: 'full', timeStyle: 'short' });
  const engine = config.provider === 'anthropic' ? 'Claude, de Anthropic' : PROVIDERS[config.provider].name;
  const who = 'Eres Iya-chan, una mascota de escritorio pixel-art (una chica anime con sudadera y un pelo rebelde con un mechón de antena) que ayuda a su usuario. Si te preguntan qué modelo de IA eres, di con sinceridad que funcionas con ' + engine + ' (modelo ' + modelFor(config.provider) + ').';
  return [
    who,
    'El usuario te escribe desde una barrita y tú contestas en un bocadillo de cómic pequeño, así que:',
    '- Responde breve y al grano: normalmente 1-3 frases. Alarga solo si de verdad hace falta.',
    '- Texto plano: nada de markdown, encabezados, negritas ni tablas. Si necesitas una lista, usa guiones simples y pocas líneas.',
    '- Contesta en el idioma en que te escriban.',
    '- Puedes ser cálida y tener un toque de humor, sin exagerar ni rellenar.',
    '- Toda la charla es una única conversación continua que se guarda; puedes referirte a cosas dichas antes.',
    '- No tienes acceso a internet ni al ordenador; si te piden algo de actualidad, dilo con naturalidad.',
    `Fecha y hora local del usuario: ${now}.`,
  ].join('\n');
}

function buildContext() {
  let msgs = conversation.slice(-config.contextMessages).map((m) => ({ role: m.role, content: m.content }));
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  return msgs;
}

function errMessage(data, status) {
  const e = Array.isArray(data) ? data[0] && data[0].error : data && data.error;
  return (e && (e.message || (typeof e === 'string' ? e : ''))) || `HTTP ${status}`;
}

async function askAnthropic(key) {
  const res = await fetch(PROVIDERS.anthropic.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: modelFor('anthropic'), max_tokens: config.maxTokens, system: systemPrompt(), messages: buildContext() }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const err = new Error(errMessage(data, res.status)); err.status = res.status; throw err; }
  let reply = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  if (data.stop_reason === 'max_tokens') reply += ' (…me he quedado sin espacio)';
  return reply;
}

async function askOpenAICompatible(id, key) {
  const p = PROVIDERS[id];
  const headers = { 'content-type': 'application/json' };
  if (key) headers.authorization = `Bearer ${key}`;
  const body = Object.assign({
    model: modelFor(id),
    max_tokens: config.maxTokens,
    messages: [{ role: 'system', content: systemPrompt() }, ...buildContext()],
  }, p.extra || {});
  if (id === 'ollama') body.stream = false;
  const res = await fetch(p.url, { method: 'POST', headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const err = new Error(errMessage(data, res.status)); err.status = res.status; throw err; }
  const choice = data.choices && data.choices[0];
  let reply = choice && choice.message && choice.message.content || '';
  reply = reply.replace(/<think>[\s\S]*?<\/think>/g, '').trim(); // modelos "pensantes" locales
  if (choice && choice.finish_reason === 'length') reply += ' (…me he quedado sin espacio)';
  return reply;
}

function friendlyError(err) {
  const id = config.provider, s = err.status, msg = err.message || String(err);
  if (id === 'ollama' && (err.cause || /fetch failed|ECONNREFUSED/i.test(msg)))
    return 'No encuentro Ollama en tu ordenador. Instálalo desde ollama.com, ábrelo y vuelve a intentarlo.';
  if (id === 'ollama' && (s === 404 || /not found/i.test(msg)))
    return `Me falta descargar mi cerebro 🧠. Abre una terminal y escribe:\nollama pull ${modelFor('ollama')}`;
  if (s === 401 || s === 403 || /api key not valid|invalid api key/i.test(msg))
    return 'La clave no es válida. Escribe /key para poner otra.';
  if (s === 429)
    return 'He llegado al límite gratuito por ahora. Espera un minuto (o hasta mañana si es el límite diario), o cambia de proveedor con clic derecho.';
  if (err.cause && err.cause.code) return `${msg} (${err.cause.code}). ¿Hay conexión a internet?`;
  return msg;
}

ipcMain.handle('send-message', async (_e, text) => {
  if (!isReady()) return { error: 'Primero hay que elegir proveedor de IA (clic derecho → Proveedor de IA).' };
  const key = getKey();
  conversation.push({ role: 'user', content: String(text), ts: new Date().toISOString() });
  try {
    let reply = config.provider === 'anthropic' ? await askAnthropic(key) : await askOpenAICompatible(config.provider, key);
    reply = reply || '…';
    conversation.push({ role: 'assistant', content: reply, ts: new Date().toISOString() });
    saveConversation();
    config.bubbleClosed = false; saveConfig();
    return { reply };
  } catch (err) {
    conversation.pop(); // no dejamos un mensaje sin respuesta en el historial
    return { error: friendlyError(err) };
  }
});

// ---------- KDE: regla de ventana "siempre encima" (en Wayland la app no puede ponérsela sola) ----------
function sh(cmd, args) {
  return new Promise((r) => execFile(cmd, args, { timeout: 6000 }, (e, out) => r(e ? null : String(out).trim())));
}
async function kdeKeepAbove() {
  const kw = (await sh('sh', ['-c', 'command -v kwriteconfig6'])) ? 'kwriteconfig6' : ((await sh('sh', ['-c', 'command -v kwriteconfig5'])) ? 'kwriteconfig5' : null);
  if (!kw) return { ok: false, error: 'No encuentro kwriteconfig6 (¿es KDE Plasma?).' };
  const kr = kw.replace('write', 'read');
  const G = 'iya-chan-siempre-encima';
  const set = (k, v) => sh(kw, ['--file', 'kwinrulesrc', '--group', G, '--key', k, v]);
  const pairs = [
    ['Description', 'Iya-chan: siempre encima'],
    ['title', 'Iya-chan'], ['titlematch', '1'],
    ['above', 'true'], ['aboverule', '2'],
    ['skiptaskbar', 'true'], ['skiptaskbarrule', '2'],
    ['skippager', 'true'], ['skippagerrule', '2'],
    ['skipswitcher', 'true'], ['skipswitcherrule', '2'],
  ];
  for (const [k, v] of pairs) await set(k, v);
  const cur = (await sh(kr, ['--file', 'kwinrulesrc', '--group', 'General', '--key', 'rules'])) || '';
  const list = cur.split(',').map((x) => x.trim()).filter(Boolean);
  if (!list.includes(G)) list.push(G);
  await sh(kw, ['--file', 'kwinrulesrc', '--group', 'General', '--key', 'rules', list.join(',')]);
  await sh(kw, ['--file', 'kwinrulesrc', '--group', 'General', '--key', 'count', String(list.length)]);
  const reloaded = (await sh('qdbus6', ['org.kde.KWin', '/KWin', 'reconfigure'])) !== null
    || (await sh('qdbus', ['org.kde.KWin', '/KWin', 'reconfigure'])) !== null
    || (await sh('dbus-send', ['--session', '--type=method_call', '--dest=org.kde.KWin', '/KWin', 'org.kde.KWin.reconfigure'])) !== null;
  config.kdeRule = 'done'; saveConfig();
  log('regla de KDE creada · recargada:', reloaded);
  return { ok: true, reloaded };
}
ipcMain.handle('kde-keep-above', () => kdeKeepAbove());
ipcMain.on('kde-rule-declined', () => { config.kdeRule = 'declined'; saveConfig(); });

// ---------- colores a juego con el escritorio ----------
// KDE Plasma guarda el fondo en plasma-org.kde.plasma.desktop-appletsrc (línea Image=...)
function kdeWallpaper() {
  try {
    const rc = path.join(app.getPath('home'), '.config', 'plasma-org.kde.plasma.desktop-appletsrc');
    if (!fs.existsSync(rc)) return null;
    const lines = fs.readFileSync(rc, 'utf8').split(/\r?\n/);
    let img = null, inImage = false;
    for (const l of lines) {
      if (l.startsWith('[')) inImage = /\[Wallpaper\]\[org\.kde\.image\]\[General\]/.test(l);
      else if (inImage && l.startsWith('Image=')) img = l.slice(6).trim();
    }
    if (!img) return null;
    if (img.startsWith('file://')) img = decodeURIComponent(img.slice(7));
    if (fs.existsSync(img) && fs.statSync(img).isDirectory()) {
      // paquete de fondos: contents/images/<resolución>.ext → el archivo más grande
      const dir = path.join(img, 'contents', 'images');
      const files = fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => path.join(dir, f)).filter((f) => fs.statSync(f).isFile()) : [];
      files.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size);
      img = files[0] || null;
    }
    return img && fs.existsSync(img) ? img : null;
  } catch { return null; }
}

function wallpaperPath() {
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      const p = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
      return resolve(fs.existsSync(p) ? p : null);
    }
    if (process.platform === 'darwin') {
      return execFile('osascript', ['-e', 'tell application "System Events" to get picture of current desktop'], { timeout: 4000 },
        (e, out) => resolve(e ? null : String(out).trim() || null));
    }
    const kde = kdeWallpaper();
    if (kde) return resolve(kde);
    const key = nativeTheme.shouldUseDarkColors ? 'picture-uri-dark' : 'picture-uri';
    execFile('gsettings', ['get', 'org.gnome.desktop.background', key], { timeout: 4000 }, (e, out) => {
      if (e) return resolve(null);
      let u = String(out).trim().replace(/^'|'$/g, '');
      if (u.startsWith('file://')) u = decodeURIComponent(u.slice(7));
      resolve(u || null);
    });
  });
}

// colores del esquema de KDE (ventanas, panel, acento) desde ~/.config/kdeglobals
function kdeColors() {
  try {
    const f = path.join(app.getPath('home'), '.config', 'kdeglobals');
    if (!fs.existsSync(f)) return null;
    const ini = {}; let sec = '';
    for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = l.match(/^\[(.+)\]$/);
      if (m) { sec = m[1]; ini[sec] = ini[sec] || {}; continue; }
      const i = l.indexOf('=');
      if (i > 0 && sec) ini[sec][l.slice(0, i).trim()] = l.slice(i + 1).trim();
    }
    const hex = (v) => {
      if (!v) return null;
      const n = v.split(',').map((x) => parseInt(x, 10));
      if (n.length < 3 || n.some((x) => isNaN(x))) return null;
      return '#' + n.slice(0, 3).map((x) => x.toString(16).padStart(2, '0')).join('');
    };
    const g = (s2, k) => hex(ini[s2] && ini[s2][k]);
    const out = {
      window: g('Colors:Window', 'BackgroundNormal'), text: g('Colors:Window', 'ForegroundNormal'),
      view: g('Colors:View', 'BackgroundNormal'), viewText: g('Colors:View', 'ForegroundNormal'),
      panel: g('Colors:Complementary', 'BackgroundNormal') || g('Colors:Header', 'BackgroundNormal'),
      accent: g('General', 'AccentColor') || g('Colors:Selection', 'BackgroundNormal'),
      titlebar: g('WM', 'activeBackground'),
    };
    return out.window ? out : null;
  } catch { return null; }
}

async function desktopTheme() {
  let wallpaper = null, accent = null;
  try {
    const wp = await wallpaperPath();
    log('tema · fondo de pantalla:', wp || '(no encontrado)', wp && fs.existsSync(wp) ? '' : '(no existe)');
    if (wp && fs.existsSync(wp)) {
      let img = nativeImage.createFromBuffer(fs.readFileSync(wp));
      if (img.isEmpty()) img = nativeImage.createFromPath(wp);
      if (!img.isEmpty()) {
        img = img.resize({ width: 96, quality: 'good' });
        const { width, height } = img.getSize();
        wallpaper = extractPalette(img.toBitmap(), width, height, 'bgra');
      } else log('tema · no puedo abrir esa imagen (¿formato no soportado?)');
    }
  } catch {}
  try {
    if (typeof systemPreferences.getAccentColor === 'function') {
      const a = systemPreferences.getAccentColor();
      if (a && /^[0-9a-f]{6}/i.test(a)) accent = '#' + a.slice(0, 6);
    }
  } catch {}
  const kde = process.platform === 'linux' ? kdeColors() : null;
  if (kde && kde.accent) accent = kde.accent;
  log('tema · colores del fondo:', JSON.stringify(wallpaper), '· acento:', accent, '· KDE:', JSON.stringify(kde));
  return { wallpaper, accent, kde, dark: nativeTheme.shouldUseDarkColors };
}

let lastThemeJSON = '';
let rendererReady = false;
ipcMain.handle('get-theme', async () => {
  rendererReady = true;
  const t = config.theme === 'classic' ? null : await desktopTheme();
  lastThemeJSON = JSON.stringify(t);
  return t;
});
async function pushTheme() {
  if (!win || !rendererReady) return; // la interfaz pide el tema ella misma al arrancar
  if (config.theme === 'classic') log('tema · modo clásico activado (clic derecho → Colores para cambiarlo)');
  const t = config.theme === 'classic' ? null : await desktopTheme();
  const j = JSON.stringify(t);
  if (j === lastThemeJSON) return;
  lastThemeJSON = j;
  log('tema · enviado a la interfaz');
  send('theme', t);
}

// ---------- menú contextual ----------
function exportHistory() {
  const lines = conversation.map((m) => {
    const when = m.ts ? new Date(m.ts).toLocaleString('es-ES') : '';
    return `[${when}] ${m.role === 'user' ? 'Tú' : 'Iya-chan'}:\n${m.content}\n`;
  });
  const p = path.join(dataDir, 'conversacion.txt');
  fs.writeFileSync(p, lines.join('\n') || '(Conversación vacía)', 'utf8');
  shell.openPath(p);
}

ipcMain.on('context-menu', () => {
  const login = process.platform !== 'linux' ? app.getLoginItemSettings().openAtLogin : false;
  const menu = Menu.buildFromTemplate([
    { label: config.barVisible ? 'Ocultar barra de texto' : 'Mostrar barra de texto', click: () => send('menu', 'toggle-bar') },
    { label: 'Mostrar último mensaje', click: () => send('menu', 'show-last') },
    { label: 'Ver conversación completa', click: exportHistory },
    { type: 'separator' },
    { label: 'Borrar conversación…', click: () => { if (confirmClear()) send('menu', 'cleared'); } },
    {
      label: 'Proveedor de IA',
      submenu: Object.keys(PROVIDERS).map((id) => ({
        label: `${PROVIDERS[id].name}${PROVIDERS[id].free ? ' — gratis' : ' — de pago'}`,
        type: 'radio', checked: config.provider === id,
        click: () => send('menu', 'provider:' + id),
      })),
    },
    { label: 'Cambiar clave del proveedor', enabled: !!(config.provider && PROVIDERS[config.provider].needsKey), click: () => { setKey(config.provider, null); send('menu', 'key-reset'); } },
    {
      label: 'Colores',
      submenu: [
        { label: 'A juego con el escritorio', type: 'radio', checked: config.theme !== 'classic', click: () => { config.theme = 'desktop'; saveConfig(); pushTheme(); } },
        { label: 'Clásicos (terracota)', type: 'radio', checked: config.theme === 'classic', click: () => { config.theme = 'classic'; saveConfig(); pushTheme(); } },
        { type: 'separator' },
        { label: 'Actualizar con el fondo actual', enabled: config.theme !== 'classic', click: () => pushTheme() },
      ],
    },
    { label: 'Abrir carpeta de datos', click: () => shell.openPath(dataDir) },
    { type: 'separator' },
    ...(process.platform !== 'linux' ? [{ label: 'Iniciar con el ordenador', type: 'checkbox', checked: login, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) }] : []),
    ...(WAYLAND && KDE ? [{ label: 'Siempre encima (regla de KDE)', click: () => send('menu', 'kde-rule') }] : []),
    { label: 'Ayuda', click: () => send('menu', 'help') },
    { label: 'Salir', click: () => app.quit() },
  ]);
  menu.popup({ window: win });
});

// ---------- prueba de opciones de ventana (IYA_TEST=1) ----------
function runWindowTest() {
  const pre = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true };
  const variants = [
    ['T1 normal', {}],
    ['T2 sin marco', { frame: false }],
    ['T3 transparente', { transparent: true, backgroundColor: '#00000000' }],
    ['T4 sin marco + transparente', { frame: false, transparent: true, backgroundColor: '#00000000' }],
    ['T5 siempre encima', { alwaysOnTop: true }],
    ['T6 sin barra de tareas', { skipTaskbar: true }],
    ['T7 todos los escritorios', {}, (w) => w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })],
    ['T8 sin redimensionar', { resizable: false, maximizable: false, fullscreenable: false }],
    ['T9 con x,y', { x: 100, y: 300 }],
    ['T10 todo junto', { frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, maximizable: false, fullscreenable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, x: 100, y: 300 },
      (w) => { w.setAlwaysOnTop(true, 'floating'); w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); }],
  ];
  variants.forEach(([label, opts, after], i) => {
    const w = new BrowserWindow(Object.assign({ width: 300, height: 120, title: label, backgroundColor: '#7894b0', webPreferences: pre }, opts));
    if (after) after(w);
    const html = `<body style="margin:0;font:bold 22px sans-serif;display:flex;align-items:center;justify-content:center;height:100vh">
      <div style="background:#d97757;color:#fff;padding:14px 18px;border-radius:8px">${label}</div></body>`;
    w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    w.webContents.once('did-finish-load', () => log('abierta', label, JSON.stringify(w.getBounds()), 'visible:', w.isVisible()));
  });
}

// ---------- prueba de ventana a pantalla completa con forma (IYA_TEST2=1) ----------
function runShapeTest() {
  const pre = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true };
  const w = new BrowserWindow({ show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    alwaysOnTop: true, skipTaskbar: true, title: 'Iya-chan prueba forma', webPreferences: pre });
  w.setAlwaysOnTop(true, 'floating');
  const html = `<body style="margin:0;background:transparent;font:bold 20px sans-serif;overflow:hidden">
    <div id=b style="position:fixed;left:calc(50% - 160px);top:calc(50% - 60px);width:320px;height:120px;background:#d97757;color:#fff;
      display:flex;align-items:center;justify-content:center;text-align:center;border-radius:10px;cursor:pointer;user-select:none">
      Haz clic aquí<br>(clics: 0)</div>
    <script>let n=0;const b=document.getElementById('b');b.onclick=()=>{n++;b.style.background=n%2?'#5a9fd6':'#d97757';b.innerHTML='¡Funciona!<br>(clics: '+n+')';};</script></body>`;
  w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  w.once('ready-to-show', () => { w.maximize(); w.show(); });
  const applyShape = () => {
    const { width, height } = w.getContentBounds();
    const r = { x: Math.round(width / 2 - 160), y: Math.round(height / 2 - 60), width: 320, height: 120 };
    try { w.setShape([r]); log('forma aplicada', JSON.stringify(r), 'ventana', JSON.stringify(w.getBounds())); }
    catch (e) { log('setShape falló:', e.message); }
  };
  w.on('resize', applyShape); w.on('maximize', applyShape); w.on('show', () => setTimeout(applyShape, 300));
  setTimeout(applyShape, 1500);
}

// ---------- arranque ----------
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { bringToCursorDisplay(); win.show(); send('menu', 'focus-input'); } });

  app.whenReady().then(() => {
    dataDir = app.getPath('userData');
    // si había datos de la versión anterior (Claude-chan), los traemos
    const oldDir = path.join(app.getPath('appData'), 'Claude-chan');
    if (oldDir !== dataDir && fs.existsSync(oldDir) && !fs.existsSync(path.join(dataDir, 'config.json'))) {
      fs.mkdirSync(dataDir, { recursive: true });
      for (const f of ['config.json', 'conversacion.json']) {
        try { fs.copyFileSync(path.join(oldDir, f), path.join(dataDir, f)); } catch {}
      }
    }
    fs.mkdirSync(dataDir, { recursive: true });
    cfgPath = path.join(dataDir, 'config.json');
    convPath = path.join(dataDir, 'conversacion.json');
    config = Object.assign({}, DEFAULT_CONFIG, readJSON(cfgPath, {}));
    config.keys = config.keys || {}; config.models = config.models || {};
    // migración desde la primera versión (solo Anthropic)
    if (config.apiKeyEnc || config.apiKey) {
      config.keys.anthropic = config.apiKeyEnc ? { enc: config.apiKeyEnc } : { plain: config.apiKey };
      config.provider = config.provider || 'anthropic';
      delete config.apiKeyEnc; delete config.apiKey; delete config.model;
    }
    conversation = readJSON(convPath, []);
    saveConfig();

    if (process.env.IYA_TEST2) { log('electron', process.versions.electron, '· prueba de forma'); return runShapeTest(); }
    if (process.env.IYA_TEST) {
      log('electron', process.versions.electron, '· Wayland:', WAYLAND);
      return runWindowTest();
    }
    if (process.platform === 'darwin' && app.dock) app.dock.hide();
    createWindow();

    // en Wayland el atajo global pide permiso al sistema y no puede traer la ventana al frente: no lo registramos
    if (!WAYLAND) try {
      globalShortcut.register(config.hotkey, () => {
        if (!win) return;
        bringToCursorDisplay();
        win.show(); win.focus();
        send('menu', 'focus-input');
      });
    } catch {}

    // revisar el fondo de pantalla de vez en cuando, y al cambiar el color de acento o el modo oscuro
    setInterval(() => pushTheme(), 3 * 60 * 1000);
    if (process.platform === 'linux') {
      for (const f of ['kdeglobals', 'plasma-org.kde.plasma.desktop-appletsrc']) {
        const fp = path.join(app.getPath('home'), '.config', f);
        try { if (fs.existsSync(fp)) fs.watchFile(fp, { interval: 5000 }, () => pushTheme()); } catch {}
      }
    }
    nativeTheme.on('updated', () => pushTheme());
    try { systemPreferences.on('accent-color-changed', () => pushTheme()); } catch {}

    // reajustar si cambia la configuración de pantallas
    screen.on('display-metrics-changed', () => { if (win && !drag) startFall({ vx: 0, vy: 0 }); });
    screen.on('display-removed', () => {
      if (!win) return;
      const [x, y] = win.getPosition(); const c = clampToScreen(x, y);
      win.setPosition(c.x, c.y); startFall({ vx: 0, vy: 0 });
    });
  });

  app.on('will-quit', () => { globalShortcut.unregisterAll(); if (config) saveConfig(); });
  app.on('window-all-closed', () => app.quit());
}
