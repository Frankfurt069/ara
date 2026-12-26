// node tools/characters/operators/pictures.mjs [filter]   WORK/tex/<set>/<map>.png -> WORK/webp/<set>/<map>.webp (install.sh copies them, tools/compress and tools/mobile make the files the game loads)
import fs from 'node:fs'; import sharp from 'sharp'; sharp.concurrency(2);
const SRC = process.env.ARA_OPERATORS_SRC ?? '/tmp/claude-0/s/922367658858/scratchpad/work/operators', W = process.env.ARA_OPERATORS_WORK ?? `${SRC}/assemble/build`, only = process.argv[2] ?? '';
const HOW = { color: { quality: 86, alphaQuality: 90, smartSubsample: true }, normal: { quality: 88, smartSubsample: true }, orm: { quality: 82, smartSubsample: true } }; let sum = 0;
for (const set of fs.readdirSync(`${W}/tex`)) for (const f of fs.readdirSync(`${W}/tex/${set}`)) { const k = f.slice(0, -4), to = `${W}/webp/${set}/${k}.webp`; if (`${set}/${k}`.includes(only)) { fs.mkdirSync(`${W}/webp/${set}`, { recursive: true }); await sharp(`${W}/tex/${set}/${f}`).webp({ ...HOW[k], effort: 4 }).toFile(to); } const n = fs.statSync(to).size; sum += n; console.log(`${set}/${k}`, n >> 10, 'KB'); }
console.log('together', (sum / 1048576).toFixed(1), 'MB');
