import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));

// The face spans 382 of the 512 units of the view box, so a scale of 0.75 keeps it inside
// the central 60% that every Android icon mask leaves visible.
const MASKABLE_FACE_SCALE = 0.75;

function createIconSvg({ sizePixels, cornerRadius, faceScale }) {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${sizePixels}" height="${sizePixels}" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${cornerRadius}" fill="#bfe6ff"/>
  <g transform="translate(256 256) scale(${faceScale}) translate(-256 -262)">
    <ellipse cx="256" cy="262" rx="150" ry="145" fill="#e8b06a"/>
    <ellipse cx="118" cy="236" rx="48" ry="104" fill="#8a5a34" transform="rotate(14 118 236)"/>
    <ellipse cx="394" cy="236" rx="48" ry="104" fill="#8a5a34" transform="rotate(-14 394 236)"/>
    <path d="M232 330 h48 v34 a24 24 0 0 1 -48 0 z" fill="#f07a86"/>
    <ellipse cx="256" cy="312" rx="80" ry="56" fill="#fff4e2"/>
    <ellipse cx="256" cy="284" rx="30" ry="21" fill="#2b2b2b"/>
    <path d="M256 302 v18 M256 320 q-20 22 -40 4 M256 320 q20 22 40 4" fill="none" stroke="#2b2b2b" stroke-width="8" stroke-linecap="round"/>
    <circle cx="200" cy="226" r="19" fill="#2b2b2b"/>
    <circle cx="312" cy="226" r="19" fill="#2b2b2b"/>
    <circle cx="206" cy="219" r="6" fill="#ffffff"/>
    <circle cx="318" cy="219" r="6" fill="#ffffff"/>
  </g>
</svg>`;
}

const appIcons = [
  { fileName: 'app-icon-192.png', sizePixels: 192, cornerRadius: 100, faceScale: 1 },
  { fileName: 'app-icon-512.png', sizePixels: 512, cornerRadius: 100, faceScale: 1 },
  { fileName: 'app-icon-maskable-512.png', sizePixels: 512, cornerRadius: 0, faceScale: MASKABLE_FACE_SCALE },
  // Square corners: iOS rounds the icon itself and paints transparent corners black.
  { fileName: 'apple-touch-icon.png', sizePixels: 180, cornerRadius: 0, faceScale: 1 },
];

await mkdir(publicDirectory, { recursive: true });
for (const { fileName, ...iconShape } of appIcons) {
  await sharp(Buffer.from(createIconSvg(iconShape))).png().toFile(`${publicDirectory}${fileName}`);
  console.log(`Created public/${fileName}`);
}
