// 分享預覽圖：從主視覺裁成 1200×630，輸出到 public/share.jpg（LINE、臉書等貼網址時顯示）。
import sharp from 'sharp';

const out = await sharp('assets/art/title.png').resize(1200, 630, { fit: 'cover', position: 'bottom' }).jpeg({ quality: 80, mozjpeg: true }).toFile('public/share.jpg');
console.log(`public/share.jpg ${out.width}x${out.height} ${Math.round(out.size / 1024)} KB`);
