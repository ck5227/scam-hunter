// 開發輔助：列出合圖裡每個前景區塊的外框，用來寫 slices.json。
import { loadRaw, floodBackground, components } from './lib-bg.mjs';
for (const f of process.argv.slice(2)) {
  const img = await loadRaw(`assets/art/${f}.png`);
  const bg = floodBackground(img);
  const c = components(bg, img.w, img.h, 300);
  console.log(f, img.w + 'x' + img.h, 'bg%', ((bg.reduce((a, b) => a + b, 0) / bg.length) * 100).toFixed(1));
  for (const b of c) console.log('  ', b.x, b.y, b.w, b.h, 'area', b.area);
}
