// pet.js — Iya-chan: comportamiento, animaciones, bocadillo y chat
(function () {
const { PixBuf, drawCharacter, BW, BH, OX, OY, PIVOT, glyph, bubbleFx, PAL } = window.Sprite;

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

const ctx = cv.getContext('2d');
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

function setMode(m, data = {}) { st.mode = m; st.t0 = performance.now(); st.data = data; }
function touch() {
  st.lastInteract = performance.now();
  if (st.mode === 'sleep') { setMode('wake'); }
}
function rand(a, b) { return a + Math.random() * (b - a); }
function spawn(g, x, y, vx = 0, vy = -0.03, life = 1200) {
  st.particles.push({ g, x, y, vx, vy, life, born: performance.now() });
}
const HEAD_X = OX + 20, HEAD_TOP = OY + 1;

// ---------- pose por modo ----------
function computePose(t, T) {
  const p = {
    hx: 0, hy: (Math.sin(T / 650) > 0.35 ? 1 : 0), bx: 0, by: 0,
    eyes: 'open', mouth: 'smile', arms: ['down', 'down'], legs: 'stand',
    ahoge: Math.sin(T / 420) * 1.3, hairSway: 0, lookX: 0, lookY: 0, t: T,
  };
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
      if (!st.walkBusy) {
        st.walkBusy = true;
        api.moveBy(st.data.dir * 2).then((r) => { st.walkBusy = false; if (r && r.edge && st.mode === 'walk') setMode('idle'); }).catch(() => { st.walkBusy = false; });
      }
      if (t > st.data.dur) setMode('idle');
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
      p.eyes = 'closed'; p.mouth = 'o'; p.hy = 1 + (Math.sin(T / 1300) > 0 ? 1 : 0); p.ahoge = -1.5 + Math.sin(T / 1300);
      { const h = new Date().getHours(); p.nightcap = h >= 22 || h < 8; }
      if (T > (st.data.nextZ || 0)) { spawn(Math.random() < 0.5 ? 'Z' : 'z', HEAD_X + 9, HEAD_TOP + 6, 0.006, -0.009, 2200); st.data.nextZ = T + 1100; }
      const cyc = (T % 3400) / 3400; // burbujita de la nariz
      st.data.bubble = cyc < 0.85 ? Math.floor(cyc / 0.85 * 4) : -1;
      break;
    }
    case 'wake':
      p.eyes = 'wide'; p.mouth = 'o'; p.hy = -1;
      if (t < 20) spawn('bang', HEAD_X + 10, HEAD_TOP - 6, 0, -0.01, 650);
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
      if (t > 1900) setMode('idle');
      break;
    case 'sit':
      p.by = 9; p.legs = 'sit'; p.legSwing = T / 280;
      if (!st.data.look || T > st.data.look.until) st.data.look = { x: [-1, 0, 0, 1][Math.floor(rand(0, 4))], until: T + rand(1200, 3000) };
      p.lookX = st.data.look.x;
      if (t > st.data.dur) setMode('happy');
      break;
    case 'tea': {
      const ph = t % 2800, sip = ph > 1800;
      p.prop = 'mug'; p.arms = sip ? ['down', 'hold'] : ['hold', 'hold'];
      if (sip) { p.holdDY = -7; p.propDY = -7; p.eyes = 'closed'; p.blush = true; p.mouth = 'smile'; }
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
  st.particles = st.particles.filter((q) => T - q.born < q.life);
  for (const q of st.particles) {
    const a = T - q.born;
    glyph(fx, q.g, q.x + q.vx * a, q.y + q.vy * a);
  }
  if (st.mode === 'dizzy') {
    for (let i = 0; i < 3; i++) {
      const ang = T / 260 + i * Math.PI * 2 / 3;
      glyph(fx, 'star', HEAD_X - 2 + Math.cos(ang) * 11, HEAD_TOP - 6 + Math.sin(ang) * 2.5);
    }
  }
  if (st.mode === 'sleep' && st.data.bubble >= 0) {
    bubbleFx(fx, HEAD_X + 2 + st.data.bubble, OY + 19 + Math.floor(st.data.bubble / 2), st.data.bubble);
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

// ---------- bucle de animación ----------
let hopY = 0;
function frame(T) {
  const t = T - st.t0;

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
  else if (st.mode === 'dance') hopY = -Math.abs(Math.sin(t / 320 * Math.PI)) * 6;
  else if (st.mode === 'twirl') hopY = t < 960 ? -Math.sin(t / 960 * Math.PI) * 14 : 0;
  else if (st.mode === 'wake') hopY = -Math.max(0, Math.sin(Math.min(1, t / 300) * Math.PI)) * 8;
  else hopY = 0;

  // comportamiento automático
  idleBrain(T);

  buf.clear();
  drawCharacter(buf, computePose(t, T));
  drawFx(T);
  blit(buf, lctx); blit(fx, fctx);

  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.imageSmoothingEnabled = false;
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
  if (idleFor > 150000) { setMode('sleep'); return; }
  if (T < st.nextAction) return;
  st.nextAction = T + rand(5000, 13000);
  const typing = document.activeElement === input && input.value.length > 0;
  const quiet = typing || st.talking;
  const opts = [
    ['walk', ui.canMove && !quiet ? 14 : 0], ['look', 10], ['stretch', 6], ['hum', 7], ['wave', 4],
    ['dance', quiet ? 0 : 6], ['sneeze', 3], ['sit', 9], ['tea', 7], ['snack', 5], ['read', 7],
    ['game', 6], ['gum', 4], ['twirl', quiet ? 0 : 3], ['bored', idleFor > 40000 ? 8 : 0], ['nothing', 14],
  ];
  let total = opts.reduce((s, o) => s + o[1], 0), x = Math.random() * total, pick = 'nothing';
  for (const [k, w] of opts) { if ((x -= w) < 0) { pick = k; break; } }
  if (pick === 'walk') { const dir = Math.random() < 0.5 ? -1 : 1; st.facing = dir; setMode('walk', { dir, dur: rand(1200, 3200) }); }
  else if (pick === 'sit') setMode('sit', { dur: rand(7000, 14000) });
  else if (pick !== 'nothing') setMode(pick);
  // si no, se queda quieta respirando
}

// ---------- ratón: atravesar zonas transparentes ----------
let ignoring = null;
function opaqueAt(clientX, clientY) {
  const r = cv.getBoundingClientRect();
  let lx = Math.floor((clientX - r.left) / S), ly = Math.floor((clientY - r.top - hopY) / S);
  if (st.facing < 0) lx = BW - 1 - lx;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (buf.get(lx + dx, ly + dy)) return true;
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
  if (st.mode === 'sleep' || st.mode === 'wake') return;
  const T = performance.now();
  clicks.push(T);
  while (clicks.length && T - clicks[0] > 1600) clicks.shift();
  const n = clicks.length;
  if (st.mode === 'angry') { st.data.until = Math.max(st.data.until, (T - st.t0) + 1800); return; } // sigue enfadada
  if (n >= 6) { setMode('angry', { until: 2800 }); st.facing = 1; clicks.length = 0; return; }
  if (n >= 3) { if (st.mode !== 'scared') setMode('scared'); return; }
  if (n === 2) { setMode('happy'); return; } // el segundo clic seguido no vuelve a tocar la barra
  setMode('happy');
  spawn('heart', HEAD_X + 6, HEAD_TOP - 4, 0.01, -0.04, 900);
  setBar(!ui.barVisible);
  if (ui.barVisible) setTimeout(() => input.focus(), 30);
}

// ---------- Wayland: zona para arrastrar con el gestor de ventanas ----------
function setupWindowManagerDrag() {
  const g = document.createElement('div');
  g.id = 'grab';
  g.title = 'Arrástrame por aquí';
  const top = (OY + 22) * S, bottom = (BH - (OY + 57)) * S;
  Object.assign(g.style, {
    position: 'absolute', left: '50%', transform: 'translateX(-50%)', width: (24 * S) + 'px',
    bottom: (bottom - 2 * S) + 'px', height: ((OY + 57) * S - top) + 'px',
    webkitAppRegion: 'drag', cursor: 'grab', zIndex: 1,
  });
  document.getElementById('stage').appendChild(g);
}

// ---------- bocadillo y barra ----------
function refreshPanel() {
  const show = !msg.classList.contains('hidden') || !bar.classList.contains('hidden');
  panel.classList.toggle('hidden', !show);
}
function setBar(v, persist = true) {
  ui.barVisible = v;
  bar.classList.toggle('hidden', !v);
  refreshPanel();
  if (persist) api.setUi({ barVisible: v });
}
let typer = null, thinkTimer = null;
function showText(text, cls = '', animate = true) {
  clearInterval(thinkTimer); thinkTimer = null;
  cancelAnimationFrame(typer); typer = null;
  msg.classList.remove('hidden');
  textEl.className = cls;
  refreshPanel();
  if (!animate) { textEl.textContent = text; st.talking = false; return; }
  textEl.textContent = '';
  st.talking = true;
  let i = 0;
  const step = () => {
    i = Math.min(text.length, i + (text.length > 400 ? 4 : 2));
    textEl.textContent = text.slice(0, i);
    textEl.scrollTop = textEl.scrollHeight;
    if (i < text.length) typer = requestAnimationFrame(step);
    else { st.talking = false; typer = null; }
  };
  typer = requestAnimationFrame(step);
  textEl.onclick = () => { if (typer) { cancelAnimationFrame(typer); typer = null; textEl.textContent = text; st.talking = false; } };
}
function showThinking() {
  msg.classList.remove('hidden'); textEl.className = 'thinking'; refreshPanel();
  let n = 0; textEl.textContent = '·';
  clearInterval(thinkTimer);
  thinkTimer = setInterval(() => { n = (n + 1) % 3; textEl.textContent = '·'.repeat(n + 1); }, 350);
}
closeBtn.addEventListener('click', () => {
  msg.classList.add('hidden'); refreshPanel();
  cancelAnimationFrame(typer); st.talking = false;
  api.setUi({ bubbleClosed: true });
  touch();
});

const HELP_MOVE = () => ui.canMove ? '• Arrástrame cogiéndome por la sudadera.\n• Haz clic en mí para mostrar u ocultar esta barra.' : '• Arrástrame por el cuerpo para moverme.\n• Haz clic en mi cabeza para mostrar u ocultar esta barra.';
const HELP_TXT = () => 'Cosas que puedo hacer:\n' + HELP_MOVE() + '\n• Acaríciame la cabeza moviendo el ratón de lado a lado.\n• Clic derecho (en la cabeza): menú (ver toda la conversación, borrarla, etc.).' + (ui.canMove ? '\n• Ctrl+Shift+Espacio: escribirme desde cualquier sitio.' : '') + '\n\nComandos: /borrar · /proveedor · /key · /ayuda';

bar.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text || ui.busy) return;
  input.value = '';
  touch();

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
  st.thinking = true; st.thinkStyle = Math.random() < 0.5 ? 'laptop' : 'chin'; setMode('idle');
  showThinking();
  api.setUi({ bubbleClosed: false });
  let r;
  try { r = await api.send(text); } catch (err) { r = { error: String(err && err.message || err) }; }
  st.thinking = false; ui.busy = false; input.disabled = false; sendBtn.disabled = false;
  input.focus();
  if (r.error) { setMode('sad'); showText('Uy… ' + r.error, 'error'); input.value = text; }
  else {
    ui.lastReply = r.reply; showText(r.reply);
    if (/\b(ja){2,}|jeje|jiji|😂|🤣|\bxd\b|haha/i.test(r.reply)) setMode('laugh');
    else if (/!\s*$/.test(r.reply) && r.reply.length < 120) setMode('happy');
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
  { id: 'gemini', label: 'Gemini', sub: 'gratis · clave de Google' },
  { id: 'ollama', label: 'Ollama', sub: 'gratis e ilimitado · en tu PC' },
  { id: 'groq', label: 'Groq', sub: 'gratis · muy rápido' },
  { id: 'anthropic', label: 'Claude de verdad', sub: 'API de Anthropic · de pago' },
];
function askProvider(first = true) {
  setBar(true);
  showText(first
    ? '¡Hola! Soy Iya-chan 👋 ¿Con qué IA funciono?'
    : '¿Con qué IA quieres que funcione?', '', false);
  const box = document.createElement('div');
  box.className = 'choices';
  CHOICES.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<b></b><small></small>`;
    b.querySelector('b').textContent = c.label;
    b.querySelector('small').textContent = c.sub;
    b.onclick = () => chooseProvider(c.id);
    box.appendChild(b);
  });
  textEl.appendChild(box);
}
async function chooseProvider(id) {
  touch();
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
  input.focus();
  if (ui.suggestKeepAbove) { ui.suggestKeepAbove = false; setTimeout(offerKdeRule, 3500); }
}
function askForKey() {
  setBar(true);
  const p = ui.provider;
  showText(`Para usar ${p.name} necesito una clave.\n${p.keyHint}\nPégala aquí abajo y la guardo solo en tu ordenador.`);
  input.placeholder = 'Pega tu clave…';
  setTimeout(() => input.focus(), 50);
}

function themeNow(t) {
  try { applyTheme(t); console.log('tema aplicado: pelo ' + PAL.H + ', sudadera ' + PAL.C); }
  catch (e) { console.log('error aplicando tema: ' + e.message); }
}
api.on('theme', themeNow);

function offerKdeRule() {
  setBar(true);
  showText('Una cosa: en tu escritorio (KDE con Wayland) no puedo quedarme siempre encima de las ventanas yo sola. ¿Creo una regla de KDE para eso? Solo afecta a mi ventana y puedes quitarla en Preferencias del sistema → Gestión de ventanas → Reglas de ventanas.', '', false);
  const box = document.createElement('div'); box.className = 'choices';
  const mk = (label, sub, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<b></b><small></small>'; b.querySelector('b').textContent = label; b.querySelector('small').textContent = sub; b.onclick = fn; box.appendChild(b); };
  mk('Sí, siempre encima', 'crea la regla', async () => {
    const r = await api.kdeKeepAbove();
    if (r && r.ok) { setMode('happy'); showText(r.reloaded ? '¡Hecho! Ya me quedo siempre por delante. Si no lo notas, ciérrame y vuelve a abrirme.' : 'Regla creada. Ciérrame y vuelve a abrirme para que KDE la aplique.'); }
    else { setMode('sad'); showText('No he podido crear la regla: ' + ((r && r.error) || 'error desconocido')); }
  });
  mk('Ahora no', 'puedes hacerlo luego con clic derecho', () => { api.kdeRuleDeclined(); msg.classList.add('hidden'); refreshPanel(); });
  textEl.appendChild(box);
}

api.on('menu', async (action) => {
  touch();
  if (action === 'toggle-bar') { setBar(!ui.barVisible); if (ui.barVisible) input.focus(); }
  else if (action === 'show-last') { const s = await api.getState(); showText(s.last || 'Todavía no hemos hablado de nada.', '', false); api.setUi({ bubbleClosed: false }); }
  else if (action === 'cleared') { ui.lastReply = ''; msg.classList.add('hidden'); refreshPanel(); setMode('stretch'); }
  else if (action === 'key-reset') { ui.ready = false; askForKey(); }
  else if (action.startsWith('provider:')) { chooseProvider(action.slice(9)); }
  else if (action === 'focus-input') { setBar(true); input.focus(); setMode('wave'); }
  else if (action === 'help') { showText(HELP_TXT()); }
  else if (action === 'kde-rule') { offerKdeRule(); }
});

// ---------- arranque ----------
(async function init() {
  if (api.getTheme) api.getTheme().then(themeNow).catch((e) => console.log('error pidiendo tema: ' + e.message));
  const s = await api.getState();
  ui.ready = s.ready; ui.provider = s.provider; ui.canMove = s.canMove !== false;
  ui.suggestKeepAbove = !!s.suggestKeepAbove;
  if (!ui.canMove) { setupWindowManagerDrag(); cv.style.cursor = 'pointer'; }
  setBar(s.barVisible !== false, false);
  if (!s.provider) askProvider(true);
  else if (!s.ready) askForKey();
  else {
    input.placeholder = 'Pregúntame algo…';
    if (s.suggestKeepAbove) { ui.suggestKeepAbove = false; offerKdeRule(); }
    else if (s.last && !s.bubbleClosed) showText(s.last, '', false);
  }
  setMode('wave');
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
    kdeKeepAbove: async () => ({ ok: true, reloaded: true }), kdeRuleDeclined() {},
    checkOllama: async () => ({ running: false, model: 'gemma3:4b' }),
    getTheme: async () => (location.hash.startsWith('#tema=') ? JSON.parse(decodeURIComponent(location.hash.slice(6))) : null),
    getState: async () => (location.hash === '#wayland' ? { canMove: false, suggestKeepAbove: true, ready: true, provider: { name: 'Ollama' }, barVisible: true }
      : fresh ? { ready: false, provider: null, barVisible: true }
      : { ready: true, provider: { name: 'Gemini' }, barVisible: true, last: 'Hola, soy Iya-chan. ¡Estoy en tu escritorio!', bubbleClosed: false }),
    send: (t) => new Promise((res) => setTimeout(() => res({ reply: 'Respuesta de prueba a: ' + t }), 1200)),
    on(ch, fn) { handlers[ch] = fn; if (ch === 'theme' && location.hash.startsWith('#tema=')) setTimeout(() => fn(JSON.parse(decodeURIComponent(location.hash.slice(6)))), 50); },
  };
}
window.__pet = { st, setMode, api, ui, showText };
})();
