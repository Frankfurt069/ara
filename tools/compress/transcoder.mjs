// Installs the Basis Universal 2 transcoder into public/textures-gpu/basis.
//   node tools/compress/transcoder.mjs <folder with basis_transcoder.js, basis_transcoder.wasm and LICENSE from github.com/BinomialLLC/basis_universal/webgl/transcoder/build>
// The transcoder that ships with three.js is version 1 and cannot read XUBC7. KTX2Loader asks a file only for isUASTC / isETC1S / isHDR;
// XUBC7 goes down the UASTC path there (BC7 first), so the shim below answers for it.
// This build also ignores the wasmBinary that KTX2Loader hands to its workers and would fetch the file from a blob: address, so the shim starts it from memory. Nothing in three.js is changed.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const from = process.argv[2], to = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/textures-gpu/basis');
const SHIM = `
/* ARA: lets three.js KTX2Loader read XUBC7 files. Added by tools/compress/transcoder.mjs, everything above is unmodified. */
;(function(){var make=BASIS;BASIS=function(m){if(m.wasmBinary)m.instantiateWasm=function(imports,done){WebAssembly.instantiate(m.wasmBinary,imports).then(function(r){done(r.instance)})};var ready=m.onRuntimeInitialized;m.onRuntimeInitialized=function(){var p=m.KTX2File.prototype,u=p.isUASTC;p.isUASTC=function(){return !!(u.call(this)||this.isXUBC7())};ready&&ready()};return make(m)}})();
`;
fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(path.join(to, 'basis_transcoder.js'), fs.readFileSync(path.join(from, 'basis_transcoder.js'), 'utf8') + SHIM);
fs.copyFileSync(path.join(from, 'basis_transcoder.wasm'), path.join(to, 'basis_transcoder.wasm')); fs.copyFileSync(path.join(from, 'LICENSE'), path.join(to, 'LICENSE.txt')); console.log('installed in', to);
