// 打包前準備：把上一層建置好的 dist/ 複製進來，並用橘貓偵探產生程式圖示。
// 先在專案根目錄跑 npm run build:release，再跑這個。
import { cpSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const dist = path.join(root, 'dist');
if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/ not found. Run "npm run build:release" in the project root first.');
  process.exit(1);
}
rmSync(path.join(here, 'dist'), { recursive: true, force: true });
cpSync(dist, path.join(here, 'dist'), { recursive: true });

// sharp 用根目錄那一份，不重複安裝。
const sharp = createRequire(path.join(root, 'package.json'))('sharp');
const face = path.join(root, 'assets', 'sprites', 'hero_face_smirk.webp');
const plate = Buffer.from('<svg width="256" height="256"><rect x="6" y="6" width="244" height="244" rx="52" fill="#f2c14e" stroke="#4a2c1a" stroke-width="12"/></svg>');
const cat = await sharp(face).resize(196, 196, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
const png = await sharp(plate).composite([{ input: cat, gravity: 'centre' }]).png().toBuffer();
writeFileSync(path.join(here, 'icon.png'), png);

// ICO 容器可以直接裝 PNG：檔頭 6 位元組 + 目錄 16 位元組 + PNG 本體。
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); // 類型：圖示
head.writeUInt16LE(1, 4); // 張數
head.writeUInt16LE(1, 10); // 色版
head.writeUInt16LE(32, 12); // 位元深度
head.writeUInt32LE(png.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync(path.join(here, 'icon.ico'), Buffer.concat([head, png]));
console.log('desktop files ready');
