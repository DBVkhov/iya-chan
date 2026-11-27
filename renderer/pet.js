// pet.js — Iya-chan: comportamiento, animaciones, bocadillo y chat
(function () {
const { PixBuf, drawCharacter, BW, BH, OX, OY, PIVOT, glyph, bubbleFx, PAL, drawCat, drawPlant } = window.Sprite;

// ---------- colores a juego con el escritorio ----------
const CLASSIC = Object.assign({}, PAL);
const CLASSIC_CSS = { ink: '#3a2420', paper: '#fffaf3', paper2: '#f4ebdf', accent: '#d97757', accent2: '#a24f36', line: '#d8c6b2', field: '#ffffff', fieldText: '#3a2420' };
function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  }
  return [h, s, l];
}
function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function setCss(c) {
  const r = document.documentElement.style;
  for (const k in c) r.setProperty('--' + k, c[k]);
}
function mixHex(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
function applyTheme(t) {
  const w = (t && t.wallpaper) || {};
  const kde = t && t.kde;
  const main = w.main || (t && t.accent);
  if (!main) { Object.assign(PAL, CLASSIC); setCss(CLASSIC_CSS); return; }
  const [mh, msRaw] = hexToHsl(main);
  const ms = clamp(msRaw, 0.38, 0.8);
  // segundo color: el acento del sistema/KDE si existe; si no, el segundo del fondo
  const secHex = (t && t.accent && t.accent !== main ? t.accent : null) || w.second;
  const [sh, ssRaw] = secHex ? hexToHsl(secHex) : [mh + 35, ms];
  const ss = clamp(ssRaw, 0.45, 0.85);
  let dh = mh;
  if (w.dark) { const [h2, s2] = hexToHsl(w.dark); if (s2 > 0.12) dh = h2; }
  const darkTheme = kde ? hexToHsl(kde.window)[2] < 0.35 : !!(t && t.dark);

  Object.assign(PAL, {
    H: hsl(mh, ms, 0.5), h: hsl(mh, ms, 0.32), L: hsl(mh + 6, ms, 0.68),
    O: hsl(sh, ss, 0.55), o: hsl(sh, ss, 0.37),
    E: hsl(sh, 0.55, 0.22), e: hsl(sh, 0.65, 0.45), y: hsl(sh, 0.75, 0.66),
  });
  if (darkTheme) {
    // tema oscuro: sudadera negra con detalles de color, falda y medias muy oscuras
    Object.assign(PAL, {
      C: hsl(mh, 0.1, 0.2), c: hsl(mh, 0.1, 0.13),
      B: hsl(sh, 0.35, 0.24), b: hsl(sh, 0.35, 0.16), D: hsl(dh, 0.12, 0.11), d: hsl(dh, 0.12, 0.06),
      K: hsl(mh, 0.25, 0.05),
    });
  } else {
    Object.assign(PAL, {
      C: hsl(mh, 0.35, 0.93), c: hsl(mh, 0.2, 0.79),
      B: hsl(dh, 0.25, 0.27), b: hsl(dh, 0.25, 0.19), D: hsl(dh, 0.2, 0.18), d: hsl(dh, 0.2, 0.12),
      K: hsl(mh, 0.3, 0.14),
    });
  }

  if (kde) {
    // el bocadillo copia los colores de tus ventanas de KDE
    const acc = t.accent || PAL.O;
    setCss({
      paper: kde.window, ink: kde.text || (darkTheme ? '#eeeeee' : '#222222'),
      paper2: kde.panel || kde.view || kde.window, accent: acc, accent2: mixHex(acc, '#000000', 0.3),
      line: mixHex(kde.window, kde.text || '#888888', 0.3),
      field: kde.view || kde.window, fieldText: kde.viewText || kde.text || '#222222',
    });
  } else {
    setCss({ ink: PAL.K, paper: hsl(mh, 0.45, 0.98), paper2: hsl(mh, 0.35, 0.93), accent: PAL.O, accent2: PAL.o, line: hsl(mh, 0.2, 0.79), field: '#ffffff', fieldText: PAL.K });
  }
}

const S = 3; // escala de píxel
const api = window.claudePet || mockApi();

// ---------- DOM ----------
const cv = document.getElementById('pet');
const panel = document.getElementById('panel');
const msg = document.getElementById('msg');
const textEl = document.getElementById('text');
const closeBtn = document.getElementById('close');
const bar = document.getElementById('bar');
const input = document.getElementById('input');
const sendBtn = document.getElementById('send');

cv.width = BW * S; cv.height = BH * S;
cv.style.width = cv.width + 'px'; cv.style.height = cv.height + 'px';
cv.style.bottom = (-2 * S) + 'px';
panel.style.bottom = (cv.height - 8 * S) + 'px';

const ctx = cv.getContext('2d', { willReadFrequently: true });
const low = document.createElement('canvas'); low.width = BW; low.height = BH;
const lctx = low.getContext('2d');
const fxLow = document.createElement('canvas'); fxLow.width = BW; fxLow.height = BH;
const fctx = fxLow.getContext('2d');
const buf = new PixBuf(BW, BH);
const fx = new PixBuf(BW, BH);

const rgbCache = {};
function rgb(hex) {
  if (!rgbCache[hex]) rgbCache[hex] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  return rgbCache[hex];
}
function blit(pb, c2d) {
  const img = c2d.createImageData(pb.w, pb.h);
  for (let i = 0; i < pb.d.length; i++) {
    const c = pb.d[i]; if (!c) continue;
    const [r, g, b] = rgb(c); const k = i * 4;
    img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
  }
  c2d.putImageData(img, 0, 0);
}

// ---------- estado ----------
const now0 = performance.now();
const st = {
  mode: 'idle', t0: now0, data: {},
  facing: 1,
  blinkAt: now0 + 1500, blinkUntil: 0,
  lastInteract: now0,
  nextAction: now0 + 6000,
  thinking: false, talking: false,
  angle: 0, angVel: 0, vx: 0, shake: 0, lastSign: 0,
  sqK: 0, sqV: 0,
  particles: [],
  walkBusy: false,
};
const ui = { barVisible: true, ready: true, provider: null, busy: false, lastReply: '', canMove: true };

function setMode(m, data = {}) {
  // mientras camina con el bocadillo no la interrumpimos: lo demás espera a que llegue
  if ((st.mode === 'gohome' || st.mode === 'goaway') && !['gohome', 'goaway', 'outbed', 'tobed', 'sleep'].includes(m) && !data.force) {
    if (m !== 'idle') st.queued = [m, data];
    return;
  }
  st.mode = m; st.t0 = performance.now(); st.data = data;
}
function arrive() { // al terminar de caminar: hace lo que quedó pendiente
  const q = st.queued; st.queued = null;
  st.mode = 'idle'; st.t0 = performance.now(); st.data = {};
  if (q) setMode(q[0], q[1]);
}
function touch() {
  st.lastInteract = performance.now();
  if (st.mode === 'sleep' || st.mode === 'tobed') { setMode('outbed'); }
}
function rand(a, b) { return a + Math.random() * (b - a); }
function spawn(g, x, y, vx = 0, vy = -0.03, life = 1200) {
  st.particles.push({ g, x, y, vx, vy, life, born: performance.now() });
}
const HEAD_X = OX + 20, HEAD_TOP = OY + 1;


// ---------- fiestas y estaciones ----------
function easter(y) { // algoritmo de Meeus/Jones/Butcher (domingo de Pascua)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
const SEASONS = {
  halloween: { name: 'Halloween', hat: 'witch', costume: 'witch', fx: ['bat', 'pumpkin'], anim: 'broom' },
  navidad: { name: 'Navidad', hat: 'santa', fx: ['snow', 'snow2'], anim: 'gift' },
  nochevieja: { name: 'Nochevieja', hat: 'party', fx: ['confR', 'confY', 'confU', 'confF'], anim: 'grapes' },
  reyes: { name: 'Reyes', hat: 'crown', fx: ['snow'], anim: 'gift' },
  sanvalentin: { name: 'San Valentín', fx: ['heartS'], blush: true },
  carnaval: { name: 'Carnaval', face: 'mask', fx: ['confR', 'confY', 'confQ', 'confU'] },
  pascua: { name: 'Pascua', hat: 'bunny' },
  primavera: { name: 'Primavera', hat: 'flowers', fx: ['petal'] },
  verano: { name: 'Verano', sunglasses: true },
  cumple: { name: 'tu cumpleaños', hat: 'party', fx: ['confR', 'confY', 'confU', 'confQ'], anim: 'cake' },
};
let forcedSeason = null; // /fiesta nombre (para probar)
let seasonCache = { key: '', s: null };
function currentSeason() {
  if (forcedSeason) return forcedSeason === 'ninguna' ? null : SEASONS[forcedSeason];
  const d = new Date(), key = d.toDateString();
  if (seasonCache.key === key) return seasonCache.s;
  const m = d.getMonth() + 1, day = d.getDate(), y = d.getFullYear();
  const md = m * 100 + day; // p. ej. 1031
  let s = null;
  const bd = ui.birthday; // "DD-MM"
  if (bd && bd === String(day).padStart(2, '0') + '-' + String(m).padStart(2, '0')) s = 'cumple';
  else if (md === 1231 || md === 101) s = 'nochevieja';
  else if (md === 105 || md === 106) s = 'reyes';
  else if (md >= 1201 || md <= 104) s = 'navidad';
  else if (md >= 1024 && md <= 1101) s = 'halloween';
  else if (md === 213 || md === 214) s = 'sanvalentin';
  else {
    const e = easter(y), diff = Math.round((new Date(y, m - 1, day) - e) / 86400000);
    if (diff >= -52 && diff <= -46) s = 'carnaval';
    else if (diff >= -3 && diff <= 1) s = 'pascua';
    else if (m === 5) s = 'primavera';
    else if (m === 7 || m === 8) s = 'verano';
  }
  seasonCache = { key, s: s ? SEASONS[s] : null };
  return seasonCache.s;
}

// ---------- pose por modo ----------
function computePose(t, T) {
  const p = {
    hx: 0, hy: (Math.sin(T / 650) > 0.35 ? 1 : 0), bx: 0, by: 0,
    eyes: 'open', mouth: 'smile', arms: ['down', 'down'], legs: 'stand',
    ahoge: Math.sin(T / 420) * 1.3, hairSway: 0, lookX: 0, lookY: 0, t: T,
  };
  { const se = currentSeason(); if (se) { p.hat = se.hat; p.costume = se.costume; p.face = se.face; p.sunglasses = se.sunglasses; if (se.blush) p.blush = true; } }
  // parpadeo
  if (T > st.blinkAt) { st.blinkUntil = T + 130; st.blinkAt = T + rand(1800, 5200); }
  const blinking = T < st.blinkUntil;

  switch (st.mode) {
    case 'held': {
      const fast = Math.abs(st.vx) > 9;
      p.arms = ['held', 'held']; p.legs = 'dangle';
      p.legSwing = T / 220 + st.angle * 4;
      p.hairSway = -st.angle * 5;
      p.hy = 0; p.ahoge = Math.sin(T / 90) * (fast ? 2 : 0.6);
      if (fast) { p.eyes = 'cat'; p.mouth = 'open'; }
      else if (t > 2600) { p.eyes = 'half'; p.mouth = 'flat'; }     // resignada
      else { p.eyes = 'closed'; p.mouth = 'cat'; p.blush = true; }  // como un gatito
      break;
    }
    case 'fall':
      p.arms = ['flail', 'flail']; p.armPhase = T / 50; p.legs = 'dangle'; p.legSwing = T / 60;
      p.eyes = 'wide'; p.mouth = 'open'; p.hy = -1; p.hairSway = Math.sin(T / 40);
      break;
    case 'land': {
      const dur = st.data.hard ? 1100 : 450;
      p.legs = 'squash'; p.squash = t < 120 ? 2 : (t < 250 ? 1 : 0); p.by = p.squash; p.hy = 0;
      if (st.data.hard) { p.eyes = 'cat'; p.mouth = 'wavy'; if (t < 30) spawn('sweat', HEAD_X + 10, HEAD_TOP + 4, 0.01, 0.01, 900); }
      else { p.eyes = t < 200 ? 'closed' : 'open'; }
      if (t > dur) st.data.dizzy ? setMode('dizzy') : setMode('idle');
      break;
    }
    case 'dizzy':
      p.eyes = 'dizzy'; p.mouth = 'wavy'; p.hx = Math.round(Math.sin(T / 160)); p.hairSway = Math.sin(T / 160);
      p.ahoge = Math.sin(T / 80) * 2;
      if (t > 2600) setMode('idle');
      break;
    case 'happy':
      p.eyes = 'happy'; p.mouth = 'open'; p.blush = true; p.ahoge = Math.sin(T / 60) * 2;
      if (t > 750) setMode('idle');
      break;
    case 'pat':
      p.eyes = 'happy'; p.mouth = 'cat'; p.blush = true; p.ahoge = Math.sin(T / 50) * 2.5; p.hy = 1;
      if (T > (st.data.nextHeart || 0)) { spawn('heart', HEAD_X + rand(-12, 6), HEAD_TOP - 2, rand(-0.01, 0.01), -0.035, 1100); st.data.nextHeart = T + 420; }
      if (T > st.data.until) setMode('idle');
      break;
    case 'walk': {
      const step = Math.floor(T / 150) % 2;
      p.legs = step ? 'walkA' : 'walkB'; p.arms = ['walk', 'walk']; p.armPhase = T / 150 * Math.PI;
      p.hy = step; p.ahoge = Math.sin(T / 75) * 1.5;
      if (stageWalk()) {
        // pasea dentro de su ventana
        const before = charX; setCharX(charX + st.data.dir * WALK_SPEED * st.dt / 1000);
        if (charX === before) { setMode('idle'); placeGrab(); }
      } else if (!st.walkBusy) {
        st.walkBusy = true;
        api.moveBy(st.data.dir * 2).then((r) => { st.walkBusy = false; if (r && r.edge && st.mode === 'walk') setMode('idle'); }).catch(() => { st.walkBusy = false; });
      }
      if (t > st.data.dur) { setMode('idle'); placeGrab(); }
      break;
    }
    case 'gohome': {
      // vuelve caminando a su sitio trayendo el bocadillo
      const step = Math.floor(T / 180) % 2;
      p.legs = step ? 'walkA' : 'walkB'; p.arms = ['walk', 'walk']; p.armPhase = T / 180 * Math.PI; p.hy = step;
      st.facing = -1; setCharX(charX - CARRY_SPEED * st.dt / 1000);
      if (charX <= 0) { st.facing = 1; const after = st.data.after; arrive(); placeGrab(); if (after) after(); }
      break;
    }
    case 'goaway': {
      // se va hacia la derecha empujando el bocadillo fuera
      const step = Math.floor(T / 180) % 2;
      p.legs = step ? 'walkA' : 'walkB'; p.arms = ['walk', 'walk']; p.armPhase = T / 180 * Math.PI; p.hy = step;
      st.facing = 1;
      if (charX < HOME_RIGHT()) setCharX(charX + CARRY_SPEED * st.dt / 1000);
      else {
        // ella ya está en su sitio: el bocadillo termina de salir deslizándose solo
        p.legs = 'stand'; p.arms = ['down', 'down']; p.hy = 0;
        panelExtra += CARRY_SPEED * 1.4 * st.dt / 1000; setCharX(charX);
        if (cv.width - 26 + charX + panelExtra - 15 >= STAGE_W) {
          const after = st.data.after; arrive(); placeGrab();
          if (after) after(); else { panel.classList.add('hidden'); }
          panelExtra = 0; setCharX(charX);
        }
      }
      break;
    }
    case 'wave':
      p.arms = ['down', 'wave']; p.armPhase = T / 110; p.mouth = 'open'; p.eyes = t > 500 && t < 1300 ? 'happy' : 'open';
      if (t > 1800) setMode('idle');
      break;
    case 'look':
      p.lookX = t < 1100 ? -1 : 1; p.hx = p.lookX < 0 ? -1 : 1; p.mouth = 'smile';
      if (t > 2300) setMode('idle');
      break;
    case 'stretch':
      if (t < 1700) { p.arms = ['stretch', 'stretch']; p.eyes = 'closed'; p.mouth = 'yawn'; p.hy = -1; }
      else { p.eyes = 'half'; }
      if (t > 2200) setMode('idle');
      break;
    case 'hum':
      p.eyes = 'closed'; p.mouth = 'smile'; p.hx = Math.round(Math.sin(T / 300)); p.ahoge = Math.sin(T / 150) * 2;
      if (T > (st.data.nextNote || 0)) { spawn('note', HEAD_X + 10, HEAD_TOP + 2, 0.012, -0.025, 1500); st.data.nextNote = T + 700; }
      if (t > 3200) setMode('idle');
      break;
    case 'sleep': {
      p.eyes = 'closed'; p.mouth = 'o'; p.hy = 0; p.ahoge = -1.5 + Math.sin(T / 1300) * 0.5;
      { const h = new Date().getHours(); p.nightcap = h >= 22 || h < 8; }
      if (T > (st.data.nextZ || 0)) { spawn(Math.random() < 0.5 ? 'Z' : 'z', 18, 40, 0.006, -0.009, 2200); st.data.nextZ = T + 1100; }
      const cyc = (T % 3400) / 3400; // burbujita de la nariz
      st.data.bubble = cyc < 0.85 ? Math.floor(cyc / 0.85 * 4) : -1;
      break;
    }
    case 'wake':
      p.eyes = 'wide'; p.mouth = 'o'; p.hy = -1;
      if (t < 20 && !st.data.skipBang) spawn('bang', HEAD_X + 10, HEAD_TOP - 6, 0, -0.01, 650);
      if (t > 700) setMode('idle');
      break;
    case 'sad':
      p.eyes = 'half'; p.mouth = 'wavy';
      if (t < 20) spawn('sweat', HEAD_X + 10, HEAD_TOP + 4, 0.005, 0.008, 1200);
      if (t > 1800) setMode('idle');
      break;
    case 'confused':
      p.eyes = 'open'; p.lookX = 1; p.lookY = 0; p.mouth = 'flat'; p.hx = 1;
      if (t < 20) spawn('q', HEAD_X + 11, HEAD_TOP - 6, 0, -0.01, 1200);
      if (t > 1400) setMode('idle');
      break;
    case 'scared':
      p.eyes = t < 160 ? 'wide' : 'cat'; p.mouth = 'open'; p.arms = ['flail', 'flail']; p.armPhase = T / 45;
      p.hx = Math.round(rand(-1, 1)); p.hy = t < 160 ? -1 : 0; p.ahoge = Math.sin(T / 30) * 3; p.hairSway = Math.sin(T / 35) * 1.5;
      if (t < 20) { spawn('bang', HEAD_X + 11, HEAD_TOP - 6, 0, -0.012, 700); }
      if (T > (st.data.nextDrop || 0)) { spawn('drop', HEAD_X + (Math.random() < 0.5 ? -12 : 11), HEAD_TOP + 6, rand(-0.02, 0.02), -0.01, 500); st.data.nextDrop = T + 160; }
      if (t > 1400) setMode('idle');
      break;
    case 'angry': {
      const away = t > 1300;
      p.arms = ['hold', 'hold']; p.blush = true; p.ahoge = 2 + Math.sin(T / 50);
      if (!away) { p.eyes = 'angry'; p.mouth = Math.floor(T / 400) % 2 ? 'frown' : 'flat'; }
      else { p.eyes = 'closed'; p.mouth = 'frown'; st.facing = -1; p.hy = -1; }
      st.data.vein = Math.floor(T / 220) % 2;
      if (t > st.data.until) { st.facing = 1; setMode('idle'); }
      break;
    }
    case 'stroll': {
      const step = Math.floor(T / 210) % 2;   // pasos pausados
      p.legs = step ? 'walkA' : 'walkB'; p.arms = ['walk', 'walk']; p.armPhase = T / 210 * Math.PI;
      p.hy = step; p.ahoge = Math.sin(T / 105) * 1.4; p.mouth = 'smile';
      p.hairSway = -st.data.dir * 0.6;
      if (t > (st.data.until || 3000)) { st.facing = 1; setMode('idle'); }
      break;
    }
    case 'broom': {
      // vuela en escoba (Halloween)
      p.prop = 'broom'; p.legs = 'sit'; p.noCushion = true; p.by = 4; p.arms = ['hold', 'hold']; p.holdDY = p.holdDYL = 8;
      p.eyes = t > 600 && t < 3600 ? 'happy' : 'open'; p.mouth = 'open'; p.hairSway = Math.sin(T / 120) * 1.5; p.ahoge = Math.sin(T / 70) * 2;
      if (T > (st.data.nextSpark || 0)) { spawn('spark', OX + 36 + rand(0, 6), OY + 38 + rand(0, 4), 0.02, 0.005, 500); st.data.nextSpark = T + 180; }
      if (t > 4300) setMode('idle');
      break;
    }
    case 'gift':
      p.prop = 'gift'; p.arms = ['hold', 'hold']; p.giftOpen = t > 1600;
      if (t < 1600) { p.eyes = 'open'; p.mouth = 'o'; p.hx = Math.floor(T / 90) % 2 && t > 700 ? 1 : 0; } // lo sacude
      else { p.eyes = 'happy'; p.mouth = 'open'; p.blush = true; if (!st.data.done) { st.data.done = true; spawn('spark', OX + 16, OY + 16, 0, -0.03, 800); spawn('heart', OX + 22, OY + 14, 0, -0.03, 1000); spawn('spark', OX + 26, OY + 18, 0, -0.03, 800); } }
      if (t > 3800) setMode('idle');
      break;
    case 'cake':
      p.prop = 'cake'; p.arms = ['hold', 'hold']; p.candleOut = t > 2300;
      if (t < 1600) { p.eyes = 'happy'; p.mouth = 'smile'; }
      else if (t < 2300) { p.eyes = 'closed'; p.mouth = 'o'; p.hy = 1; } // sopla
      else { p.eyes = 'happy'; p.mouth = 'open'; p.blush = true;
        if (T > (st.data.nextConf || 0) && t < 3600) { for (let i = 0; i < 3; i++) spawn(['confR', 'confY', 'confU', 'confQ'][Math.floor(rand(0, 4))], OX + rand(0, 40), OY - 4, rand(-0.01, 0.01), rand(0.02, 0.04), 1400); st.data.nextConf = T + 120; } }
      if (t > 4500) setMode('idle');
      break;
    case 'grapes': {
      // las 12 uvas (aquí, 7 bocados rápidos)
      const bite = Math.min(7, Math.floor(t / 520));
      p.prop = 'grapes'; p.bite = bite; p.arms = ['hold', 'hold'];
      const toMouth = (t % 520) > 300 && bite < 7;
      if (toMouth) { p.holdDY = p.holdDYL = -6; p.propDY = -6; p.mouth = 'cat'; p.eyes = 'closed'; }
      else if (bite >= 7) { p.eyes = 'happy'; p.mouth = 'open'; p.blush = true; p.arms = ['wave', 'down']; p.armPhase = T / 100; }
      if (t > 5200) setMode('idle');
      break;
    }
    case 'tosit': {
      // saca un cojín, lo deja en el suelo y se sienta encima
      if (t < 600) {
        p.prop = 'pillow'; p.arms = ['hold', 'hold']; p.mouth = 'smile'; p.eyes = t < 300 ? 'wide' : 'happy';
        if (!st.data.pop) { st.data.pop = true; spawn('spark', OX + 6, OY + 24, 0, -0.02, 600); spawn('spark', OX + 32, OY + 22, 0, -0.02, 600); }
      } else if (t < 1150) {
        const k = (t - 600) / 550;
        p.prop = 'pillow'; p.arms = ['hold', 'hold']; p.propDY = Math.round(k * 15); p.holdDY = p.holdDYL = Math.round(k * 4);
        p.hy = 1 + Math.round(k); p.lookY = 1; p.mouth = 'smile';
      } else {
        const k = Math.min(1, (t - 1150) / 450);
        p.legs = 'sit'; p.by = Math.round(k * 9); p.mouth = 'smile'; p.eyes = k < 1 ? 'closed' : 'happy';
        if (t > 1900) setMode('sit', { dur: st.data.dur || 9000 });
      }
      break;
    }
    case 'standup': {
      const k = Math.min(1, t / 450);
      p.legs = k < 0.5 ? 'sit' : 'stand'; p.by = Math.round((1 - k) * 9); p.mouth = 'smile';
      if (k >= 0.5 && !st.data.poof) { st.data.poof = true; spawn('spark', OX + 6, OY + 46, 0, -0.02, 500); spawn('spark', OX + 30, OY + 46, 0, -0.02, 500); }
      if (t > 600) setMode('happy');
      break;
    }
    case 'tobed':
      p.eyes = t < 500 ? 'half' : 'closed'; p.mouth = t < 500 ? 'yawn' : 'o'; p.hy = 0;
      { const h = new Date().getHours(); p.nightcap = h >= 22 || h < 8; }
      if (t > 2300) setMode('sleep');
      break;
    case 'outbed':
      p.eyes = 'wide'; p.mouth = 'o';
      if (!st.data.cleared) { st.data.cleared = true; st.particles = st.particles.filter((q) => q.g !== 'Z' && q.g !== 'z'); spawn('bang', 12, 34, 0, -0.01, 650); }
      if (t > 1100) setMode('wake', { skipBang: true });
      break;
    case 'music': {
      const beat = Math.floor(t / 420);
      p.headphones = true; p.eyes = beat % 4 === 3 ? 'happy' : 'closed'; p.mouth = beat % 2 ? 'smile' : 'cat';
      p.hx = beat % 2 ? 1 : 0; p.hy = beat % 2; p.ahoge = Math.sin(T / 105) * 2;
      p.legs = beat % 2 ? 'walkA' : 'stand';
      if (T > (st.data.nextNote || 0)) { spawn('note', HEAD_X + (Math.random() < 0.5 ? -16 : 12), HEAD_TOP + 4, rand(-0.01, 0.01), -0.025, 1400); st.data.nextNote = T + 600; }
      if (t > 6500) setMode('idle');
      break;
    }
    case 'phone': {
      p.prop = 'phone'; p.arms = ['down', 'hold']; p.holdDY = -3 + (Math.floor(T / 140) % 2); p.propDY = -3;
      p.lookY = 1; p.hy = 1; p.mouth = 'flat';
      if (t > 2400 && t < 3300) { p.eyes = 'happy'; p.mouth = 'cat'; p.blush = true; }
      if (t > 6000) setMode('idle');
      break;
    }
    case 'selfie':
      if (t < 2200) {
        p.arms = ['down', 'wave']; p.armPhase = 0; p.prop = 'phoneUp'; p.lookX = 1; p.mouth = 'smile';
        if (t > 1200) { p.eyes = 'happy'; p.mouth = 'open'; p.blush = true; p.hx = 1; }
        if (t > 1500 && !st.data.flash) { st.data.flash = true; spawn('flash', OX + 33, OY + 4, 0, 0, 260); }
      } else {
        p.prop = 'phone'; p.arms = ['down', 'hold']; p.holdDY = -3; p.propDY = -3; p.lookY = 1; p.hy = 1;
        p.eyes = 'happy'; p.mouth = 'cat'; p.blush = true;
      }
      if (t > 3600) setMode('idle');
      break;
    case 'bubbles': {
      p.prop = 'wand'; p.arms = ['down', 'hold']; p.holdDY = -6; p.propDY = 0; p.lookX = 1;
      const ph = t % 1600, blow = ph > 900 && ph < 1300;
      p.mouth = blow ? 'o' : 'smile'; p.eyes = blow ? 'closed' : 'open';
      if (blow && T > (st.data.nextBub || 0)) {
        st.particles.push({ g: 'bub', r: Math.floor(rand(1, 3.9)), x: OX + 26, y: OY + 18, vx: rand(0.008, 0.02), vy: rand(-0.02, -0.01), life: 2200, born: T });
        st.data.nextBub = T + 130;
      }
      if (t > 6400) setMode('idle');
      break;
    }
    case 'plane':
      if (t < 1300) { p.prop = 'plane'; p.arms = ['hold', 'hold']; p.holdDY = p.holdDYL = t > 800 ? -3 : 0; p.propDY = t > 800 ? -3 : 0; p.lookX = 1; p.mouth = 'flat'; }
      else {
        p.arms = t < 1700 ? ['down', 'wave'] : ['down', 'down']; p.armPhase = 0; p.lookX = 1; p.mouth = 'open';
        if (!st.data.thrown) { st.data.thrown = true; spawn('planeR', OX + 26, OY + 14, 0.035, -0.012, 1800); }
        if (t > 2100) { p.eyes = 'happy'; p.blush = true; }
      }
      if (t > 3300) setMode('idle');
      break;
    case 'exercise': {
      const beat = Math.floor(t / 360) % 2;
      p.arms = beat ? ['stretch', 'stretch'] : ['down', 'down']; p.legs = beat ? 'spread' : 'stand';
      p.eyes = 'closed'; p.mouth = 'flat'; p.ahoge = beat ? 2 : -1; p.hairSway = beat ? 0.8 : -0.8;
      if (t > 3600) { p.arms = ['down', 'down']; p.legs = 'stand'; p.eyes = 'happy'; p.mouth = 'open'; p.blush = true; if (!st.data.sweat) { st.data.sweat = true; spawn('sweat', HEAD_X + 11, HEAD_TOP + 4, 0.005, 0.01, 900); } }
      if (t > 4600) setMode('idle');
      break;
    }
    case 'meditate':
      p.by = 9; p.legs = 'sit'; p.noCushion = true; p.arms = ['hold', 'hold']; p.eyes = 'closed'; p.mouth = 'smile'; p.ahoge = Math.sin(T / 500);
      if (t > 900 && T > (st.data.nextSpark || 0)) { spawn('spark', HEAD_X + rand(-18, 14), HEAD_TOP + rand(4, 34), 0, -0.01, 900); st.data.nextSpark = T + 500; }
      if (t > 6800) setMode('happy');
      break;
    case 'cat': {
      const d = st.data;
      p.lookX = 1;
      if (t < 1900) { p.eyes = t > 400 && t < 900 ? 'wide' : 'open'; p.mouth = 'o'; if (t > 400 && !d.bang) { d.bang = true; spawn('bang', HEAD_X + 11, HEAD_TOP - 6, 0, -0.01, 600); } }
      else if (t < 5600) { p.arms = ['hold', 'hold']; p.eyes = 'happy'; p.mouth = 'cat'; p.blush = true; p.lookX = 0;
        if (t > 2300 && T > (d.nextHeart || 0)) { spawn('heart', HEAD_X + rand(-10, 6), HEAD_TOP - 2, rand(-0.01, 0.01), -0.03, 1000); d.nextHeart = T + 600; } }
      else { p.eyes = 'happy'; p.mouth = 'smile'; }
      if (t < 5600 && t > 2200) p.hy = Math.floor(T / 600) % 2;
      if (t > 7600) setMode('idle');
      break;
    }
    case 'plant': {
      p.prop = 'can'; p.arms = ['down', 'hold']; p.holdDY = -1; p.lookX = 1; p.mouth = 'smile';
      const watering = t > 900 && t < 3600;
      p.propDY = watering ? 1 : 0;
      if (watering && T > (st.data.nextDrop || 0)) { spawn('drop', OX + 36 + rand(0, 2), OY + 28, 0.01, 0.035, 520); st.data.nextDrop = T + 110; }
      if (t > 4300) { p.eyes = 'happy'; p.blush = true; p.mouth = 'open'; if (!st.data.spark) { st.data.spark = true; spawn('spark', OX + 41, OY + 37, 0, -0.015, 900); } }
      if (t > 6200) setMode('idle');
      break;
    }
    case 'dance': {
      const beat = Math.floor(t / 320);
      p.arms = beat % 2 ? ['wave', 'down'] : ['down', 'wave']; p.armPhase = T / 90;
      p.legs = beat % 2 ? 'walkA' : 'walkB'; p.eyes = 'happy'; p.mouth = 'open'; p.blush = true;
      p.hx = beat % 2 ? 1 : -1; p.ahoge = Math.sin(T / 60) * 2; p.hairSway = beat % 2 ? 1 : -1;
      st.facing = Math.floor(t / 1280) % 2 ? -1 : 1;
      if (T > (st.data.nextNote || 0)) { spawn('note', HEAD_X + rand(-14, 10), HEAD_TOP, rand(-0.01, 0.01), -0.03, 1300); st.data.nextNote = T + 450; }
      if (t > 5100) { st.facing = 1; setMode('happy'); }
      break;
    }
    case 'sneeze':
      if (t < 800) { p.eyes = t < 400 ? 'half' : 'closed'; p.mouth = 'o'; p.hy = -1; p.ahoge = -1; }
      else if (t < 1200) {
        p.eyes = 'cat'; p.mouth = 'open'; p.hy = 1; p.hx = 1; p.ahoge = 2.5; p.hairSway = 1.5;
        if (!st.data.done) { st.data.done = true; spawn('bang', HEAD_X + 11, HEAD_TOP - 6, 0, -0.01, 700); for (let i = 0; i < 4; i++) spawn('drop', HEAD_X + 2, OY + 21, rand(0.01, 0.04), rand(-0.01, 0.02), 600); }
      } else { p.eyes = 'half'; p.mouth = 'wavy'; p.blush = true; }
      if (t > 2000) setMode('idle');
      break;
    case 'laugh':
      p.eyes = 'happy'; p.mouth = 'open'; p.blush = true;
      p.hx = Math.floor(T / 70) % 2; p.hy = Math.floor(T / 140) % 2; p.ahoge = Math.sin(T / 40) * 2;
      if (T > (st.data.nextSpark || 0)) { spawn('spark', HEAD_X + rand(-14, 12), HEAD_TOP + rand(-4, 6), 0, -0.02, 600); st.data.nextSpark = T + 250; }
      if (t > (st.data.long ? 2600 : 1900)) setMode('idle');
      break;
    case 'sit':
      p.by = 9; p.legs = 'sit'; p.legSwing = T / 280;
      if (!st.data.look || T > st.data.look.until) st.data.look = { x: [-1, 0, 0, 1][Math.floor(rand(0, 4))], until: T + rand(1200, 3000) };
      p.lookX = st.data.look.x;
      if (t > st.data.dur) setMode('standup');
      break;
    case 'tea': {
      const ph = t % 2800, sip = ph > 1800;
      p.prop = 'mug'; p.arms = sip ? ['down', 'hold'] : ['hold', 'hold'];
      if (sip) { p.holdDY = -4; p.propDY = -5; p.propDX = 1; p.eyes = 'closed'; p.blush = true; p.mouth = 'smile'; }
      else if (T > (st.data.nextSteam || 0)) { spawn('steam', OX + 20 + rand(-1, 1), OY + 23, 0.003, -0.012, 1300); st.data.nextSteam = T + 420; }
      if (t > 7000) setMode('idle');
      break;
    }
    case 'snack': {
      const bite = Math.min(3, Math.floor(t / 1500));
      const ph = t % 1500, toMouth = ph > 950 && bite < 3;
      p.prop = 'onigiri'; p.bite = bite; p.arms = ['hold', 'hold'];
      if (toMouth) { p.holdDY = p.holdDYL = -7; p.propDY = -7; p.mouth = Math.floor(T / 120) % 2 ? 'open' : 'cat'; p.eyes = 'closed'; }
      else if (bite >= 3) { p.eyes = 'happy'; p.mouth = 'cat'; p.blush = true; p.arms = ['down', 'down']; }
      else p.mouth = Math.floor(T / 160) % 2 ? 'cat' : 'smile';
      if (toMouth && Math.random() < 0.05) spawn('crumb', OX + 20 + rand(-2, 2), OY + 22, rand(-0.01, 0.01), 0.03, 500);
      if (t > 5600) setMode('idle');
      break;
    }
    case 'read':
      p.prop = 'book'; p.arms = ['hold', 'hold']; p.hy = 1; p.lookY = 1; p.mouth = 'smile';
      p.page = (t % 2600) < 350 ? 1 : 0;
      if (t > 4000 && t < 4800) { p.eyes = 'wide'; p.mouth = 'o'; }
      if (t > 7500) setMode('idle');
      break;
    case 'game': {
      p.prop = 'console'; p.arms = ['hold', 'hold']; p.lookY = 1; p.hy = 1; p.mouth = 'flat';
      const mash = Math.floor(T / 80) % 2;
      p.holdDY = mash; p.holdDYL = 1 - mash;
      if (t > 3300 && t < 4300) { p.eyes = 'happy'; p.mouth = 'open'; p.hy = 0; if (!st.data.won) { st.data.won = true; spawn('spark', HEAD_X - 12, HEAD_TOP, 0, -0.02, 700); spawn('spark', HEAD_X + 8, HEAD_TOP - 2, 0, -0.02, 700); } }
      if (t > 5200) setMode('idle');
      break;
    }
    case 'gum':
      p.mouth = 'o';
      st.data.r = t < 2500 ? Math.floor(t / 420) : -1;
      if (t >= 2500 && !st.data.popped) { st.data.popped = true; spawn('bang', HEAD_X + 8, HEAD_TOP + 8, 0, -0.01, 600); }
      if (t >= 2500) { p.eyes = 'wide'; p.mouth = 'o'; p.blush = true; }
      if (t > 3300) setMode('idle');
      break;
    case 'twirl':
      st.facing = t < 960 ? (Math.floor(t / 120) % 2 ? -1 : 1) : 1;
      p.eyes = t < 960 ? 'closed' : 'happy'; p.mouth = 'open'; p.hairSway = Math.sin(T / 40) * 2; p.ahoge = Math.sin(T / 40) * 2;
      if (t > 960 && !st.data.done) { st.data.done = true; spawn('spark', HEAD_X - 14, HEAD_TOP + 4, 0, -0.02, 600); spawn('spark', HEAD_X + 10, HEAD_TOP + 2, 0, -0.02, 600); }
      if (t > 1600) setMode('idle');
      break;
    case 'bored':
      p.eyes = 'half'; p.mouth = 'flat'; p.legs = Math.floor(t / 380) % 2 ? 'walkA' : 'stand';
      if (T > (st.data.nextDot || 0)) { spawn('dot', HEAD_X + 10 + ((st.data.n = (st.data.n || 0) + 1) % 3) * 4, HEAD_TOP - 2, 0, -0.005, 900); st.data.nextDot = T + 450; }
      if (t > 3800) setMode('idle');
      break;
    default: // idle
      // sigue el ratón con la mirada
      if (st.mouse && T - st.mouse.t < 2500) {
        const r = cv.getBoundingClientRect();
        const dx = st.mouse.x - (r.left + r.width / 2);
        p.lookX = dx > 50 ? 1 : dx < -50 ? -1 : 0;
      }
      break;
  }

  // capas que se combinan con el modo base
  if (st.thinking && (st.mode === 'idle' || st.mode === 'look')) {
    if (st.thinkStyle === 'laptop') {
      p.prop = 'laptop'; p.arms = ['hold', 'hold']; p.lookY = 1; p.hy = 1; p.mouth = 'flat';
      const k = Math.floor(T / 90) % 2; p.holdDY = k; p.holdDYL = 1 - k;
    } else { p.arms = ['down', 'think']; p.lookX = 1; p.lookY = 0; p.mouth = 'flat'; p.hx = 1; }
  }
  if (st.talking && ['idle', 'look', 'wave'].includes(st.mode)) {
    p.mouth = Math.floor(T / 105) % 3 === 0 ? 'smile' : 'open';
  }
  if (blinking && ['open', 'half'].includes(p.eyes) && !['wake', 'fall'].includes(st.mode)) p.eyes = 'closed';
  return p;
}

// ---------- efectos ----------
function drawFx(T) {
  fx.clear();
  const se = currentSeason();
  if (se && se.fx && T > (st.nextAmbient || 0) && !['tobed', 'outbed'].includes(st.mode)) {
    const g = se.fx[Math.floor(Math.random() * se.fx.length)];
    const falling = /^(snow|petal|conf|heartS)/.test(g);
    if (g === 'bat' || g === 'bat2') spawn(Math.random() < 0.5 ? 'bat' : 'bat2', -5, rand(2, 20), rand(0.02, 0.035), rand(-0.004, 0.004), 3500);
    else if (g === 'pumpkin') { if (Math.random() < 0.3) spawn('pumpkin', rand(2, 8), BH - 8, 0, 0, 5000); }
    else if (falling) spawn(g, rand(0, BW - 3), -3, rand(-0.006, 0.006), rand(0.01, 0.02), 6000);
    st.nextAmbient = T + (falling ? rand(350, 900) : rand(2500, 5000));
  }
  st.particles = st.particles.filter((q) => T - q.born < q.life);
  for (const q of st.particles) {
    const a = T - q.born;
    if (q.g === 'bub') { bubbleFx(fx, Math.round(q.x + q.vx * a + Math.sin(a / 200) * 1.5), Math.round(q.y + q.vy * a), q.r); continue; }
    glyph(fx, q.g, q.x + q.vx * a, q.y + q.vy * a);
  }
  if (st.mode === 'plant') {
    const t = T - st.t0;
    drawPlant(fx, OX + 38, OY + 44, t < 2300 ? 0 : t < 3800 ? 1 : 2);
  }
  if (st.mode === 'cat') {
    const t = T - st.t0, fr = Math.floor(T / 150);
    const ground = OY + 50, chest = { x: OX + 14, y: OY + 25 };
    let x, y, happy = false, right = false, frame = fr;
    if (t < 1800) { x = BW - (t / 1800) * (BW - (OX + 34)); y = ground; }
    else if (t < 2200) { const k = (t - 1800) / 400; x = OX + 34 + (chest.x - OX - 34) * k; y = ground + (chest.y - ground) * k - Math.sin(k * Math.PI) * 10; frame = 0; }
    else if (t < 5600) { x = chest.x; y = chest.y; happy = true; frame = 0; }
    else if (t < 6000) { const k = (t - 5600) / 400; x = chest.x + (OX + 34 - chest.x) * k; y = chest.y + (ground - chest.y) * k - Math.sin(k * Math.PI) * 8; frame = 0; right = true; }
    else { x = OX + 34 + ((t - 6000) / 1600) * (BW - OX - 30); y = ground; right = true; }
    drawCat(fx, x, y, frame, happy, right);
  }
  if (st.mode === 'dizzy') {
    for (let i = 0; i < 3; i++) {
      const ang = T / 260 + i * Math.PI * 2 / 3;
      glyph(fx, 'star', HEAD_X - 2 + Math.cos(ang) * 11, HEAD_TOP - 6 + Math.sin(ang) * 2.5);
    }
  }
  if (st.mode === 'sleep' && st.data.bubble >= 0) {
    const r = st.data.bubble;
    bubbleFx(fx, 26 + r, 52 - r, r);
  }
  if (st.mode === 'angry') {
    const vx = st.facing < 0 ? BW - (HEAD_X + 12) - 5 : HEAD_X + 8;
    glyph(fx, 'vein', vx + (st.data.vein ? 0 : 0), HEAD_TOP + (st.data.vein ? 0 : 1));
  }
  if (st.mode === 'gum' && st.data.r >= 1) {
    const r = st.data.r;
    bubbleFx(fx, OX + 20 + (st.facing < 0 ? -1 : 1) * Math.floor(r / 2), OY + 21 + Math.floor(r / 3), r, 'Q', 'q');
  }
  if (st.thinking && st.thinkStyle !== 'laptop') {
    const n = Math.floor(T / 350) % 4;
    for (let i = 0; i < n; i++) glyph(fx, 'dot', HEAD_X + 8 + i * 4, HEAD_TOP - 4 - i * 2);
  }
}

// ---------- cama (para dormir) ----------
const bedBack = new PixBuf(BW, BH), bedFront = new PixBuf(BW, BH);
const bbLow = document.createElement('canvas'); bbLow.width = BW; bbLow.height = BH;
const bfLow = document.createElement('canvas'); bfLow.width = BW; bfLow.height = BH;
function drawBed(T, cover = 1) {
  bedBack.clear(); bedFront.clear();
  const P = (pb, x, y, c) => pb.set(x, y, PAL[c] || c);
  const R = (pb, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(pb, x + i, y + j, c); };
  const wood = PAL.h, woodD = PAL.K;
  // cabecero
  R(bedBack, 0, 48, 4, 28, woodD); R(bedBack, 1, 49, 2, 26, wood); R(bedBack, 0, 47, 4, 1, woodD);
  // somier, patas
  R(bedBack, 2, 70, 62, 5, woodD); R(bedBack, 3, 71, 60, 3, wood);
  R(bedBack, 3, 75, 3, 2, woodD); R(bedBack, 59, 75, 3, 2, woodD);
  // colchón
  R(bedBack, 3, 64, 61, 6, PAL.K); R(bedBack, 4, 65, 59, 4, PAL.W); R(bedBack, 4, 68, 59, 1, PAL.T);
  // almohada
  R(bedBack, 3, 56, 20, 9, PAL.K); R(bedBack, 4, 57, 18, 7, PAL.W); R(bedBack, 4, 62, 18, 1, PAL.T);
  // manta (respira: el borde superior sube y baja)
  const br = Math.sin(T / 1300) > 0 ? 0 : 1;
  const top = Math.round(70 - (70 - (43 + br)) * cover); // cover: 0 = manta abajo, 1 = tapada
  if (cover <= 0.02) { blit(bedBack, bbLow.getContext('2d')); bfLow.getContext('2d').clearRect(0, 0, BW, BH); return; }
  // manta con el borde superior redondeado
  for (let x = 25; x < 64; x++) {
    const t = top + (x < 27 ? 2 - (x - 25) : 0) + (x > 61 ? x - 61 : 0);
    R(bedFront, x, t, 1, 70 - t, PAL.K);
    if (x > 25 && x < 63) {
      R(bedFront, x, t + 1, 1, 69 - t - 1, x < 31 ? PAL.W : PAL.C);
      if (x === 30) R(bedFront, x, t + 1, 1, 69 - t - 1, PAL.T);
      if (x >= 31) for (let y = t + 4; y < 69; y += 5) P(bedFront, x, y, PAL.O);
    }
  }
  blit(bedBack, bbLow.getContext('2d')); blit(bedFront, bfLow.getContext('2d'));
}

// ---------- bucle de animación ----------
let hopY = 0;
let lastFrameT = 0;
const fpsLog = {};
function frame(T) {
  const t = T - st.t0;
  const rawDt = lastFrameT ? T - lastFrameT : 16;
  st.dt = Math.min(50, rawDt); // ms desde el fotograma anterior (máx. 50 para evitar saltos)
  lastFrameT = T;
  // medidor: fotogramas por segundo mientras camina con el bocadillo
  if (st.mode === 'gohome' || st.mode === 'goaway') { (fpsLog.d = fpsLog.d || []).push(rawDt); }
  else if (fpsLog.d && fpsLog.d.length > 10) {
    const d = fpsLog.d, avg = d.reduce((a, b) => a + b, 0) / d.length;
    console.log(`fps caminando: ${Math.round(1000 / avg)} de media, fotograma más lento ${Math.round(Math.max(...d))} ms, ${d.filter((x) => x > 34).length} de ${d.length} fotogramas tardaron más de 34 ms`);
    fpsLog.d = null;
  } else fpsLog.d = null;

  // físicas: balanceo al estar agarrada
  if (st.mode === 'held') {
    const target = Math.max(-0.9, Math.min(0.9, -st.vx * 0.04));
    st.angVel += (target - st.angle) * 0.12 + Math.sin(T / 300) * 0.002;
    st.vx *= 0.9;
  } else {
    st.angVel += -st.angle * 0.2;
  }
  st.angVel *= 0.86; st.angle += st.angVel;
  if (st.mode !== 'held' && Math.abs(st.angle) < 0.002) st.angle = 0;

  // muelle de aplastamiento
  st.sqV += -st.sqK * 0.28; st.sqV *= 0.78; st.sqK += st.sqV;

  // salto
  if (st.mode === 'happy') hopY = -Math.max(0, Math.sin(Math.min(1, t / 420) * Math.PI)) * 16;
  else if (st.mode === 'exercise') hopY = t < 3600 ? -Math.abs(Math.sin(t / 360 * Math.PI)) * 7 : 0;
  else if (st.mode === 'meditate') hopY = t > 800 ? -(5 + Math.sin(t / 650) * 3) * Math.min(1, (t - 800) / 800) : 0;
  else if (st.mode === 'dance') hopY = -Math.abs(Math.sin(t / 320 * Math.PI)) * 6;
  else if (st.mode === 'twirl') hopY = t < 960 ? -Math.sin(t / 960 * Math.PI) * 14 : 0;
  else if (st.mode === 'wake') hopY = -Math.max(0, Math.sin(Math.min(1, t / 300) * Math.PI)) * 8;
  else hopY = 0;

  // nada debe desplazar la página (p. ej. el foco en la barra mientras entra el bocadillo)
  if (document.scrollingElement && (document.scrollingElement.scrollLeft || document.scrollingElement.scrollTop)) { document.scrollingElement.scrollLeft = 0; document.scrollingElement.scrollTop = 0; }
  { const sg = document.getElementById('stage'); if (sg.scrollLeft || sg.scrollTop) { sg.scrollLeft = 0; sg.scrollTop = 0; } }
  // comportamiento automático
  idleBrain(T);
  // en la cama no se arrastra: así un clic en cualquier parte de la cama la despierta
  if (grabEl) { const off = ['sleep', 'tobed', 'outbed'].includes(st.mode) ? 'none' : ''; if (grabEl.style.display !== off) grabEl.style.display = off; }

  buf.clear();
  drawCharacter(buf, computePose(t, T));
  drawFx(T);
  blit(buf, lctx); blit(fx, fctx);

  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.imageSmoothingEnabled = false;
  if (['sleep', 'tobed', 'outbed'].includes(st.mode)) {
    // cama: aparece, ella se tumba girando 90° (cabeza en la almohada) y se tapa con la manta; al despertar, al revés
    let lie = 1, cover = 1, bedAlpha = 1, arc = 0;
    if (st.mode === 'tobed') {
      bedAlpha = Math.min(1, t / 500);
      const k = Math.min(1, Math.max(0, (t - 600) / 900));
      lie = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      arc = Math.sin(k * Math.PI) * 8;
      cover = Math.min(1, Math.max(0, (t - 1600) / 600));
    } else if (st.mode === 'outbed') {
      cover = 1 - Math.min(1, t / 300);
      const k = Math.min(1, Math.max(0, (t - 300) / 600));
      lie = 1 - (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
      arc = Math.sin(k * Math.PI) * 8;
      bedAlpha = 1 - Math.min(1, Math.max(0, (t - 850) / 250));
    }
    drawBed(T, cover);
    ctx.globalAlpha = bedAlpha; ctx.drawImage(bbLow, 0, 0, cv.width, cv.height); ctx.globalAlpha = 1;
    const cx = 32, cy = 45;
    ctx.save();
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.translate(cx, cy + 12 * lie - arc);
    ctx.rotate(-Math.PI / 2 * lie);
    ctx.translate(-cx, -cy);
    ctx.drawImage(low, 0, 0);
    ctx.restore();
    ctx.globalAlpha = bedAlpha; ctx.drawImage(bfLow, 0, 0, cv.width, cv.height); ctx.globalAlpha = 1;
    ctx.drawImage(fxLow, 0, 0, cv.width, cv.height);
    requestAnimationFrame(frame);
    return;
  }
  ctx.save();
  const feetY = (OY + 56) * S, cx = cv.width / 2;
  let sy = 1 - st.sqK, sx = 1 + st.sqK * 0.6;
  if (st.mode === 'stretch' && t < 1700) sy *= 1.04;
  ctx.translate(cx, feetY + hopY);
  ctx.scale(sx * st.facing, sy);
  ctx.translate(-cx, -feetY);
  if (st.angle) {
    const px = PIVOT.x * S, py = PIVOT.y * S;
    ctx.translate(px, py); ctx.rotate(st.angle * st.facing); ctx.translate(-px, -py);
  }
  ctx.drawImage(low, 0, 0, cv.width, cv.height);
  ctx.restore();
  ctx.drawImage(fxLow, 0, hopY, cv.width, cv.height);

  requestAnimationFrame(frame);
}

function idleBrain(T) {
  if (st.mode !== 'idle' || st.thinking) return;
  const idleFor = T - st.lastInteract;
  if (idleFor > 150000) { setMode('tobed'); return; }
  if (T < st.nextAction) return;
  st.nextAction = T + rand(5000, 13000);
  const typing = document.activeElement === input && input.value.length > 0;
  const quiet = typing || st.talking;
  const opts = [
    ['walk', (ui.canMove || (stageWalk() && panel.classList.contains('hidden'))) && !quiet ? 14 : 0], ['look', 10], ['stretch', 6], ['hum', 7], ['wave', 4],
    ['dance', quiet ? 0 : 6], ['sneeze', 3], ['sit', 9], ['tea', 7], ['snack', 5], ['read', 7],
    ['game', 6], ['gum', 4], ['twirl', quiet ? 0 : 3], ['bored', idleFor > 40000 ? 8 : 0],
    ['music', 6], ['phone', 6], ['selfie', 3], ['bubbles', 4], ['plane', 4], ['exercise', quiet ? 0 : 3],
    ['meditate', 4], ['cat', 3], ['plant', 4], ['nothing', 16],
    ...(currentSeason() && currentSeason().anim ? [[currentSeason().anim, 10]] : []),
  ];
  let total = opts.reduce((s, o) => s + o[1], 0), x = Math.random() * total, pick = 'nothing';
  for (const [k, w] of opts) { if ((x -= w) < 0) { pick = k; break; } }
  if (pick === 'walk') {
    let dir = Math.random() < 0.5 ? -1 : 1;
    if (stageWalk()) { if (charX < 5) dir = 1; else if (charX > STAGE_W - cv.width - 5) dir = -1; }
    st.facing = dir; setMode('walk', { dir, dur: rand(1200, 3200) });
  }
  else if (pick === 'sit') setMode('tosit', { dur: rand(7000, 14000) });
  else if (pick !== 'nothing') setMode(pick);
  // si no, se queda quieta respirando
}

// ---------- ratón: atravesar zonas transparentes ----------
let ignoring = null;
function opaqueAt(clientX, clientY) {
  const rc = cv.getBoundingClientRect();
  const x = Math.floor(clientX - rc.left), y = Math.floor(clientY - rc.top);
  if (x < 0 || y < 0 || x >= cv.width || y >= cv.height) return false;
  const x0 = Math.max(0, x - 3), y0 = Math.max(0, y - 3);
  const d = ctx.getImageData(x0, y0, Math.min(7, cv.width - x0), Math.min(7, cv.height - y0)).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 20) return true;
  return false;
}
function setIgnore(v) { if (v !== ignoring) { ignoring = v; api.setIgnore(v); } }
function updateIgnore(x, y) {
  if (press || st.mode === 'held') return setIgnore(false);
  const el = document.elementFromPoint(x, y);
  const interactive = (el && el !== cv && panel.contains(el) && !panel.classList.contains('hidden')) || (el === cv && opaqueAt(x, y));
  setIgnore(!interactive);
}
window.addEventListener('mousemove', (e) => { st.mouse = { x: e.clientX, y: e.clientY, t: performance.now() }; updateIgnore(e.clientX, e.clientY); patDetect(e); });
document.addEventListener('mouseleave', () => { if (!press) setIgnore(true); });

// caricias: mover el ratón de lado a lado sobre la cabeza
const pat = { lastX: null, dir: 0, flips: [] };
function patDetect(e) {
  if (press || e.buttons) return;
  const r = cv.getBoundingClientRect();
  const ly = (e.clientY - r.top) / S;
  if (!opaqueAt(e.clientX, e.clientY) || ly < OY - 4 || ly > OY + 12) { pat.lastX = null; return; }
  if (pat.lastX !== null) {
    const d = Math.sign(e.clientX - pat.lastX);
    if (d && d !== pat.dir) { pat.flips.push(performance.now()); pat.dir = d; }
  }
  pat.lastX = e.clientX;
  const T = performance.now();
  pat.flips = pat.flips.filter((f) => T - f < 1200);
  if (pat.flips.length >= 4 && ['idle', 'look', 'hum', 'pat', 'sleep'].includes(st.mode)) {
    touch();
    if (st.mode !== 'pat') setMode('pat', { until: T + 1500 }); else st.data.until = T + 1500;
  }
}

// ---------- arrastrar ----------
let press = null;
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('pointerdown', (e) => {
  if (!opaqueAt(e.clientX, e.clientY)) return;
  touch();
  if (e.button === 2) { api.contextMenu(); return; }
  if (e.button !== 0) return;
  press = { x: e.screenX, y: e.screenY, dragging: false };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  if (!press || press.dragging || !ui.canMove) return;
  if (Math.hypot(e.screenX - press.x, e.screenY - press.y) > 5) { press.dragging = true; startHold(); }
});
const endPress = (e) => {
  if (!press) return;
  const p = press; press = null;
  try { cv.releasePointerCapture(e.pointerId); } catch {}
  if (p.dragging) endHold(); else onPetClick();
};
cv.addEventListener('pointerup', endPress);
cv.addEventListener('pointercancel', endPress);
window.addEventListener('blur', () => { if (press && press.dragging) { press = null; endHold(); } });

function startHold() {
  setMode('held'); cv.classList.add('held');
  st.shake = 0; st.lastSign = 0; st.vx = 0;
  const r = cv.getBoundingClientRect();
  api.dragStart(Math.round(r.left + PIVOT.x * S), Math.round(r.top + PIVOT.y * S));
}
function endHold() {
  cv.classList.remove('held');
  setMode('fall');
  api.dragEnd();
}
api.on('drag-move', ({ vx }) => {
  st.vx = vx;
  if (Math.abs(vx) > 7) {
    const s = Math.sign(vx);
    if (s !== st.lastSign) { if (st.lastSign) st.shake++; st.lastSign = s; }
  }
});
api.on('landed', ({ speed }) => {
  const hard = speed > 30;
  st.sqK = Math.min(0.32, 0.06 + speed / 110); st.sqV = 0;
  setMode('land', { hard, dizzy: st.shake >= 5 });
  st.shake = 0;
});

const clicks = [];
function onPetClick() {
  if (['sleep', 'wake', 'tobed', 'outbed'].includes(st.mode)) return;
  const T = performance.now();
  if (clicks.length && T - clicks[clicks.length - 1] > 450) clicks.length = 0; // solo cuentan clics seguidos
  clicks.push(T);
  const n = clicks.length;
  if (st.mode === 'angry') { st.data.until = Math.max(st.data.until, (T - st.t0) + 1800); return; } // sigue enfadada
  if (n >= 6) { setMode('angry', { until: 2800 }); st.facing = 1; clicks.length = 0; return; }
  if (n >= 3) { if (st.mode !== 'scared') setMode('scared'); return; }
  if (n === 2) { setMode('happy'); return; } // el segundo clic seguido no vuelve a tocar la barra
  setMode('happy');
  spawn('heart', HEAD_X + 6, HEAD_TOP - 4, 0.01, -0.04, 900);
  setBar(!ui.barVisible);
  if (ui.barVisible) { setTimeout(() => input.focus({ preventScroll: true }), 30); api.warm && api.warm(); }
}

// ---------- Wayland: zona para arrastrar con el gestor de ventanas ----------
function setupWindowManagerDrag() {
  const g = document.createElement('div');
  g.id = 'grab';
  g.title = 'Arrástrame por aquí';
  const top = (OY + 22) * S, bottom = (BH - (OY + 57)) * S;
  const GW = 24 * S;
  Object.assign(g.style, {
    position: 'absolute', left: Math.round(charX + cv.width / 2 - GW / 2) + 'px', width: GW + 'px',
    top: top + 'px', height: ((OY + 57) * S - top) + 'px',
    webkitAppRegion: 'drag', cursor: 'grab', zIndex: 1,
  });
  document.getElementById('stage').appendChild(g);
  grabEl = g;
}
let grabEl = null;

// ---------- tamaño de ventana ajustado al contenido ----------
let SIDE = false; // bocadillo al lado (Wayland) en vez de encima
const STAGE_W = 396;  // ancho de la ventana fija en Wayland
let charX = 0;        // posición de Iya-chan dentro de la ventana (px)
function stageWalk() { return SIDE && ui.fixedWindow; }
const HOME_RIGHT = () => STAGE_W - cv.width; // donde descansa con el bocadillo cerrado
const WALK_SPEED = 60;   // px/s paseando (1 px por fotograma a 60 Hz)
const CARRY_SPEED = 120; // px/s llevando el bocadillo (2 px por fotograma: paso uniforme, ≈ 1,7 s)
// Se mueven con transform (solo desplaza lo ya pintado, sin volver a dibujar el bocadillo: mucho más fluido sin GPU)
let panelExtra = 0; // desplazamiento extra del bocadillo al terminar de salir
function setCharX(x, final = false) {
  charX = Math.max(0, Math.min(STAGE_W - cv.width, x));
  const px = Math.round(charX);
  cv.style.transform = `translateX(${px}px)`;
  if (SIDE) panel.style.transform = `translateX(${px + Math.round(panelExtra)}px)`; // el bocadillo va pegado a ella
  if (final || !['walk', 'gohome', 'goaway'].includes(st.mode)) placeGrab();
}
// la zona de arrastre se coloca con left (Electron no tiene en cuenta los transform) y solo cuando está quieta
function placeGrab() { if (grabEl) grabEl.style.left = Math.round(charX + cv.width / 2 - 12 * S) + 'px'; }
function setupLayout(side) {
  SIDE = side;
  document.body.classList.toggle('side', side);
  if (side) {
    Object.assign(cv.style, { left: '0px', top: '0px', bottom: 'auto', transform: 'none' });
    Object.assign(panel.style, { left: (cv.width - 26) + 'px', top: '4px', bottom: 'auto', right: 'auto', width: '220px', maxHeight: (cv.height - 8) + 'px' });
  }
}
let lastSize = '';
let sizeQueued = false;
const grow = { w: null, from: 0, to: 0, t0: 0, h: 0, raf: 0 };
function sendSize(w, h) {
  if (ui.fixedWindow) return;
  const key = Math.ceil(w) + 'x' + Math.ceil(h);
  if (key !== lastSize) { lastSize = key; api.resize && api.resize(Math.ceil(w), Math.ceil(h)); }
}
// la ventana se abre/cierra poco a poco mientras ella camina hacia ese lado
function animateWidth(to, h) {
  const from = grow.w == null ? to : grow.w;
  grow.h = h;
  if (Math.abs(to - from) < 40) { grow.w = to; cancelAnimationFrame(grow.raf); sendSize(to, h); return; }
  if (grow.to === to && grow.raf) return;
  grow.from = from; grow.to = to; grow.t0 = performance.now();
  const dir = to > from ? 1 : -1;
  if (['idle', 'look', 'stroll', 'bored', 'hum', 'happy', 'wave', 'sit'].includes(st.mode) && !st.thinking) { st.facing = SIDE ? dir : 1; setMode('stroll', { dir }); }
  // abrir algo más rápido que cerrar; al cerrar camina despacio a ritmo constante
  const DUR = dir > 0 ? 900 : 1400;
  cancelAnimationFrame(grow.raf);
  const step = () => {
    const k = Math.min(1, (performance.now() - grow.t0) / DUR);
    const e = dir > 0 ? 1 - Math.pow(1 - k, 1.6) : k * k * (3 - 2 * k) * 0.25 + k * 0.75; // casi lineal
    grow.w = grow.from + (grow.to - grow.from) * e;
    sendSize(grow.w, grow.h);
    if (k < 1) grow.raf = requestAnimationFrame(step);
    else { grow.raf = 0; if (st.mode === 'stroll') { st.facing = 1; setMode('idle'); } }
  };
  grow.raf = requestAnimationFrame(step);
}
// el bocadillo queda fijo arriba (no salta al crecer el texto); solo la cola se ajusta para apuntar a su cabeza
function placeTail() {
  const ph = panel.offsetHeight, headY = 76, top = 4;
  const v = Math.round(Math.max(8, Math.min(ph - 26, headY - top - 9))) + 'px';
  if (panel.style.getPropertyValue('--tail') !== v) panel.style.setProperty('--tail', v);
}
function stroll(dir, dur) {
  if (['idle', 'look', 'stroll', 'bored', 'hum', 'happy', 'wave'].includes(st.mode) && !st.thinking) {
    st.facing = dir; setMode('stroll', { dir, until: dur });
  }
}
// Wayland: el bocadillo se va descubriendo (o tapando) mientras ella camina
function animateClose(apply) {
  if (!SIDE || panel.classList.contains('hidden')) return apply();
  if (stageWalk()) { setMode('goaway', { after: apply }); return; }
  panel.classList.remove('opening'); panel.classList.add('closing');
  stroll(-1, 1400);
  setTimeout(() => { panel.classList.remove('closing'); apply(); }, 1400);
}
function requestSize() {
  if (sizeQueued) return;
  sizeQueued = true;
  requestAnimationFrame(() => {
    sizeQueued = false;
    const shown = !panel.classList.contains('hidden');
    let w, h;
    if (SIDE) {
      if (shown) placeTail();
      w = shown ? panel.offsetLeft + panel.offsetWidth + 10 : cv.width;
      h = cv.height; // altura fija: así puede vivir pegada al borde inferior de la pantalla
      sendSize(w, h); // en Wayland: un único cambio de tamaño (la animación va dentro de la ventana)
      return;
    } else {
      w = shown ? 320 : cv.width;
      h = shown ? parseInt(panel.style.bottom, 10) + panel.offsetHeight + 24 : cv.height - 2 * S;
    }
    animateWidth(w, h);
  });
}
if (window.ResizeObserver) new ResizeObserver(() => requestSize()).observe(panel);

// ---------- bocadillo y barra ----------
function refreshPanel() {
  const show = !msg.classList.contains('hidden') || !bar.classList.contains('hidden');
  const wasHidden = panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !show);
  if (show && wasHidden && stageWalk()) {
    // ella camina hacia la izquierda y el bocadillo entra pegado a su lado
    panelExtra = 0; placeTail(); setCharX(charX);
    if (charX > 1) setMode('gohome', {});
    requestSize();
    return;
  }
  if (!show && !wasHidden && stageWalk() && charX < HOME_RIGHT() - 1 && !['goaway'].includes(st.mode)) setMode('goaway', {});
  if (SIDE && show && wasHidden && !stageWalk()) {
    panel.classList.remove('closing'); panel.classList.add('opening');
    stroll(1, 900);
    setTimeout(() => panel.classList.remove('opening'), 900);
  }
  requestSize();
}
function setBar(v, persist = true) {
  if (!v && SIDE && msg.classList.contains('hidden') && !bar.classList.contains('hidden')) {
    ui.barVisible = false; if (persist) api.setUi({ barVisible: false });
    return animateClose(() => { bar.classList.add('hidden'); refreshPanel(); });
  }
  ui.barVisible = v;
  bar.classList.toggle('hidden', !v);
  refreshPanel();
  if (persist) api.setUi({ barVisible: v });
}
let typer = null, thinkTimer = null;
function showText(text, cls = '', animate = true, onDone = null) {
  clearInterval(thinkTimer); thinkTimer = null;
  cancelAnimationFrame(typer); typer = null;
  msg.classList.remove('hidden');
  textEl.className = cls;
  refreshPanel();
  if (!animate) { textEl.textContent = text; st.talking = false; if (onDone) onDone(); return; }
  textEl.textContent = '';
  st.talking = true;
  let i = 0;
  const step = () => {
    i = Math.min(text.length, i + (text.length > 400 ? 4 : 2));
    textEl.textContent = text.slice(0, i);
    textEl.scrollTop = textEl.scrollHeight;
    if (i < text.length) typer = requestAnimationFrame(step);
    else { st.talking = false; typer = null; if (onDone) onDone(); }
  };
  typer = requestAnimationFrame(step);
  textEl.onclick = () => { if (typer) { cancelAnimationFrame(typer); typer = null; textEl.textContent = text; st.talking = false; if (onDone) onDone(); } };
}
function showThinking() {
  msg.classList.remove('hidden'); textEl.className = 'thinking'; refreshPanel();
  let n = 0; textEl.textContent = '·';
  clearInterval(thinkTimer);
  thinkTimer = setInterval(() => { n = (n + 1) % 3; textEl.textContent = '·'.repeat(n + 1); }, 350);
}
closeBtn.addEventListener('click', () => {
  if (bar.classList.contains('hidden')) animateClose(() => { msg.classList.add('hidden'); refreshPanel(); });
  else { msg.classList.add('hidden'); refreshPanel(); }
  cancelAnimationFrame(typer); st.talking = false;
  api.setUi({ bubbleClosed: true });
  touch();
});

const HELP_MOVE = () => ui.canMove ? '• Arrástrame cogiéndome por la sudadera.\n• Haz clic en mí para mostrar u ocultar esta barra.' : '• Arrástrame por el cuerpo para moverme.\n• Haz clic en mi cabeza para mostrar u ocultar esta barra.';
const HELP_TXT = () => 'Cosas que puedo hacer:\n' + HELP_MOVE() + '\n• Acaríciame la cabeza moviendo el ratón de lado a lado.\n• Clic derecho (en la cabeza): menú (ver toda la conversación, borrarla, etc.).' + (ui.canMove ? '\n• Ctrl+Shift+Espacio: escribirme desde cualquier sitio.' : '') + '\n\nComandos: /borrar · /proveedor · /key · /personalizado · /cumple · /fiesta · /ayuda';

const JOKE_RE = /chiste|broma|hazme re[ií]r|algo gracioso|cu[eé]ntame (uno|algo) (gracioso|divertido)|adivinanza|\bjoke|\bfunny|\bpun\b/i;
const LAUGH_RE = /\b(ja){2,}|\bje(je)+|\bji(ji)+|😂|🤣|😆|\bxd\b|\bhaha/i;

// --- respuesta en streaming (Ollama): el texto aparece según se genera ---
const stream = { on: false, text: '' };
api.on('chunk', (piece) => {
  if (!stream.on) {
    stream.on = true; stream.text = '';
    clearInterval(thinkTimer); thinkTimer = null; cancelAnimationFrame(typer); typer = null;
    st.thinking = false; st.talking = true;
    msg.classList.remove('hidden'); textEl.className = ''; refreshPanel();
  }
  stream.text += piece;
  textEl.textContent = stream.text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
  textEl.scrollTop = textEl.scrollHeight;
});
input.addEventListener('focus', () => api.warm && api.warm());

bar.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text || ui.busy) return;
  input.value = '';
  touch();

  if (!ui.ready && text.startsWith('/')) return command(text);
  if (!ui.ready) {
    // estamos esperando una clave
    const r = await api.setKey(text);
    if (r && r.ok) {
      ui.ready = true; ui.provider = r.provider;
      input.placeholder = 'Pregúntame algo…';
      setMode('happy');
      showText(`¡Guardada! Ya funciono con ${r.provider.name}. Pregúntame lo que quieras ✨`);
    } else {
      setMode('confused');
      showText('Mmm, eso no parece una clave válida.\n' + ((ui.provider && ui.provider.keyHint) || ''));
    }
    return;
  }

  if (text.startsWith('/')) return command(text);

  ui.busy = true; input.disabled = true; sendBtn.disabled = true;
  stream.on = false; stream.text = '';
  st.thinking = true; st.thinkStyle = Math.random() < 0.5 ? 'laptop' : 'chin'; setMode('idle');
  showThinking();
  api.setUi({ bubbleClosed: false });
  let r;
  try { r = await api.send(text); } catch (err) { r = { error: String(err && err.message || err) }; }
  st.thinking = false; ui.busy = false; input.disabled = false; sendBtn.disabled = false;
  input.focus({ preventScroll: true });
  if (r.error) { stream.on = false; setMode('sad'); showText('Uy… ' + r.error, 'error'); input.value = text; }
  else {
    ui.lastReply = r.reply;
    // ¿le has pedido un chiste? → cuando termine de contarlo, se ríe de su propio chiste
    const joke = JOKE_RE.test(text) || LAUGH_RE.test(r.reply);
    const after = () => {
      if (joke) setTimeout(() => { if (!st.thinking && !ui.busy) setMode('laugh', { long: true }); }, 450);
      else if (/!\s*$/.test(r.reply) && r.reply.length < 120) setMode('happy');
    };
    if (stream.on) { textEl.textContent = r.reply; st.talking = false; stream.on = false; after(); }
    else showText(r.reply, '', true, after);
  }
});

async function command(text) {
  const c = text.slice(1).split(/\s+/)[0].toLowerCase();
  if (c === 'borrar' || c === 'clear') {
    const ok = await api.clearConversation();
    if (ok) { ui.lastReply = ''; setMode('stretch'); showText('Conversación borrada. ¡Borrón y cuenta nueva!'); }
  } else if (c === 'key' || c === 'clave') {
    if (ui.provider && ui.provider.needsKey) { await api.resetKey(); ui.ready = false; askForKey(); }
    else showText('Este proveedor no necesita clave.');
  } else if (c === 'personalizado' || c === 'custom') {
    const [, url, model, key] = text.trim().split(/\s+/);
    if (!url || !model || !/^https?:\/\//.test(url)) { showText(CUSTOM_HELP); return; }
    const info = await api.setCustom({ url, model, key });
    ui.provider = info; ui.ready = true; input.placeholder = 'Pregúntame algo…';
    setMode('happy'); showText(`¡Listo! Ahora uso ${model} en ${url.replace(/^https?:\/\//, '')}.`);
  } else if (c === 'fiesta' || c === 'disfraz') {
    const arg = (text.trim().split(/\s+/)[1] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (arg === 'auto' || arg === '') { forcedSeason = null; seasonCache.key = ''; const se = currentSeason(); showText(se ? `Hoy toca: ${se.name} 🎉` : 'Hoy no hay ninguna fiesta especial. Prueba: /fiesta halloween'); }
    else if (SEASONS[arg] || arg === 'ninguna') { forcedSeason = arg; setMode('twirl'); showText(arg === 'ninguna' ? 'Sin disfraz.' : `¡Disfraz de ${SEASONS[arg].name}! (vuelve a la normalidad con /fiesta auto)`); }
    else showText('Fiestas: ' + Object.keys(SEASONS).join(', ') + ', ninguna, auto');
  } else if (c === 'cumple' || c === 'cumpleanos') {
    const arg = (text.trim().split(/\s+/)[1] || '');
    const mm = arg.match(/^(\d{1,2})[\/-](\d{1,2})$/);
    if (!mm) { showText(ui.birthday ? `Tu cumpleaños es el ${ui.birthday}. Para cambiarlo: /cumple DD-MM` : 'Dime tu cumpleaños así: /cumple 25-12'); return; }
    ui.birthday = mm[1].padStart(2, '0') + '-' + mm[2].padStart(2, '0'); seasonCache.key = '';
    api.setUi({ birthday: ui.birthday }); setMode('happy');
    showText(`¡Apuntado! El ${ui.birthday} me pondré de fiesta 🎂`);
  } else if (c === 'proveedor' || c === 'ia') {
    askProvider(false);
  } else if (c === 'ayuda' || c === 'help') {
    showText(HELP_TXT());
  } else {
    setMode('confused'); showText('No conozco ese comando. Prueba /ayuda');
  }
}

// --- elegir proveedor de IA ---
const CHOICES = [
  { group: 'Gratis' },
  { id: 'gemini', label: 'Gemini', sub: 'clave de Google' },
  { id: 'groq', label: 'Groq', sub: 'muy rápido' },
  { id: 'openrouter', label: 'OpenRouter', sub: 'muchos modelos gratis' },
  { id: 'cerebras', label: 'Cerebras', sub: 'rapidísimo' },
  { id: 'mistral', label: 'Mistral', sub: 'europeo' },
  { id: 'ollama', label: 'Ollama', sub: 'en tu PC, sin límites' },
  { id: 'lmstudio', label: 'LM Studio', sub: 'en tu PC' },
  { group: 'De pago' },
  { id: 'anthropic', label: 'Claude', sub: 'Anthropic' },
  { id: 'openai', label: 'ChatGPT', sub: 'OpenAI' },
  { id: 'deepseek', label: 'DeepSeek', sub: 'muy barato' },
  { group: 'Otro' },
  { id: 'custom', label: 'Otro servicio', sub: 'compatible con OpenAI' },
];
function askProvider(first = true) {
  setBar(true);
  showText(first ? '¡Hola! Soy Iya-chan 👋 ¿Con qué IA funciono?' : '¿Con qué IA quieres que funcione?', '', false);
  const box = document.createElement('div');
  box.className = 'choices';
  CHOICES.forEach((c) => {
    if (c.group) { const h = document.createElement('div'); h.className = 'group'; h.textContent = c.group; box.appendChild(h); return; }
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<b></b><small></small>`;
    b.querySelector('b').textContent = c.label;
    b.querySelector('small').textContent = c.sub;
    if (ui.provider && ui.provider.id === c.id) b.classList.add('current');
    b.onclick = () => chooseProvider(c.id);
    box.appendChild(b);
  });
  textEl.appendChild(box);
}
const CUSTOM_HELP = 'Para usar otro servicio compatible con OpenAI, escribe:\n/personalizado DIRECCIÓN MODELO CLAVE\n\nPor ejemplo:\n/personalizado https://api.ejemplo.com/v1 mi-modelo sk-123\n(la clave es opcional)';
async function chooseProvider(id) {
  touch();
  if (id === 'custom') {
    const info = await api.setProvider('custom');
    ui.provider = info; ui.ready = false;
    showText(CUSTOM_HELP, '', false); input.placeholder = '/personalizado …'; input.focus({ preventScroll: true });
    return;
  }
  const info = await api.setProvider(id);
  if (!info) return;
  ui.provider = info;
  if (info.needsKey && !info.hasKey) { ui.ready = false; askForKey(); return; }
  if (id === 'ollama') {
    const o = await api.checkOllama();
    ui.ready = true; input.placeholder = 'Pregúntame algo…';
    if (!o.running) { setMode('confused'); showText(`Elegido Ollama. Aún no lo veo funcionando:\n1. Instálalo desde ollama.com y ábrelo.\n2. En una terminal: ollama pull ${o.model}\nLuego escríbeme y ya está.`); return; }
    if (!o.hasModel) { setMode('confused'); showText(`Ollama está en marcha, pero falta mi modelo. En una terminal escribe:\nollama pull ${o.model}`); return; }
  }
  ui.ready = true; input.placeholder = 'Pregúntame algo…';
  setMode('happy'); showText(`¡Listo! Ahora funciono con ${info.name}. ¿Qué quieres saber?`);
  input.focus({ preventScroll: true });
  if (ui.suggestKeepAbove) { ui.suggestKeepAbove = false; setTimeout(offerKdeRule, 3500); }
}
function askForKey() {
  setBar(true);
  const p = ui.provider;
  showText(`Para usar ${p.name} necesito una clave.\n${p.keyHint}\nPégala aquí abajo y la guardo solo en tu ordenador.`);
  input.placeholder = 'Pega tu clave…';
  setTimeout(() => input.focus({ preventScroll: true }), 50);
}

function themeNow(t) {
  try { applyTheme(t); console.log('tema aplicado: pelo ' + PAL.H + ', sudadera ' + PAL.C); }
  catch (e) { console.log('error aplicando tema: ' + e.message); }
}
api.on('theme', themeNow);

function offerKdeRule() {
  setBar(true);
  showText('En KDE no puedo ponerme siempre encima ni empezar en la esquina yo sola. ¿Creo una regla de KDE? (Se quita en Preferencias → Reglas de ventanas.)', '', false);
  const box = document.createElement('div'); box.className = 'choices';
  const mk = (label, sub, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<b></b><small></small>'; b.querySelector('b').textContent = label; b.querySelector('small').textContent = sub; b.onclick = fn; box.appendChild(b); };
  mk('Sí, siempre encima', 'crea la regla', async () => {
    const r = await api.kdeKeepAbove();
    if (r && r.ok) { setMode('happy'); showText('¡Hecho! Ciérrame y vuelve a abrirme: apareceré en la esquina de abajo y siempre por delante.'); }
    else { setMode('sad'); showText('No he podido crear la regla: ' + ((r && r.error) || 'error desconocido')); }
  });
  mk('Ahora no', 'puedes hacerlo luego con clic derecho', () => { api.kdeRuleDeclined(); msg.classList.add('hidden'); refreshPanel(); });
  textEl.appendChild(box);
}

api.on('menu', async (action) => {
  touch();
  if (action === 'toggle-bar') { setBar(!ui.barVisible); if (ui.barVisible) input.focus({ preventScroll: true }); }
  else if (action === 'show-last') { const s = await api.getState(); showText(s.last || 'Todavía no hemos hablado de nada.', '', false); api.setUi({ bubbleClosed: false }); }
  else if (action === 'cleared') { ui.lastReply = ''; msg.classList.add('hidden'); refreshPanel(); setMode('stretch'); }
  else if (action === 'key-reset') { ui.ready = false; askForKey(); }
  else if (action.startsWith('provider:')) { chooseProvider(action.slice(9)); }
  else if (action.startsWith('model:')) { setMode('happy'); showText('Vale, ahora uso el modelo ' + action.slice(6) + '. La primera respuesta tardará un poquito mientras lo cargo.'); }
  else if (action === 'focus-input') { setBar(true); input.focus({ preventScroll: true }); setMode('wave'); }
  else if (action === 'help') { showText(HELP_TXT()); }
  else if (action === 'kde-rule') { offerKdeRule(); }
  else if (action === 'corner-changed') { showText('Hecho. La próxima vez que me abras apareceré en esa esquina.'); }
  else if (action === 'fixed-on') { ui.fixedWindow = true; }
  else if (action === 'fixed-off') { ui.fixedWindow = false; setCharX(0); lastSize = ''; requestSize(); }
});

// ---------- arranque ----------
(async function init() {
  if (api.getTheme) api.getTheme().then(themeNow).catch((e) => console.log('error pidiendo tema: ' + e.message));
  const s = await api.getState();
  ui.ready = s.ready; ui.provider = s.provider; ui.canMove = s.canMove !== false; ui.birthday = s.birthday || null; ui.fixedWindow = !!s.fixedWindow;
  ui.suggestKeepAbove = !!s.suggestKeepAbove;
  if (!ui.canMove) { setupLayout(true); setupWindowManagerDrag(); cv.style.cursor = 'pointer'; if (ui.fixedWindow) setCharX(HOME_RIGHT()); }
  setBar(s.barVisible !== false, false);
  if (!s.provider) askProvider(true);
  else if (!s.ready) askForKey();
  else {
    input.placeholder = 'Pregúntame algo…';
    if (s.suggestKeepAbove) { ui.suggestKeepAbove = false; offerKdeRule(); }
    else if (s.last && !s.bubbleClosed) showText(s.last, '', false);
  }
  // con la ventana fija, si arranca con el bocadillo abierto entra caminando con él
  if (stageWalk() && !panel.classList.contains('hidden') && charX > 1) setMode('gohome', {});
  else setMode('wave');
  requestSize();
  requestAnimationFrame(frame);
})();

// ---------- simulador para probar en un navegador normal ----------
function mockApi() {
  const handlers = {};
  const fresh = location.hash === '#nuevo';
  return {
    dragStart() {}, dragEnd() { setTimeout(() => handlers.landed && handlers.landed({ speed: 20 }), 300); },
    setIgnore() {}, moveBy: async () => ({ edge: false }), contextMenu() {},
    setUi() {}, resetKey: async () => true, clearConversation: async () => true,
    setKey: async (k) => (k.startsWith('AIza') ? { ok: true, provider: { name: 'Google Gemini' } } : { ok: false }),
    setProvider: async (id) => ({ id, name: id, needsKey: id !== 'ollama', hasKey: false, keyHint: 'Consíguela gratis en aistudio.google.com.' }),
    setCustom: async (c) => ({ id: 'custom', name: 'Otro', needsKey: false, hasKey: true }),
    kdeKeepAbove: async () => ({ ok: true, reloaded: true }), kdeRuleDeclined() {},
    checkOllama: async () => ({ running: false, model: 'gemma3:4b' }),
    getTheme: async () => (location.hash.startsWith('#tema=') ? JSON.parse(decodeURIComponent(location.hash.slice(6))) : null),
    getState: async () => (location.hash === '#wayland' ? { canMove: false, fixedWindow: true, suggestKeepAbove: true, ready: true, provider: { name: 'Ollama' }, barVisible: true }
      : fresh ? { ready: false, provider: null, barVisible: true }
      : { ready: true, provider: { name: 'Gemini' }, barVisible: true, last: 'Hola, soy Iya-chan. ¡Estoy en tu escritorio!', bubbleClosed: false }),
    warm() {}, resize(w, h) { document.title = 'size ' + w + 'x' + h; },
    send: (t) => new Promise((res) => setTimeout(() => res({ reply: 'Respuesta de prueba a: ' + t }), 1200)),
    on(ch, fn) { handlers[ch] = fn; if (ch === 'theme' && location.hash.startsWith('#tema=')) setTimeout(() => fn(JSON.parse(decodeURIComponent(location.hash.slice(6)))), 50); },
  };
}
window.__pet = { st, setMode, api, ui, showText };
})();
