// 去背工具：從圖片邊緣往內填滿背景色（不是全域顏色鍵）。
import sharp from 'sharp';

export async function loadRaw(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/** 回傳 Uint8Array：1 = 背景。從四邊開始，顏色與「鄰近已知背景」相近才擴散。 */
export function floodBackground({ data, w, h }, tol = 14) {
  const bg = new Uint8Array(w * h);
  const stack = [];
  const ref = [data[0], data[1], data[2]];
  const near = (i) => {
    const o = i * 4;
    return (
      Math.abs(data[o] - ref[0]) <= tol * 2 &&
      Math.abs(data[o + 1] - ref[1]) <= tol * 2 &&
      Math.abs(data[o + 2] - ref[2]) <= tol * 2.5
    );
  };
  const push = (i) => {
    if (!bg[i] && near(i)) {
      bg[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < w * (h - 1)) push(i + w);
  }
  return bg;
}

/** 前景連通元件的外框（8 連通），略過小於 minArea 的雜點。 */
export function components(bg, w, h, minArea = 400) {
  const seen = new Uint8Array(w * h);
  const out = [];
  for (let s = 0; s < w * h; s++) {
    if (bg[s] || seen[s]) continue;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, area = 0;
    const st = [s];
    seen[s] = 1;
    while (st.length) {
      const i = st.pop();
      const x = i % w, y = (i / w) | 0;
      area++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          if (!bg[n] && !seen[n]) {
            seen[n] = 1;
            st.push(n);
          }
        }
    }
    if (area >= minArea) out.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, area });
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}
