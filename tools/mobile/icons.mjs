// node tools/mobile/icons.mjs     Home screen icons from the ARA mark (src/ui/shell/icons.js) into public/mobile/.
import sharp from 'sharp'; import path from 'node:path';
const out = path.resolve(import.meta.dirname, '../../public/mobile'), svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="M0 0h96v96H0z" fill="#0a1719"/><g transform="translate(20 20) scale(1.1667)"><path d="M0 0h38v10h10v38H0z" fill="#eaf0ee"/><path d="M8 10h22v8h10v22H8z" fill="#12756f"/><path d="M16 20h9v6h7v6H16z" fill="#0a1719"/></g></svg>`;
for (const n of [180, 192, 512]) await sharp(Buffer.from(svg), { density: 600 }).resize(n, n).png().toFile(`${out}/icon-${n}.png`);
