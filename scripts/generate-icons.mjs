// 品牌图标生成：从原始 logo（1254×1254，居中圆角方形图标 + 白边）自动定位主体区域，
// 裁剪为正方形并生成 16/32/48/128 四档图标，覆盖 public/icons/icon-*.png
// 用法：node scripts/generate-icons.mjs <源图路径>
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';

const src = process.argv[2];
if (!src) {
  console.error('usage: node scripts/generate-icons.mjs <source-png>');
  process.exit(1);
}

const ICON_SIZES = [16, 32, 48, 128];
const OUT_DIR = path.resolve('public/icons');

// 1. 定位非白色像素的 bounding box（找出圆角方形图标主体，排除外围白边与淡光晕）
const { data, info } = await sharp(src)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const { width, height, channels } = info;
let minX = width, minY = height, maxX = 0, maxY = 0;

const isBody = (r, g, b, a) => {
  if (a < 40) return false; // 透明
  // 距白色的距离（光晕很淡，阈值取 24 排除）
  return Math.max(255 - r, 255 - g, 255 - b) > 24;
};

for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * channels;
    if (isBody(data[i], data[i + 1], data[i + 2], data[i + 3])) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
}

console.log(`source ${width}x${height}, body bbox: (${minX},${minY}) - (${maxX},${maxY})`);

// 2. 居中取正方形（含 1.5% 边距，保留圆角完整）
const bw = maxX - minX + 1;
const bh = maxY - minY + 1;
const side = Math.max(bw, bh);
const pad = Math.round(side * 0.015);
const size = side + pad * 2;
const cx = (minX + maxX + 1) / 2;
const cy = (minY + maxY + 1) / 2;
const cropLeft = Math.max(0, Math.round(cx - size / 2));
const cropTop = Math.max(0, Math.round(cy - size / 2));
const cropSize = Math.min(size, width - cropLeft, height - cropTop);

console.log(`crop: ${cropSize}x${cropSize} at (${cropLeft},${cropTop})`);

// 3. 生成四档图标
fs.mkdirSync(OUT_DIR, { recursive: true });
for (const s of ICON_SIZES) {
  const out = path.join(OUT_DIR, `icon-${s}.png`);
  await sharp(src)
    .extract({ left: cropLeft, top: cropTop, width: cropSize, height: cropSize })
    .resize(s, s, { fit: 'cover', kernel: s <= 32 ? 'nearest' : 'lanczos3' })
    .png()
    .toFile(out);
  console.log(`generated ${out}`);
}
console.log('done');
