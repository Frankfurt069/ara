var e=`# Audio: voices, calls, control room
Files in public/audio/voices/. Cries, breath and death: tools/audio/voices.py. Spoken German calls: tools/audio/callouts.py. Nobody was recorded for ARA and no real person's voice is copied.

| Used for | Source | Licence |
|---|---|---|
| Vowels of the cries, all spoken sentences | Kokoro-82M (hexgrad), text-to-speech model, run locally (npm kokoro-js 1.2.1, kokoro-q8-shards 1.0.0). Every speaker here is a mixture of two or three of its synthetic voices. The model is no CC0 source; its licence allows free use of what it speaks | Apache-2.0 |
| Breaths in \`player_breath.ogg\` | "breath-3" of OpenGameArt, in npm game-sound-effects 0.2.6 | CC0 1.0 |
| Key click of the radio | Ben Burnes, "bb - Toolbox Rummaging (Sept 2021)": Flashlight Clicky 1 and 2 | CC0 1.0 |
| Hiss, squelch, turbulence, pitch, radio filter | Made in code, own work | own |

Only used as listeners while choosing takes, nothing of them is in the game: YAMNet (Apache-2.0), OpenAI Whisper small (MIT, npm @tabatajahoda/clapia-whisper-small-p0 to p3).
Tools: onnxruntime (MIT), faster-whisper (MIT), WORLD through pyworld (MIT, modified BSD).

\`ui.announce\`, \`ui.warn\`, \`ui.count\` are built in tools/audio/ui.py from the recordings listed in audio-ui.md (CC0).
No CC0 recording of German military calls was reachable from here; the CC0 Thorsten voice would be a natural replacement for the raw sentences.
`;export{e as default};