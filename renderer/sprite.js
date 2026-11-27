(function () {
// sprite.js — Iya-chan dibujada pixel a pixel (sin imágenes externas).
// Todo se pinta en un buffer de baja resolución y luego se escala con "nearest neighbour".

const PAL = {
  K: '#3a2420', // contorno
  H: '#c8643f', // pelo
  h: '#8f3f27', // pelo sombra
  L: '#ee9c74', // pelo brillo
  S: '#ffe4d1', // piel
  s: '#f0bea2', // piel sombra
  W: '#fffaf3', // blanco
  C: '#f4ebdf', // sudadera
  c: '#d8c6b2', // sudadera sombra
  O: '#d97757', // naranja
  o: '#a24f36', // naranja oscuro
  B: '#5b3a33', // falda
  b: '#3f2823', // falda sombra
  D: '#3b2c36', // medias
  d: '#271c24', // medias sombra
  E: '#5a2a1e', // ojo oscuro
  e: '#c8703a', // ojo medio
  y: '#f2b46a', // ojo claro
  Y: '#ffd27a', // amarillo
  P: '#f59a9a', // rubor
  M: '#b5483a', // boca
  U: '#9fd6ff', // azul (sudor / burbuja)
  u: '#5a9fd6',
  R: '#ff6b8a', // corazón
  N: '#1f2a24', // alga del onigiri
  G: '#4a4a55', // gris portátil
  g: '#6b6b78',
  Q: '#ff9ccf', // chicle
  q: '#e0609f',
  T: '#cfd6dd', // vapor
  X: '#e0242f', // venita de enfado
  V: '#d62828', // gorro de Papá Noel
  F: '#5fbf4a', // hojas
  f: '#2f7d32',
  A: '#8a5a3c', // maceta / madera
  a: '#5e3b26',
  I: '#7a7f8c', // gato gris
  i: '#4c505b',
  k: '#241a2e', // sombrero de bruja
  J: '#6a35a0', // morado
  j: '#3e1d61',
  n: '#f28c28', // calabaza / llama
  m: '#7d3fc2', // uvas
};

const BW = 64, BH = 78;       // tamaño del buffer
const OX = 12, OY = 18;       // origen del personaje dentro del buffer
const PIVOT = { x: OX + 20, y: OY + 22 }; // cuello de la sudadera (punto de agarre)

class PixBuf {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  clear() { this.d.fill(null); }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[y * this.w + x] = c;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.d[y * this.w + x];
  }
}

// ---------- helpers de dibujo (coordenadas del personaje, con desplazamiento) ----------
function mk(buf, dx, dy) {
  const P = (x, y, c) => buf.set(OX + dx + x, OY + dy + y, PAL[c] || c);
  const R = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c); };
  const E = (cx, cy, rx, ry, c, clip) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / (rx + 0.35), ny = (y - cy) / (ry + 0.35);
        if (nx * nx + ny * ny <= 1 && (!clip || clip(x, y))) P(x, y, c);
      }
  };
  const Ln = (x0, y0, x1, y1, c, t = 1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
      R(x - Math.floor((t - 1) / 2), y - Math.floor((t - 1) / 2), t, t, c);
    }
  };
  return { P, R, E, Ln };
}

// ---------- partes ----------
function backHair(buf, p) {
  const { R, E, P } = mk(buf, p.hx * 0.5 + p.bx, p.hy + p.by);
  const sway = p.hairSway || 0;
  E(20, 13, 12, 11, 'H');
  for (let y = 13; y <= 38; y++) {
    const k = (y - 13) / 25;
    const hw = Math.round(12 - k * 3);
    const sx = Math.round(sway * k * k * 2);
    R(20 - hw + sx, y, hw * 2 + 1, 1, 'H');
    P(20 - hw + sx, y, 'h'); P(20 + hw + sx, y, 'h');
  }
  // puntas en zigzag
  for (let x = 9; x <= 31; x++) {
    const k = 1, sx = Math.round(sway * k * 2);
    const tip = (x % 4 < 2) ? 2 : 0;
    R(x + sx, 39, 1, tip, 'h');
  }
}

function hood(buf, p) {
  const { R } = mk(buf, p.bx, p.by);
  R(14, 20, 13, 3, 'c');
}

function legs(buf, p) {
  const { R, P } = mk(buf, p.bx, p.by);
  const top = 40;
  if (p.legs === 'dangle') {
    const s = p.legSwing || 0;
    const a = Math.round(Math.sin(s) * 1.2), b = Math.round(Math.sin(s + Math.PI) * 1.2);
    R(16 + a, top, 3, 14, 'D'); P(18 + a, top + 4, 'd');
    R(22 + b, top, 3, 14, 'D'); P(22 + b, top + 4, 'd');
    R(16 + a, top + 14, 3, 3, 'o'); R(16 + a, top + 14, 3, 1, 'O');
    R(22 + b, top + 14, 3, 3, 'o'); R(22 + b, top + 14, 3, 1, 'O');
    return;
  }
  if (p.legs === 'sit') {
    // sentada: piernas cortitas hacia delante, balanceando los pies
    const s = p.legSwing || 0;
    const a = Math.round(Math.sin(s)), b = Math.round(Math.sin(s + Math.PI));
    // cojín (zabuton) en el suelo
    if (!p.noCushion) R(6, 43, 29, 5, 'K'); if (!p.noCushion) { R(7, 44, 27, 3, 'O'); R(7, 46, 27, 1, 'o'); R(8, 44, 25, 1, 'L'); P(6, 43, null); P(34, 43, null); P(6, 47, null); P(34, 47, null); }
    R(15, 41, 3, 3 + a, 'D'); R(17, 41, 1, 3 + a, 'd');
    R(23, 41, 3, 3 + b, 'D'); R(23, 41, 1, 3 + b, 'd');
    R(14, 44 + a, 4, 2, 'o'); R(14, 44 + a, 4, 1, 'O');
    R(23, 44 + b, 4, 2, 'o'); R(23, 44 + b, 4, 1, 'O');
    return;
  }
  if (p.legs === 'spread') {
    // piernas abiertas (saltos de tijera)
    for (let i = 0; i < 13; i++) { const o = Math.round(i / 4); R(16 - o, top + i, 3, 1, 'D'); R(22 + o, top + i, 3, 1, 'D'); }
    R(12, 53, 4, 3, 'o'); R(12, 53, 4, 1, 'O'); R(25, 53, 4, 3, 'o'); R(25, 53, 4, 1, 'O');
    return;
  }
  let lL = 13, lR = 13, sh = 0;
  if (p.legs === 'walkA') { lL = 11; }
  if (p.legs === 'walkB') { lR = 11; }
  if (p.legs === 'squash') { lL = lR = 13 - (p.squash || 0); }
  const yL = 53 - lL, yR = 53 - lR;
  R(16, yL, 3, lL, 'D'); R(18, yL, 1, lL, 'd');
  R(22, yR, 3, lR, 'D'); R(22, yR, 1, lR, 'd');
  // zapatos
  const shoeL = yL + lL, shoeR = yR + lR;
  R(15, shoeL, 4, 3, 'o'); R(15, shoeL, 4, 1, 'O');
  R(22, shoeR, 4, 3, 'o'); R(22, shoeR, 4, 1, 'O');
}

function skirt(buf, p) {
  const { R: R0, P: P0 } = mk(buf, p.bx, p.by);
  const sw = p.costume === 'witch' ? { B: 'k', b: 'j' } : null;
  const R = sw ? (x, y, w, h, c) => R0(x, y, w, h, sw[c] || c) : R0;
  const P = sw ? (x, y, c) => P0(x, y, sw[c] || c) : P0;
  for (let y = 33; y <= 40; y++) {
    const hw = Math.round(7 + (y - 33) * 0.5 + (p.legs === 'dangle' ? (y - 33) * 0.15 : 0));
    R(20 - hw, y, hw * 2 + 1, 1, 'B');
    for (let x = 20 - hw + 2; x < 20 + hw; x += 3) if (y > 34) P(x, y, 'b');
  }
  R(13, 33, 15, 1, 'b');
}

function torso(buf, p) {
  const { R: R0, P: P0 } = mk(buf, p.bx, p.by);
  // disfraz de bruja: la sudadera se vuelve un vestido morado
  const sw = p.costume === 'witch' ? { C: 'J', c: 'j' } : null;
  const R = sw ? (x, y, w, h, c) => R0(x, y, w, h, sw[c] || c) : R0;
  const P = sw ? (x, y, c) => P0(x, y, sw[c] || c) : P0;
  for (let y = 22; y <= 33; y++) {
    const hw = y < 25 ? 5 + (y - 22) : 7;
    R(20 - hw, y, hw * 2 + 1, 1, 'C');
    P(20 + hw, y, 'c');
  }
  // cordones de la sudadera
  R(18, 24, 1, 4, 'O'); R(22, 24, 1, 4, 'O');
  P(18, 28, 'o'); P(22, 28, 'o');
  // bolsillo canguro
  R(16, 30, 9, 1, 'c'); P(16, 31, 'c'); P(24, 31, 'c');
  // lazo del cuello
  R(18, 22, 5, 1, 'O'); P(20, 22, 'o');
  // cuello
  R(19, 20, 3, 2, 's');
}

function arm(buf, p, side, kind) {
  // side: -1 izquierda (del espectador), 1 derecha
  const { R, Ln: Ln0, P } = mk(buf, p.bx, p.by);
  const Ln = p.costume === 'witch' ? (x0, y0, x1, y1, c, t) => Ln0(x0, y0, x1, y1, c === 'C' ? 'J' : c, t) : Ln0;
  const sx = side < 0 ? 12 : 28;       // hombro x
  const mir = (x) => side < 0 ? x : 40 - x;
  const sleeve = (x0, y0, x1, y1) => { Ln(x0, y0, x1, y1, 'K', 5); Ln(x0, y0, x1, y1, 'C', 3); };
  const hand = (x, y) => { R(x - 1, y - 1, 3, 3, 'K'); R(x - 1, y - 1, 3, 2, 'S'); P(x - 1, y, 'S'); P(x, y, 's'); P(x + 1, y, 'S'); R(x - 1, y + 1, 3, 1, 'K'); P(x, y + 1, 's'); };
  const cuff = (x, y) => R(x - 1, y, 3, 1, 'O');

  if (kind === 'down' || kind === 'walk') {
    const off = kind === 'walk' ? Math.round(Math.sin(p.armPhase || 0) * side * 1.3) : 0;
    sleeve(sx, 24, sx + off, 31);
    cuff(sx + off, 31); hand(sx + off, 33);
  } else if (kind === 'wave') {
    const w = Math.round(Math.sin(p.armPhase || 0) * 2);
    const hx = mir(6) + w, hy = 12;
    sleeve(sx, 24, hx, hy + 3);
    cuff(hx, hy + 2); hand(hx, hy);
  } else if (kind === 'held') {
    // patitas encogidas delante del pecho, como un gato
    const hx = mir(16), hy = 28;
    sleeve(sx, 24, mir(15), 27);
    cuff(mir(15), 27); hand(hx, hy + 1);
  } else if (kind === 'hold') {
    // sujetando algo delante del pecho (taza, libro, consola...)
    const dy = Math.round(side < 0 ? (p.holdDYL || 0) : (p.holdDY || 0));
    sleeve(sx, 24, mir(16), 28 + dy);
    cuff(mir(16), 28 + dy); hand(mir(16), 30 + dy);
  } else if (kind === 'think') {
    sleeve(sx, 25, mir(16), 23);
  } else if (kind === 'stretch') {
    const hx = mir(7), hy = -1;
    sleeve(sx, 23, hx, hy + 3);
    cuff(hx, hy + 2); hand(hx, hy);
  } else if (kind === 'flail') {
    const w = Math.round(Math.sin(p.armPhase || 0) * 3);
    const hx = mir(8), hy = 20 + w * side;
    sleeve(sx, 24, hx, hy + 1);
    hand(hx, hy);
  }
}

function thinkHand(buf, p) {
  const { R, P } = mk(buf, p.bx + p.hx, p.by + p.hy);
  R(23, 20, 3, 3, 'K'); R(23, 20, 3, 2, 'S'); P(24, 21, 's');
}

function head(buf, p) {
  const { R, E, P } = mk(buf, p.hx + p.bx, p.hy + p.by);
  // cara
  E(20, 15, 9, 7, 'S');
  R(12, 10, 17, 1, 's'); // sombra bajo el flequillo

  eyes(P, R, p);
  mouth(P, R, p);
  if (p.blush) { R(12, 19, 3, 1, 'P'); R(26, 19, 3, 1, 'P'); }

  // flequillo
  const bottoms = [16, 13, 11, 12, 13, 11, 10, 11, 12, 13, 12, 11, 10, 11, 13, 12, 11, 13, 16];
  for (let i = 0; i < bottoms.length; i++) {
    const x = 11 + i;
    for (let y = 4; y <= bottoms[i]; y++) P(x, y, 'H');
    P(x, bottoms[i], 'h');
  }
  // brillo del pelo
  [14, 15, 16, 21, 22, 23, 24].forEach((x) => P(x, 6, 'L'));
  [15, 22, 23].forEach((x) => P(x, 5, 'L'));

  // mechones laterales
  const sway = p.hairSway || 0;
  for (let y = 11; y <= 32; y++) {
    const k = (y - 11) / 21;
    const w = y < 26 ? 3 : (y < 30 ? 2 : 1);
    const s = Math.round(sway * k * 1.5);
    R(8 + s, y, w, 1, 'H'); P(8 + s + w - 1, y, 'h');
    R(33 - w + s, y, w, 1, 'H'); P(33 - w + s, y, 'h');
  }

  // ahoge (pelo rebelde)
  const a = p.ahoge || 0;
  if (!['witch', 'party', 'crown', 'santa'].includes(p.hat) && !p.santa) P(20, 2, 'H'); if (!['witch', 'party', 'crown', 'santa'].includes(p.hat) && !p.santa) {
    P(20, 1, 'H'); P(21 + Math.round(a * 0.3), 0, 'H');
    P(22 + Math.round(a * 0.6), -1, 'H'); P(22 + Math.round(a), -2, 'H'); P(21 + Math.round(a), -3, 'H');
  }

  // horquilla: chispa
  P(13, 6, 'Y'); P(13, 8, 'Y'); P(12, 7, 'Y'); P(14, 7, 'Y'); P(13, 7, 'W');
  P(13, 5, 'O'); P(13, 9, 'O'); P(11, 7, 'O'); P(15, 7, 'O');

  if (p.nightcap) {
    // gorro de dormir que cae hacia un lado
    for (let y = -2; y <= 3; y++) {
      const x0 = 12 + Math.max(0, (1 - y) * 2), x1 = 28 - Math.max(0, -y) * 1;
      R(x0, y, x1 - x0, 1, 'O');
    }
    for (let i = 0; i < 6; i++) { P(28 + i, -1 + i, 'O'); P(28 + i, i, 'O'); P(27 + i, i, 'o'); }
    R(11, 3, 19, 2, 'W'); R(11, 4, 19, 1, 'T');
    R(33, 5, 3, 3, 'W'); P(34, 7, 'T');
  }

  const hat = p.nightcap ? null : (p.hat || (p.santa ? 'santa' : null));
  if (hat === 'witch') {
    // sombrero de bruja con la punta doblada
    for (let y = -10; y <= 1; y++) { const w = Math.round((y + 10) * 0.6); R(20 - w, y, w * 2 + 2, 1, 'k'); }
    R(22, -11, 3, 1, 'k'); R(24, -12, 3, 1, 'k'); R(26, -13, 2, 1, 'k'); P(27, -12, 'k');
    R(13, 0, 16, 2, 'J'); R(19, 0, 3, 2, 'Y'); P(20, 0, 'k');
    R(5, 2, 32, 2, 'k'); R(6, 2, 30, 1, 'j');
  } else if (hat === 'party') {
    for (let y = -9; y <= 2; y++) { const w = Math.round((y + 9) * 0.45); for (let x = 21 - w; x <= 22 + w; x++) P(x, y, ((x + y) % 4 < 2) ? 'O' : 'Y'); }
    R(20, -12, 3, 3, 'R'); P(21, -11, 'W');
    R(15, 3, 13, 1, 'K');
  } else if (hat === 'crown') {
    R(13, 0, 15, 3, 'Y'); R(13, 2, 15, 1, 'n');
    [13, 17, 20, 23, 27].forEach((x) => { P(x, -1, 'Y'); P(x, -2, 'Y'); });
    P(20, -3, 'Y'); P(17, 1, 'R'); P(20, 1, 'U'); P(23, 1, 'R');
  } else if (hat === 'bunny') {
    [[13, -1], [26, 1]].forEach(([x, lean]) => {
      for (let y = -12; y <= 3; y++) { const xx = x + Math.round((y + 12) * 0.08 * lean); R(xx, y, 3, 1, 'W'); if (y > -11 && y < 2) P(xx + 1, y, 'P'); }
    });
  } else if (hat === 'flowers') {
    for (let x = 10; x <= 31; x++) P(x, 4, 'f');
    [[11, 'R'], [15, 'Y'], [19, 'Q'], [23, 'R'], [27, 'Y'], [31, 'Q']].forEach(([x, c]) => { P(x, 3, c); P(x - 1, 4, c); P(x + 1, 4, c); P(x, 5, c); P(x, 4, 'W'); });
  }
  if (p.face === 'mask') {
    R(11, 13, 19, 1, 'J'); R(11, 19, 19, 1, 'J'); R(11, 13, 2, 7, 'J'); R(28, 13, 2, 7, 'J'); R(18, 13, 4, 7, 'J');
    P(12, 12, 'Y'); P(29, 12, 'Y'); R(30, 9, 1, 5, 'Q'); P(31, 8, 'Q'); P(31, 10, 'q');
  }
  if (p.sunglasses) { R(13, 6, 6, 3, 'K'); R(22, 6, 6, 3, 'K'); R(19, 7, 3, 1, 'K'); P(14, 7, 'g'); P(23, 7, 'g'); }

  if (hat === 'santa') {
    // gorro de Papá Noel (diciembre)
    for (let y = -2; y <= 3; y++) {
      const x0 = 12 + Math.max(0, (1 - y) * 2), x1 = 28 - Math.max(0, -y);
      R(x0, y, x1 - x0, 1, 'V');
    }
    for (let i = 0; i < 5; i++) { P(27 + i, -1 + i, 'V'); P(28 + i, i, 'V'); }
    R(11, 3, 19, 2, 'W'); R(11, 4, 19, 1, 'T');
    R(32, 4, 3, 3, 'W'); P(33, 6, 'T');
  }
  if (hat === 'party' || hat === 'witch' || hat === 'crown' || hat === 'bunny') { /* la antena queda tapada */ }

  if (p.headphones) {
    // diadema y cascos
    for (let x = 9; x <= 31; x++) { const y = 3 + Math.round(Math.pow((x - 20) / 11, 2) * 8); P(x, y, 'K'); P(x, y - 1, 'K'); }
    R(6, 11, 4, 7, 'K'); R(7, 12, 2, 5, 'O'); P(7, 12, 'L');
    R(31, 11, 4, 7, 'K'); R(32, 12, 2, 5, 'O'); P(32, 12, 'L');
  }
}

function eyes(P, R, p) {
  const L = 14, Rr = 23, T = 14; // x ojo izq, x ojo der, y superior
  const lx = p.lookX || 0;
  const one = (x, mirror) => {
    const m = (i) => mirror ? x + 3 - i : x + i;
    switch (p.eyes) {
      case 'closed':
        P(m(0), T + 2, 'K'); P(m(1), T + 3, 'K'); P(m(2), T + 3, 'K'); P(m(3), T + 2, 'K'); break;
      case 'happy':
        P(m(0), T + 3, 'K'); P(m(1), T + 2, 'K'); P(m(2), T + 2, 'K'); P(m(3), T + 3, 'K'); break;
      case 'line':
        R(x, T + 2, 4, 1, 'K'); break;
      case 'cat': // > <
        if (!mirror) { P(x, T, 'K'); P(x + 1, T + 1, 'K'); P(x + 2, T + 2, 'K'); P(x + 1, T + 3, 'K'); P(x, T + 4, 'K'); }
        else { P(x + 3, T, 'K'); P(x + 2, T + 1, 'K'); P(x + 1, T + 2, 'K'); P(x + 2, T + 3, 'K'); P(x + 3, T + 4, 'K'); }
        break;
      case 'dizzy': {
        const ph = Math.floor((p.t || 0) / 120) % 4;
        R(x, T + 1, 4, 1, 'K'); R(x, T + 4, 4, 1, 'K'); R(x, T + 1, 1, 4, 'K'); R(x + 3, T + 1, 1, 4, 'K');
        const pts = [[1, 2], [2, 2], [2, 3], [1, 3]]; const q = pts[ph];
        P(x + q[0], T + q[1], 'K');
        break;
      }
      case 'half':
        R(x, T + 2, 4, 1, 'K'); R(x, T + 3, 4, 1, 'E'); P(m(1) + lx, T + 3, 'e'); P(m(2) + lx, T + 3, 'e'); R(x, T + 4, 4, 1, 'e');
        break;
      case 'angry': { // ceño fruncido: párpado inclinado hacia el centro
        const top = (i) => T + (i < 2 ? 1 : 2);
        for (let i = 0; i < 4; i++) { const xx = m(i); P(xx, top(i), 'K'); for (let y = top(i) + 1; y <= T + 4; y++) P(xx, y, y === T + 4 ? 'e' : 'E'); }
        P(mirror ? x + 3 - 1 - (lx > 0 ? 1 : 0) : x + 1 + (lx > 0 ? 1 : 0), T + 3, 'W');
        break;
      }
      case 'wide':
        R(x, T, 4, 1, 'K'); R(x, T + 1, 4, 4, 'W'); R(x + 1 + Math.max(0, lx), T + 2, 2, 2, 'E'); break;
      default: { // abiertos
        R(x - (mirror ? 0 : 1), T, 5, 1, 'K');
        R(x, T + 1, 4, 4, 'E');
        R(x, T + 3, 4, 1, 'e'); R(x, T + 4, 4, 1, 'y'); P(m(0), T + 4, 'e'); P(m(3), T + 4, 'e');
        const hx = Math.min(3, Math.max(0, (mirror ? 2 : 1) + lx));
        P(x + hx, T + 1 + (p.lookY || 0), 'W');
        P(x + Math.min(3, hx + 1), T + 2 + (p.lookY || 0), 'W');
      }
    }
  };
  one(L, false); one(Rr, true);
}

function mouth(P, R, p) {
  const y = 20;
  switch (p.mouth) {
    case 'open': R(19, y, 3, 2, 'M'); P(19, y, 'K'); P(21, y, 'K'); break;
    case 'o': R(19, y, 2, 2, 'M'); break;
    case 'cat': P(18, y, 'K'); P(19, y + 1, 'K'); P(20, y, 'K'); P(21, y + 1, 'K'); P(22, y, 'K'); break;
    case 'flat': R(19, y, 3, 1, 'K'); break;
    case 'yawn': R(19, y - 1, 3, 3, 'M'); R(19, y - 1, 3, 1, 'K'); break;
    case 'frown': P(19, y + 1, 'K'); P(20, y, 'K'); P(21, y + 1, 'K'); break;
    case 'wavy': P(18, y + 1, 'K'); P(19, y, 'K'); P(20, y + 1, 'K'); P(21, y, 'K'); P(22, y + 1, 'K'); break;
    default: P(19, y, 'K'); P(20, y + 1, 'K'); P(21, y, 'K'); // sonrisa
  }
}

function props(buf, p) {
  if (!p.prop) return;
  const dy = Math.round(p.propDY || 0);
  const { R, P } = mk(buf, p.bx + (p.propDX || 0), p.by + dy);
  const box = (x, y, w, h, fill) => { R(x, y, w, h, 'K'); R(x + 1, y + 1, w - 2, h - 2, fill); };
  switch (p.prop) {
    case 'mug':
      box(18, 26, 5, 6, 'W'); R(19, 28, 3, 1, 'O'); R(19, 27, 3, 1, 'o');
      P(23, 28, 'K'); P(24, 29, 'K'); P(23, 30, 'K');
      break;
    case 'onigiri': {
      const bite = p.bite || 0;
      if (bite >= 3) break;
      const rows = bite === 0 ? ['..K..', '.KWK.', 'KWWWK', 'KWWWK', 'KNNNK', 'KKKKK']
        : bite === 1 ? ['.K...', 'KWK..', 'KWWKK', 'KWWWK', 'KNNNK', 'KKKKK'] : ['KK...', 'KWKKK', 'KNNNK', 'KKKKK'];
      const y0 = 32 - rows.length;
      rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') P(18 + i, y0 + j, c); }));
      break;
    }
    case 'book':
      box(14, 27, 13, 6, 'W'); R(20, 28, 1, 4, 'c');
      [29, 31].forEach((y) => { R(16, y, 3, 1, 'c'); R(22, y, 3, 1, 'c'); });
      R(14, 32, 13, 1, 'O');
      if (p.page) { R(21, 25, 4, 2, 'W'); P(21, 25, 'K'); P(24, 25, 'K'); P(25, 26, 'K'); }
      break;
    case 'laptop':
      box(14, 24, 13, 8, 'G'); R(15, 25, 11, 1, 'g');
      P(20, 27, 'Y'); P(19, 28, 'Y'); P(21, 28, 'Y'); P(20, 29, 'Y'); P(20, 28, 'W');
      R(13, 32, 15, 1, 'K');
      break;
    case 'pillow': { // cojín en brazos
      R(13, 27, 15, 6, 'K'); R(14, 28, 13, 4, 'O'); R(14, 31, 13, 1, 'o'); R(15, 28, 11, 1, 'L');
      P(13, 27, null); P(27, 27, null); P(13, 32, null); P(27, 32, null);
      break;
    }
    case 'broom':
      R(-2, 41, 34, 2, 'a'); R(-2, 41, 34, 1, 'A');
      for (let j = 0; j < 6; j++) R(32, 38 + j, 6 - Math.abs(j - 2.5) | 0, 1, j % 2 ? 'n' : 'Y');
      R(31, 39, 1, 5, 'K');
      break;
    case 'gift': {
      const open = p.giftOpen;
      box(15, 26, 11, 7, 'R'); R(20, 27, 1, 5, 'Y');
      if (!open) { box(14, 24, 13, 3, 'R'); R(20, 24, 1, 3, 'Y'); P(19, 23, 'Y'); P(21, 23, 'Y'); }
      else { box(16, 18, 13, 3, 'R'); R(22, 18, 1, 3, 'Y'); }
      break;
    }
    case 'cake':
      box(14, 27, 13, 5, 'Q'); R(15, 28, 11, 1, 'W'); R(13, 32, 15, 1, 'W');
      R(20, 23, 1, 4, 'W'); P(20, 24, 'U');
      if (!p.candleOut) { P(20, 22, (p.t / 120 | 0) % 2 ? 'n' : 'Y'); P(20, 21, 'Y'); }
      break;
    case 'grapes':
      [[19, 26], [21, 26], [18, 28], [20, 28], [22, 28], [19, 30], [21, 30]].slice(0, 7 - (p.bite || 0)).forEach(([x, y]) => { P(x, y, 'm'); P(x + 1, y, 'J'); P(x, y + 1, 'J'); P(x + 1, y + 1, 'j'); });
      P(20, 25, 'f');
      break;
    case 'phone':
      box(22, 25, 4, 6, 'G'); R(23, 26, 2, 3, 'U'); P(23, 26, 'W');
      break;
    case 'phoneUp': // selfie: móvil en alto, mirando hacia ella
      box(33, 6, 4, 6, 'G'); R(34, 7, 2, 1, 'K'); P(35, 10, 'Y');
      break;
    case 'wand':
      R(24, 22, 1, 7, 'a'); R(23, 18, 3, 1, 'K'); R(22, 19, 1, 3, 'K'); R(26, 19, 1, 3, 'K'); R(23, 22, 3, 1, 'K'); R(23, 19, 3, 3, 'U');
      break;
    case 'plane':
      P(17, 28, 'K'); R(18, 27, 2, 3, 'W'); R(20, 28, 3, 1, 'W'); R(18, 26, 1, 5, 'K'); P(23, 28, 'K'); R(19, 27, 4, 1, 'K'); R(19, 29, 4, 1, 'K');
      break;
    case 'can': // regadera
      box(26, 29, 7, 5, 'O'); R(27, 30, 5, 1, 'L'); R(33, 29, 1, 1, 'K'); P(34, 28, 'K'); P(35, 27, 'K'); P(36, 27, 'K');
      R(25, 28, 1, 3, 'K'); P(26, 28, 'K');
      break;
    case 'console':
      box(16, 27, 9, 5, 'O'); R(18, 28, 5, 3, 'U'); P(19, 29, 'u');
      P(17, 29, 'K'); P(23, 28, 'Y'); P(23, 30, 'W');
      break;
  }
}

function outline(buf) {
  const add = [];
  for (let y = 0; y < buf.h; y++) for (let x = 0; x < buf.w; x++) {
    if (buf.get(x, y)) continue;
    if (buf.get(x - 1, y) || buf.get(x + 1, y) || buf.get(x, y - 1) || buf.get(x, y + 1)) add.push([x, y]);
  }
  add.forEach(([x, y]) => buf.set(x, y, PAL.K));
}

// ---------- efectos (no se contornean) ----------
const GLYPHS = {
  Z: ['KKKKK', 'KWWWK', 'KKWKK', 'KWKKK', 'KWWWK', 'KKKKK'],
  z: ['KKKK', 'KWWK', 'KKWK', 'KWWK', 'KKKK'],
  heart: ['.KK.KK.', 'KRRKRRK', 'KRWRRRK', 'KRRRRRK', '.KRRRK.', '..KRK..', '...K...'],
  star: ['..K..', '.KYK.', 'KYYYK', '.KYK.', '..K..'],
  sweat: ['.K.', 'KUK', 'KUK', 'KuK', '.K.'],
  bang: ['KKK', 'KYK', 'KYK', 'KYK', 'KKK', 'KYK', 'KKK'],
  q: ['KKKKK', 'KWWWK', 'KKKWK', '.KWWK', '.KKKK', '.KWK.', '.KKK.'],
  dot: ['KKK', 'KWK', 'KKK'],
  note: ['..KKK', '..KWK', '..KK.', 'KKK..', 'KWK..', 'KKK..'],
  steam: ['.T', 'T.', '.T', 'T.'],
  spark: ['.Y.', 'YWY', '.Y.'],
  crumb: ['W'],
  drop: ['U', 'u'],
  flash: ['..Y..', '.YWY.', 'YWWWY', '.YWY.', '..Y..'],
  bat: ['K...K', 'KK.KK', 'KKKKK', '.K.K.'],
  bat2: ['.....', 'K.K.K', 'KKKKK', '.K.K.'],
  snow: ['W'],
  snow2: ['.W.', 'WTW', '.W.'],
  heartS: ['R.R', 'RRR', '.R.'],
  petal: ['Q'],
  confR: ['R'], confY: ['Y'], confU: ['U'], confF: ['F'], confQ: ['Q'],
  pumpkin: ['.f..', 'nnnn', 'nKnK', 'nnnn', '.nn.'],
  planeR: ['K....', 'WKK..', 'WWWKK', 'KKK..'],
  vein: ['.X.X.', 'XX.XX', '.....', 'XX.XX', '.X.X.'],
};
function glyph(buf, name, x, y) {
  const g = GLYPHS[name]; if (!g) return;
  g.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') buf.set(Math.round(x) + i, Math.round(y) + j, PAL[ch]); }));
}
function bubbleFx(buf, x, y, r, fill = 'U', edge = 'u') {
  for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) {
    const d = Math.sqrt(i * i + j * j);
    if (d <= r - 0.3) buf.set(x + i, y + j, PAL[fill]);
    else if (d <= r + 0.6) buf.set(x + i, y + j, PAL[edge]);
  }
  if (r >= 2) buf.set(x - 1, y - 1, PAL.W);
}

// ---------- personaje completo ----------
function drawCharacter(buf, pose) {
  const p = Object.assign({ hx: 0, hy: 0, bx: 0, by: 0, eyes: 'open', mouth: 'smile', arms: ['down', 'down'], legs: 'stand' }, pose);
  const [aL, aR] = p.arms;
  if (aL === 'stretch') arm(buf, p, -1, aL);
  if (aR === 'stretch') arm(buf, p, 1, aR);
  backHair(buf, p);
  legs(buf, p);
  skirt(buf, p);
  hood(buf, p);
  torso(buf, p);
  const late = (k) => k === 'stretch' || k === 'wave';
  if (!late(aL)) arm(buf, p, -1, aL);
  if (!late(aR)) arm(buf, p, 1, aR);
  head(buf, p);
  if (aL === 'wave') arm(buf, p, -1, aL);
  if (aR === 'wave') arm(buf, p, 1, aR);
  if (aR === 'think') thinkHand(buf, p);
  props(buf, p);
  outline(buf);
}

// gatito visitante (mirando a la izquierda), 2 fotogramas de patas
const CAT = [
  ['.K..K.......', 'KIKKIK......', 'KIYIYK....K.', 'KIIPIIKKKKIK', '.KIIIIIIIIIK', '..KIIIIIIIK.'],
  ['.KK..KK..KK.', '..KK..KK.KK.'],
  ['.K..K.......', 'KIKKIK......', 'KIKIKK....K.', 'KIIPIIKKKKIK', '.KIIIIIIIIIK', '..KIIIIIIIK.'], // ojos cerrados (contento)
];
function drawCat(buf, x, y, frame, happy, facingRight) {
  const body = happy ? CAT[2] : CAT[0];
  const legs = CAT[1][frame % 2];
  const rows = [...body, legs];
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    const xx = facingRight ? x + row.length - 1 - i : x + i;
    buf.set(Math.round(xx), Math.round(y + j), PAL[ch]);
  }));
}
// maceta con planta; stage 0 = brote, 1 = planta, 2 = con flor
function drawPlant(buf, x, y, stage) {
  const P = (dx, dy, c) => buf.set(x + dx, y + dy, PAL[c]);
  for (let i = 0; i < 7; i++) { P(i, 6, 'K'); P(i, 11, 'K'); }
  for (let j = 6; j <= 11; j++) { P(0, j, 'K'); P(6, j, 'K'); }
  for (let j = 7; j <= 10; j++) for (let i = 1; i <= 5; i++) P(i, j, j === 7 ? 'a' : 'A');
  const h = stage === 0 ? 2 : 5;
  for (let j = 1; j <= h; j++) P(3, 6 - j, 'f');
  P(2, 5, 'F'); P(4, 4, 'F');
  if (stage >= 1) { P(1, 4, 'F'); P(2, 3, 'F'); P(5, 3, 'F'); P(4, 2, 'F'); }
  if (stage >= 2) { P(3, 0, 'Y'); P(2, 0, 'R'); P(4, 0, 'R'); P(3, -1, 'R'); P(3, 1, 'R'); }
}

window.Sprite = { PixBuf, drawCharacter, BW, BH, OX, OY, PIVOT, glyph, bubbleFx, PAL, drawCat, drawPlant };

})();
