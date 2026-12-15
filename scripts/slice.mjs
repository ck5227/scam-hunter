// 把 assets/art/ 的合圖裁切、去背，輸出透明 WebP 到 assets/sprites/。
// 原圖唯讀；框定義在 scripts/slices.json：[x, y, w, h]。
import sharp from 'sharp';
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { loadRaw, floodBackground } from './lib-bg.mjs';

const SRC = 'assets/art';
const OUT = 'assets/sprites';
const MAX = 512;
const cfg = JSON.parse(readFileSync('scripts/slices.json', 'utf8'));
mkdirSync(OUT, { recursive: true });
let total = 0;

/** 前景標號：每個連通區塊一個編號，並記錄中心點。 */
function label(bg, w, h) {
  const lab = new Int32Array(w * h);
  const boxes = [null];
  let n = 0;
  for (let s = 0; s < w * h; s++) {
    if (bg[s] || lab[s]) continue;
    n++;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    const st = [s];
    lab[s] = n;
    while (st.length) {
      const i = st.pop();
      const x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const k = ny * w + nx;
          if (!bg[k] && !lab[k]) {
            lab[k] = n;
            st.push(k);
          }
        }
    }
    boxes.push({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
  }
  return { lab, boxes };
}

async function writeSprite(name, img, bg, [bx, by, bw, bh], keep) {
  const { data, w } = img;
  const out = Buffer.alloc(bw * bh * 4);
  const isBg = (x, y) => {
    const i = y * w + x;
    return bg[i] || (keep && !keep(i));
  };
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      const sx = bx + x, sy = by + y;
      const o = (y * bw + x) * 4, i = (sy * w + sx) * 4;
      if (isBg(sx, sy)) continue;
      out[o] = data[i];
      out[o + 1] = data[i + 1];
      out[o + 2] = data[i + 2];
      // 貼著背景的邊緣像素半透明，減少米色毛邊。
      let edge = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = sx + dx, ny = sy + dy;
        if (nx >= bx && ny >= by && nx < bx + bw && ny < by + bh && isBg(nx, ny)) edge++;
      }
      out[o + 3] = edge >= 2 ? 90 : edge === 1 ? 170 : 255;
    }
  const file = `${OUT}/${name}.webp`;
  await sharp(out, { raw: { width: bw, height: bh, channels: 4 } })
    .resize({ width: MAX, height: MAX, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90 })
    .toFile(file);
  total += statSync(file).size;
}

const cache = {};
async function sheet(name) {
  if (!cache[name]) {
    const img = await loadRaw(`${SRC}/${name}.png`);
    const bg = floodBackground(img);
    cache[name] = { img, bg, ...label(bg, img.w, img.h) };
  }
  return cache[name];
}

for (const [sheetName, slices] of Object.entries(cfg.sheets)) {
  const { img, bg, lab, boxes } = await sheet(sheetName);
  for (const [name, box] of Object.entries(slices)) {
    const [bx, by, bw, bh] = box;
    // 只保留「中心點落在框內」的區塊，鄰居伸進來的尾巴不會被帶進來。
    const keep = (i) => {
      const b = boxes[lab[i]];
      return b && b.cx >= bx && b.cx < bx + bw && b.cy >= by && b.cy < by + bh;
    };
    await writeSprite(name, img, bg, box, keep);
  }
}
for (const [name, [sheetName, ...box]] of Object.entries(cfg.rects)) {
  const { img, bg } = await sheet(sheetName);
  await writeSprite(name, img, bg, box, null);
}
for (const [name, [src, width]] of Object.entries(cfg.backgrounds)) {
  const file = `${OUT}/${name}.webp`;
  await sharp(`${SRC}/${src}.png`).resize({ width, withoutEnlargement: true }).webp({ quality: 76 }).toFile(file);
  total += statSync(file).size;
}
console.log(`sprites written to ${OUT}, total ${(total / 1024).toFixed(0)} KB`);
