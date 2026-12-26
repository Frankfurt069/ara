// Import in main.js before any material is built. Three built-in shader parts are replaced, so that the picture stands still while the camera moves:
import { ShaderChunk } from 'three';
function swap(chunk, from, to) { const at = ShaderChunk[chunk].indexOf(from); if (at < 0) console.warn(`[steady] ${chunk} has changed, check after the three.js update`); else ShaderChunk[chunk] = ShaderChunk[chunk].slice(0, at) + to + ShaderChunk[chunk].slice(at + from.length); }
// 1. three turns the five shadow taps by a noise that hangs on the pixels of the screen, so it crawls through every soft shadow edge. Narrow edges (sun of the
// world, sun on the weapon) get a fixed set of taps, each already smoothed by the card. Wide ones keep the noise, because fixed taps would show as steps there.
swap('shadowmap_pars_fragment', 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;', 'float phi = shadowRadius > 2.0 ? interleavedGradientNoise( gl_FragCoord.xy ) * PI2 : 0.6;'); // the first place: sun and spot lights
// 2. Leaves with samples (multisample.js): the same soft rim, but without a step of no width, which is undefined.
swap('alphatest_fragment', 'smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a )', 'clamp( ( diffuseColor.a - alphaTest ) / max( fwidth( diffuseColor.a ), 0.01 ), 0.0, 1.0 )');
// 3. A mirror of the sun on one tiny bump can be thousands of times brighter than white. Such a pixel comes and goes with every step, and the bloom makes a flashing star of it.
swap('opaque_fragment', 'vec4( outgoingLight, diffuseColor.a )', 'vec4( min( outgoingLight, vec3( 24.0 ) ), diffuseColor.a )');
