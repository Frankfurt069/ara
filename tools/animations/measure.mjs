// node tools/animations/measure.mjs <clip.glb ...>  Step table of a source clip: height and forward position of both feet, pelvis, chest and hands.
import { sampleClip } from './source.mjs';
for (const p of process.argv.slice(2)) {
  const c = await sampleClip(p), f = c.frames, dt = c.duration / c.n; console.log(`\n${c.name} ${c.duration.toFixed(3)}s n=${c.n} seam=${Math.max(...Object.keys(f[0]).map((b) => f[0][b].q.angleTo(f[c.n][b].q))).toFixed(3)} rad`);
  for (const s of ['l', 'r']) { const lo = Math.min(...f.map((x) => x[`foot_${s}`].p.y)), v = []; for (let i = 0; i < c.n; i++) { const a = f[i][`foot_${s}`].p, b = f[i + 1][`foot_${s}`].p, t = Math.min(f[i][`ball_${s}`].p.y, f[i + 1][`ball_${s}`].p.y); if (a.y < lo + 0.02 && b.y < lo + 0.02) v.push([(b.x - a.x) / dt, (b.z - a.z) / dt]); } console.log(s, 'low', lo.toFixed(3), 'stance v', v.map((x) => x.map((y) => y.toFixed(1)).join('/')).join(' ')); }
  const y = f.map((x) => x.pelvis.p.y), e = f.map((x) => { const u = x.spine_03.p.clone().sub(x.pelvis.p); return Math.atan2(-u.z, u.y); }), h = f.map((x) => { const r = x.upperarm_r.p.clone().sub(x.upperarm_l.p); return Math.atan2(-r.z, r.x); });
  console.log('pelvis y', Math.min(...y).toFixed(2), Math.max(...y).toFixed(2), 'lean', Math.min(...e).toFixed(2), Math.max(...e).toFixed(2), 'chest yaw', Math.min(...h).toFixed(2), Math.max(...h).toFixed(2), 'travel', f[c.n].pelvis.p.clone().sub(f[0].pelvis.p).toArray().map((x) => x.toFixed(2)).join(' '));
}
