// Turns the photo into a 40x40 grid of brightness values (null = background).
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const N = 40, S = 320, B = S / N;
const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

export async function portrait(photo) {
  if (!photo?.file) return null;
  const load = async (file) => {
    let img = sharp(at(file)).rotate();
    let { data: buf, info } = await img.toBuffer({ resolveWithObject: true });
    img = sharp(buf);
    if (photo.crop) {
      const { x, y, size } = photo.crop;
      const side = Math.min(size, info.width, info.height);
      img = img.extract({ left: Math.max(0, Math.min(x, info.width - side)), top: Math.max(0, Math.min(y, info.height - side)), width: side, height: side });
    }
    return img.resize(S, S, { fit: 'cover', position: sharp.strategy.attention });
  };
  const rgb = await (await load(photo.file)).flatten({ background: '#ffffff' }).toColourspace('srgb').raw().toBuffer();
  const mask = photo.mask ? await (await load(photo.mask)).extractChannel(0).raw().toBuffer() : floodMask(rgb);

  const cells = [];
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    let sum = 0, n = 0;
    for (let y = gy * B; y < (gy + 1) * B; y++) for (let x = gx * B; x < (gx + 1) * B; x++) {
      const i = y * S + x;
      if (mask[i] < 128) continue;
      sum += 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2];
      n++;
    }
    cells.push(n > B * B * 0.45 ? sum / n / 255 : null);
  }
  // Stretch contrast between the 3rd and 97th percentile of the face.
  const lit = cells.filter((v) => v !== null).sort((a, b) => a - b);
  if (!lit.length) throw new Error('Photo: nothing left after removing the background. Check photo.crop / photo.mask.');
  const lo = lit[Math.floor(lit.length * 0.03)], hi = lit[Math.floor(lit.length * 0.97)];
  return cells.map((v) => (v === null ? null : Math.max(0, Math.min(1, (v - lo) / (hi - lo || 1)))));
}

/** For plain backgrounds: flood fill inwards from the top and side edges. */
function floodMask(rgb) {
  const mask = Buffer.alloc(S * S, 255);
  const ref = [0, 1, 2].map((c) => (rgb[c] + rgb[(S - 1) * 3 + c]) / 2);
  const stack = [];
  for (let i = 0; i < S; i++) stack.push(i, i * S, i * S + S - 1);
  while (stack.length) {
    const i = stack.pop();
    if (!mask[i] || Math.hypot(...ref.map((v, c) => rgb[i * 3 + c] - v)) > 40) continue;
    mask[i] = 0;
    if (i % S) stack.push(i - 1);
    if (i % S < S - 1) stack.push(i + 1);
    if (i >= S) stack.push(i - S);
    if (i < S * (S - 1)) stack.push(i + S);
  }
  return mask;
}
