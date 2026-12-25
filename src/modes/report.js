// Reports a failure once per place and lets the game go on. guard(where, fn, fallback) runs fn and returns fallback when it throws.
export function createReporter(ctx) {
  const seen = new Set();
  const report = (where, error) => {
    if (seen.has(where)) return;
    seen.add(where); console.error(`[mode ${where}]`, error);
    ctx.errors?.push({ name: `mode/${where}`, message: String(error?.stack || error) });
  };
  report.guard = (where, fn, fallback) => { try { return fn(); } catch (error) { report(where, error); return fallback; } };
  return report;
}
