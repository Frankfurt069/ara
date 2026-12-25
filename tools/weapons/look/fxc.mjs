// Checks shaders written by lab.mjs --dump or preview.mjs --dump: text rules plus Microsoft's compiler, both from tools/test/shader-check.mjs.
//   tools/test/heavy.sh node tools/weapons/look/fxc.mjs <dump folder> [work folder]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.resolve(process.argv[2]), work = path.resolve(process.argv[3] ?? `${dir}/../fxc`); fs.mkdirSync(work, { recursive: true });
// The check knows only finished builds. A copy that also hands out its compile function takes single shaders.
const shared = '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/shader-check/fxc'; process.env.ARA_FXC ??= shared; process.env.ARA_CHECK_DIR = work;
const copy = `${work}/check.mjs`; fs.writeFileSync(copy, `${fs.readFileSync(`${here}/../../test/shader-check.mjs`, 'utf8')}\nexport { compile };\n`); const { compile, rules } = await import(pathToFileURL(copy));
const list = fs.readdirSync(dir).filter((f) => /\.(vert|frag)$/.test(f)).map((f) => ({ id: f.replace('.', '-'), stage: f.slice(-4), source: fs.readFileSync(`${dir}/${f}`, 'utf8') })); fs.rmSync(`${work}/compiled.json`, { force: true });
let bad = 0; for (const s of list) for (const v of rules(s.source, s.stage)) if (v.level === 'error') { const code = s.source.split('\n')[v.line - 1]?.trim().slice(0, 140); console.log(`rule ${v.rule}  ${s.id}: ${code}`); if (/lk[A-Z]/.test(code)) bad++; }
const r = await compile(list); for (const s of list) { const c = r[s.id]; if (!c?.ok) bad++; console.log(`${c?.ok ? 'ok  ' : 'FAIL'} ${s.id}  tries ${c?.tries} instructions ${c?.instr} ${c?.ms} ms ${c?.ok ? '' : c?.log}`); }
console.log(bad ? `${bad} problems` : `${list.length} shaders accepted`); process.exit(bad ? 1 : 0);
