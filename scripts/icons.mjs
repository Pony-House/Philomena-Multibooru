import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { iconSizes } from './icon-sizes.mjs';
import { PNG } from 'pngjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const source = 'img/logo/original/transparent.png';

// Average each pixel's source area, weighting colors by opacity to avoid transparent fringes.
function resize(image, size) {
  const output = new PNG({ width: size, height: size });
  const scale = image.width / size;
  for (let y = 0; y < size; y++) {
    const top = y * scale;
    const bottom = Math.min(image.height, (y + 1) * scale);
    for (let x = 0; x < size; x++) {
      const left = x * scale;
      const right = Math.min(image.width, (x + 1) * scale);
      let red = 0,
        green = 0,
        blue = 0,
        alpha = 0;
      for (let row = Math.floor(top); row < bottom; row++) {
        const height = Math.min(bottom, row + 1) - Math.max(top, row);
        for (let col = Math.floor(left); col < right; col++) {
          const width = Math.min(right, col + 1) - Math.max(left, col);
          const i = (row * image.width + col) * 4;
          const weight = width * height * image.data[i + 3];
          red += image.data[i] * weight;
          green += image.data[i + 1] * weight;
          blue += image.data[i + 2] * weight;
          alpha += weight;
        }
      }
      const offset = (y * size + x) * 4;
      if (alpha > 0) {
        output.data[offset] = Math.round(red / alpha);
        output.data[offset + 1] = Math.round(green / alpha);
        output.data[offset + 2] = Math.round(blue / alpha);
      }
      output.data[offset + 3] = Math.round(alpha / (scale * scale));
    }
  }
  return output;
}

const web = 'public/icon';

// Keep the original notification dot's position, radius and color on the 512px canvas.
function writeAlertIcon(icon) {
  const cx = 395,
    cy = 355,
    radius = 91;
  for (let y = cy - radius; y < cy + radius; y++) {
    for (let x = cx - radius; x < cx + radius; x++) {
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= radius) {
        icon.data.writeUInt32BE(0xf35858ff, (y * icon.width + x) * 4);
      }
    }
  }
  writeFileSync(`${web}/512-alert.png`, PNG.sync.write(icon));
}

const original = PNG.sync.read(readFileSync(source));
if (original.width !== original.height) throw new Error(`Expected a square logo in ${source}`);
mkdirSync(web, { recursive: true });
copyFileSync(source, `${web}/icon.png`);
for (const size of iconSizes) {
  const icon = resize(original, size);
  writeFileSync(`${web}/${size}.png`, PNG.sync.write(icon));
  if (size === 512) writeAlertIcon(icon);
}
console.log('Generated web icons from ' + source);
