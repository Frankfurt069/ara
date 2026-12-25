// Connects progress.js (points, medals, XP, unlocks). Without that file, or when one of its functions fails, the plain rules apply.
export async function loadProgress(load, mode, ctx, report) {
  let own = null;
  if (load) try { own = (await (await load()).create(mode, ctx)) ?? null; } catch (error) { report('progress', error); }
  const call = (name, fallback, a, b, c) => (typeof own?.[name] === 'function' ? report.guard(`progress.${name}`, () => own[name](a, b, c), fallback) : fallback);
  return {
    own,
    points(reason, base, info) { const n = call('points', base, reason, base, info); return Number.isFinite(n) ? n : base; },
    matchStart(match) { call('matchStart', undefined, match); },
    update(dt) { call('update', undefined, dt); },
    matchEnd(match, result) { call('matchEnd', undefined, match, result); },
  };
}
