// Contact sheet of scanned plants: node contact.mjs <workdir> <id> [...]
import { openStage } from './stage.mjs'; import sharp from 'sharp';
const [out, ...ids] = process.argv.slice(2), s = await openStage({ out });
try { for (const id of ids) { const names = await s.page.evaluate((id) => stage.names(id), id); const tiles = [];
  for (const n of names) { const box = await s.page.evaluate(async ([id, n]) => { const { THREE } = stage, o = await stage.plant(id, n), b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), k = Math.max(z.x, z.y, z.z) * 1.04;
      await stage.shoot(o, { center: c.toArray(), dir: [0, 0, 1], w: k, h: k, px: 700, py: 700 }, `contact/${id}.${n}.f`, ['color']); await stage.shoot(o, { center: c.toArray(), dir: [0, 1, 0], up: [0, 0, -1], w: k, h: k, px: 700, py: 700 }, `contact/${id}.${n}.t`, ['color']); return [b.min.toArray(), b.max.toArray()]; }, [id, n]); console.log(id, n, JSON.stringify(box.map((v) => v.map((x) => +x.toFixed(2))))); tiles.push(`${out}/contact/${id}.${n}.f.color.png`, `${out}/contact/${id}.${n}.t.color.png`); }
  const cols = Math.min(6, tiles.length); await sharp({ create: { width: cols * 400, height: Math.ceil(tiles.length / cols) * 400, channels: 3, background: '#445' } }).composite(await Promise.all(tiles.map(async (t, i) => ({ input: await sharp(t).resize(400, 400).toBuffer(), left: (i % cols) * 400, top: Math.floor(i / cols) * 400 })))).png().toFile(`${out}/contact-${id}.png`); }
} finally { await s.close(); }
