#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const { values } = parseArgs({
  options: {
    out: { type: 'string', default: 'public' },
    color: { type: 'string', default: '#1f2937' },
    background: { type: 'string', default: '#ffffff' },
    name: { type: 'string', default: '' },
  },
});

const { out, color, background, name } = values;
const initial = name.trim().slice(0, 1).toUpperCase();
const font = "font-family='Helvetica, Arial, sans-serif' font-weight='700'";

const mark = (size, fg) =>
  initial
    ? `<text x='${size / 2}' y='${size * 0.68}' font-size='${size * 0.56}' ${font} text-anchor='middle' fill='${fg}'>${initial}</text>`
    : `<circle cx='${size / 2}' cy='${size / 2}' r='${size * 0.26}' fill='none' stroke='${fg}' stroke-width='${size * 0.07}'/>` +
      `<circle cx='${size / 2}' cy='${size / 2}' r='${size * 0.09}' fill='${fg}'/>`;

const icon = (size, radius, inset = 0) =>
  `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'>` +
  `<rect width='${size}' height='${size}' rx='${size * radius}' fill='${color}'/>` +
  `<g transform='translate(${size * inset} ${size * inset}) scale(${1 - 2 * inset})'>${mark(size, background)}</g></svg>`;

const share = () => {
  const body = name
    ? `<text x='600' y='350' font-size='96' ${font} text-anchor='middle' fill='${background}'>${name.replace(/[<&]/g, '')}</text>`
    : `<g transform='translate(420 135)'>${mark(360, background)}</g>`;
  return `<svg xmlns='http://www.w3.org/2000/svg' width='1200' height='630'><rect width='1200' height='630' fill='${color}'/>${body}</svg>`;
};

const png = (svg, size) => sharp(Buffer.from(svg)).resize(...size).png().toBuffer();

const ico = (pngBuffer, size) => {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(size, 6);
  header.writeUInt8(size, 7);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(pngBuffer.length, 14);
  header.writeUInt32LE(22, 18);
  return Buffer.concat([header, pngBuffer]);
};

const files = {
  'favicon.svg': icon(64, 0.2),
  'favicon.ico': ico(await png(icon(48, 0.2), [48, 48]), 48),
  'apple-touch-icon.png': await png(icon(180, 0), [180, 180]),
  'og-image.png': await png(share(), [1200, 630]),
  'icons/icon-192.png': await png(icon(192, 0.2), [192, 192]),
  'icons/icon-512.png': await png(icon(512, 0.2), [512, 512]),
  'icons/icon-maskable-512.png': await png(icon(512, 0, 0.1), [512, 512]),
};

mkdirSync(join(out, 'icons'), { recursive: true });
for (const [file, data] of Object.entries(files)) writeFileSync(join(out, file), data);
