# Mix (balance, ducking, priorities, loudness check)
Everything in this part is our own code: `src/audio/mix.js`, `src/audio/mix-table.json`, `src/audio/worklets/mix-ducker.js`,
`tools/audio/mix.py`, `tools/audio/mix-render.mjs`, `tools/audio/mix-harness.*`, `tools/audio/mix-scenes/`. It adds no sound files, so there is no third-party source to name.
The loudness measurement follows the public recommendation ITU-R BS.1770 (K-weighting, gating, true peak).
