import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));

// The gamepad is 198 units wide and the view box 512: the first scale leaves a margin around it, and the second keeps it
// inside the central circle that every Android icon mask leaves visible.
const GAMEPAD_SCALE = 2.15;
const MASKABLE_GAMEPAD_SCALE = 1.75;

/** The gamepad of site-design/logo.svg. */
function createIconSvg({ sizePixels, cornerRadius, gamepadScale }) {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${sizePixels}" height="${sizePixels}" viewBox="0 0 512 512">
  <defs><linearGradient id="background" x2="0" y2="1"><stop stop-color="#ffd83d"/><stop offset="1" stop-color="#ff9a1f"/></linearGradient></defs>
  <rect width="512" height="512" rx="${cornerRadius}" fill="url(#background)"/>
  <g transform="translate(256 256) scale(${gamepadScale}) translate(-100 -75)">
    <path d="M62 30h76c34 0 52 26 56 62 4 30-26 42-46 20l-10-11H62l-10 11C32 134 2 122 6 92c4-36 22-62 56-62z" fill="#ffffff" stroke="#14306b" stroke-width="9" stroke-linejoin="round"/>
    <path d="M64 38h72c29 0 45 20 49 46-34 14-136 14-170 0 4-26 20-46 49-46z" fill="#eaf4ff"/>
    <path d="M50 54h12v10h10v12H62v10H50V76H40V64h10z" fill="#ff4d5e"/>
    <circle cx="144" cy="70" r="15" fill="#1ea0ff"/>
    <circle cx="139" cy="65" r="4.5" fill="#ffffff"/>
    <path d="M80 78q20 20 40 0" fill="none" stroke="#14306b" stroke-width="7" stroke-linecap="round"/>
  </g>
</svg>`;
}

const appIcons = [
  { fileName: 'app-icon-192.png', sizePixels: 192, cornerRadius: 100, gamepadScale: GAMEPAD_SCALE },
  { fileName: 'app-icon-512.png', sizePixels: 512, cornerRadius: 100, gamepadScale: GAMEPAD_SCALE },
  { fileName: 'app-icon-maskable-512.png', sizePixels: 512, cornerRadius: 0, gamepadScale: MASKABLE_GAMEPAD_SCALE },
  // Square corners: iOS rounds the icon itself and paints transparent corners black.
  { fileName: 'apple-touch-icon.png', sizePixels: 180, cornerRadius: 0, gamepadScale: GAMEPAD_SCALE },
];

await mkdir(publicDirectory, { recursive: true });
for (const { fileName, ...iconShape } of appIcons) {
  await sharp(Buffer.from(createIconSvg(iconShape))).png().toFile(`${publicDirectory}${fileName}`);
  console.log(`Created public/${fileName}`);
}
