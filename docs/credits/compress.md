# Texture compression

Tools and code
- Basis Universal 2 transcoder (`public/textures-gpu/basis/`), Binomial LLC, Apache License 2.0, github.com/BinomialLLC/basis_universal, folder `webgl/transcoder/build`, branch master, fetched 2026-12-25. A shim of a few lines is appended to the JavaScript file by `tools/compress/transcoder.mjs`; the licence text is next to it.
  sha256 before the shim: js `40e3c544d5e1ffe11d02194883f50b3e2373e8a4cb930e53ce47e507aaad6b19`, wasm `f8c22497bcbd26c50b8fbd1789f07e2e19f3ac45850bd42b0f73ca9ec04093a0`.
- Encoder: npm `ktx2-encoder` 0.6.0 (MIT), which carries the Basis Universal 2 encoder (Apache 2.0). Only used while building, installed in `tools/compress/node_modules`.

Pictures: no new sources. `public/textures-gpu/` holds compressed copies of files in `public/textures/` and `public/models/characters/textures/`; their sources and licences are in base.md, map.md and characters.md.

Use
    npm install --prefix tools/compress           once
    node tools/compress/build.mjs --seconds 90    after textures changed; repeat until it says nothing is left
    node tools/compress/compare.mjs out.png Metal063 orm etc1s:255:2 xubc7:70     crops side by side
    node tools/compress/glb.mjs in.glb out.glb 2048                               pictures inside a model
    node tools/compress/test/run.mjs <outDir> Metal063 [--break transcoder|files|corrupt|worker]     browser test
