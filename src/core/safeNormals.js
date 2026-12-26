// Import first in main.js. A model with a zero normal or tangent (a collapsed triangle in a corner is enough) gives normalize(0) = NaN,
// and bloom spreads one such pixel over the whole picture: everything turns black. These built-in shader parts divide by a guarded length instead.
import { ShaderChunk } from 'three';
const safe = (x) => `( ( ${x} ) / max( length( ${x} ), 1e-6 ) )`;
function guard(chunk, args) { for (const a of args) { const from = `normalize( ${a} )`; if (!ShaderChunk[chunk].includes(from)) console.warn(`[safeNormals] ${chunk}: "${a}" is gone, check after the three.js update`); ShaderChunk[chunk] = ShaderChunk[chunk].replaceAll(from, safe(a)); } }
guard('normal_vertex', ['transformedNormal', 'transformedTangent', 'cross( vNormal, vTangent ) * tangent.w']);
guard('normal_fragment_begin', ['vNormal', 'vTangent', 'vBitangent']);
