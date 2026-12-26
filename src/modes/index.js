// ctx.mode: which game is played and in which state it is. Overview and interface for new modes: src/modes/README.md
import { createDebug } from './debug.js';
import { createRegistry } from './registry.js';
import { createFlow } from './flow.js';
import { loadProgress } from './progressHook.js';
import { createReporter } from './report.js';

const files = import.meta.glob(['./tdm.js', './training.js', './progress.js']);

export async function create(ctx) {
  const report = createReporter(ctx), registry = await createRegistry(files, report, ctx.world?.info);
  const mode = createFlow(ctx, registry, report);
  ctx.debug = createDebug(ctx, mode);
  mode.progress = await loadProgress(files['./progress.js'], mode, ctx, report);
  // Test hook: ?autostart=1 starts at once. Also &mode=<id>, &round=<n>, &god=1. ?skirmish=<n> asks for the loose enemies of the AI system.
  const { params } = ctx;
  if (params?.has('autostart')) mode.start(params.get('mode') ?? (params.has('skirmish') ? 'frei' : undefined), { round: Number(params.get('round')) || 1 });
  return mode;
}
