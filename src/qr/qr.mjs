// QR-kodare utan beroenden (byte-läge, felkorrigering L/M, version 1–40).
// Fungerar i både webbläsare och Node. Följer ISO/IEC 18004 i samma uppställning
// som Project Nayukis referensimplementation.

const ECC = {
 L: {
  bits: 1,
  per: [
   -1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
   30, 30
  ],
  blocks: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25]
 },
 M: {
  bits: 0,
  per: [
   -1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
   28, 28
  ],
  blocks: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49]
 }
};

function rawModules(ver) {
 let result = (16 * ver + 128) * ver + 64;
 if (ver >= 2) {
  const numAlign = Math.floor(ver / 7) + 2;
  result -= (25 * numAlign - 10) * numAlign - 55;
  if (ver >= 7) result -= 36;
 }
 return result;
}

function dataCodewords(ver, ecl) {
 return Math.floor(rawModules(ver) / 8) - ECC[ecl].per[ver] * ECC[ecl].blocks[ver];
}

function gfMul(x, y) {
 let z = 0;
 for (let i = 7; i >= 0; i--) {
  z = (z << 1) ^ ((z >>> 7) * 0x11d);
  z ^= ((y >>> i) & 1) * x;
 }
 return z & 0xff;
}

function rsDivisor(degree) {
 const result = new Array(degree).fill(0);
 result[degree - 1] = 1;
 let root = 1;
 for (let i = 0; i < degree; i++) {
  for (let j = 0; j < result.length; j++) {
   result[j] = gfMul(result[j], root);
   if (j + 1 < result.length) result[j] ^= result[j + 1];
  }
  root = gfMul(root, 0x02);
 }
 return result;
}

function rsRemainder(data, divisor) {
 const result = divisor.map(() => 0);
 for (const b of data) {
  const factor = b ^ result.shift();
  result.push(0);
  divisor.forEach((coef, i) => (result[i] ^= gfMul(coef, factor)));
 }
 return result;
}

function alignmentPositions(ver, size) {
 if (ver === 1) return [];
 const numAlign = Math.floor(ver / 7) + 2;
 const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
 const result = [6];
 for (let pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
 return result;
}

/**
 * Koda text till en QR-matris (true = mörk modul).
 * @param {string} text @param {{ecl?: 'L' | 'M'}} [options]
 * @returns {{size: number, version: number, modules: boolean[][]}}
 */
export function encodeQr(text, {ecl = 'M'} = {}) {
 const bytes = [...new TextEncoder().encode(text)];
 let ver = 1;
 for (; ver <= 40; ver++) {
  const countBits = ver <= 9 ? 8 : 16;
  if (4 + countBits + bytes.length * 8 <= dataCodewords(ver, ecl) * 8) break;
 }
 if (ver > 40) throw new Error('Texten är för lång för en QR-kod.');
 const capacity = dataCodewords(ver, ecl) * 8;
 const bits = [];
 const push = (value, len) => {
  for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1);
 };
 push(0b0100, 4);
 push(bytes.length, ver <= 9 ? 8 : 16);
 for (const b of bytes) push(b, 8);
 push(0, Math.min(4, capacity - bits.length));
 push(0, (8 - (bits.length % 8)) % 8);
 for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) push(pad, 8);
 const data = [];
 for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

 // Felkorrigering och interfoliering.
 const numBlocks = ECC[ecl].blocks[ver];
 const eccLen = ECC[ecl].per[ver];
 const rawCodewords = Math.floor(rawModules(ver) / 8);
 const numShort = numBlocks - (rawCodewords % numBlocks);
 const shortLen = Math.floor(rawCodewords / numBlocks);
 const divisor = rsDivisor(eccLen);
 const blocks = [];
 for (let i = 0, k = 0; i < numBlocks; i++) {
  const dat = data.slice(k, k + shortLen - eccLen + (i < numShort ? 0 : 1));
  k += dat.length;
  const ecc = rsRemainder(dat, divisor);
  if (i < numShort) dat.push(0);
  blocks.push(dat.concat(ecc));
 }
 const codewords = [];
 for (let i = 0; i < blocks[0].length; i++) {
  blocks.forEach((block, j) => {
   if (i !== shortLen - eccLen || j >= numShort) codewords.push(block[i]);
  });
 }

 const size = ver * 4 + 17;
 const modules = Array.from({length: size}, () => new Array(size).fill(false));
 const isFn = Array.from({length: size}, () => new Array(size).fill(false));
 const setFn = (x, y, dark) => {
  modules[y][x] = dark;
  isFn[y][x] = true;
 };
 for (let i = 0; i < size; i++) {
  setFn(6, i, i % 2 === 0);
  setFn(i, 6, i % 2 === 0);
 }
 for (const [cx, cy] of [
  [3, 3],
  [size - 4, 3],
  [3, size - 4]
 ]) {
  for (let dy = -4; dy <= 4; dy++) {
   for (let dx = -4; dx <= 4; dx++) {
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    const x = cx + dx;
    const y = cy + dy;
    if (x >= 0 && x < size && y >= 0 && y < size) setFn(x, y, dist !== 2 && dist !== 4);
   }
  }
 }
 const align = alignmentPositions(ver, size);
 const last = align.length - 1;
 for (let i = 0; i < align.length; i++) {
  for (let j = 0; j < align.length; j++) {
   if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
   for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setFn(align[i] + dx, align[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
 }
 const drawFormat = mask => {
  const value = (ECC[ecl].bits << 3) | mask;
  let rem = value;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const f = ((value << 10) | rem) ^ 0x5412;
  const bit = i => ((f >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) setFn(8, i, bit(i));
  setFn(8, 7, bit(6));
  setFn(8, 8, bit(7));
  setFn(7, 8, bit(8));
  for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(i));
  setFn(8, size - 8, true);
 };
 drawFormat(0);
 if (ver >= 7) {
  let rem = ver;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  const v = (ver << 12) | rem;
  for (let i = 0; i < 18; i++) {
   const dark = ((v >>> i) & 1) !== 0;
   const a = size - 11 + (i % 3);
   const b = Math.floor(i / 3);
   setFn(a, b, dark);
   setFn(b, a, dark);
  }
 }
 let i = 0;
 for (let right = size - 1; right >= 1; right -= 2) {
  if (right === 6) right = 5;
  for (let vert = 0; vert < size; vert++) {
   for (let j = 0; j < 2; j++) {
    const x = right - j;
    const upward = ((right + 1) & 2) === 0;
    const y = upward ? size - 1 - vert : vert;
    if (!isFn[y][x] && i < codewords.length * 8) {
     modules[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
     i++;
    }
   }
  }
 }

 const maskFns = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  x => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
 ];
 const applyMask = m => {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!isFn[y][x] && maskFns[m](x, y)) modules[y][x] = !modules[y][x];
 };
 let best = 0;
 let bestScore = Infinity;
 for (let m = 0; m < 8; m++) {
  applyMask(m);
  drawFormat(m);
  const score = penalty(modules, size);
  if (score < bestScore) {
   best = m;
   bestScore = score;
  }
  applyMask(m); // XOR igen = ångra
 }
 applyMask(best);
 drawFormat(best);
 return {size, version: ver, modules};
}

// Förenklad straffpoäng (regel 1, 2 och 4) – räcker för att välja en läsbar mask.
function penalty(modules, size) {
 let score = 0;
 for (let pass = 0; pass < 2; pass++) {
  for (let a = 0; a < size; a++) {
   let run = 1;
   for (let b = 1; b < size; b++) {
    const cur = pass ? modules[b][a] : modules[a][b];
    const prev = pass ? modules[b - 1][a] : modules[a][b - 1];
    if (cur === prev) {
     run++;
     if (run === 5) score += 3;
     else if (run > 5) score++;
    } else run = 1;
   }
  }
 }
 let dark = 0;
 for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
   if (modules[y][x]) dark++;
   if (x < size - 1 && y < size - 1) {
    const c = modules[y][x];
    if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) score += 3;
   }
  }
 }
 const total = size * size;
 score += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
 return score;
}

function sanitizeSvgColor(raw, fallback) {
 const s = String(raw ?? '').trim();
 if (/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s) || /^[a-zA-Z]{1,24}$/.test(s) || /^(?:rgb|hsl)a?\(\s*[0-9.,%\s/]+\)$/i.test(s)) {
  return s;
 }
 return fallback;
}

/** SVG-sträng med tyst zon och garanterad 1:1-kvadrat. */
export function qrSvg(text, opts = {}) {
 const resolved = typeof opts === 'number' ? {size: opts} : opts || {};
 const {ecl = 'M', border = 4, dark = '#111', light = '#fff', size = 200} = resolved;
 const safeBorder = Number.isFinite(Number(border)) && Number(border) >= 0 ? Math.round(Number(border)) : 4;
 const safeDark = sanitizeSvgColor(dark, '#111');
 const safeLight = sanitizeSvgColor(light, '#fff');
 const {size: modSize, modules} = encodeQr(text, {ecl});
 const full = modSize + safeBorder * 2;
 const numSize = Number(size);
 const dim = Number.isFinite(numSize) && numSize > 0 ? Math.round(numSize) : full;
 let path = '';
 for (let y = 0; y < modSize; y++) for (let x = 0; x < modSize; x++) if (modules[y][x]) path += `M${x + safeBorder},${y + safeBorder}h1v1h-1z`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" width="${dim}" height="${dim}" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges" style="display:block;aspect-ratio:1/1"><rect width="100%" height="100%" fill="${safeLight}"/><path d="${path}" fill="${safeDark}"/></svg>`;
}
