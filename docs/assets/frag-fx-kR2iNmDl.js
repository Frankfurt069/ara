var e=`# Frag explosion

Files: \`src/fx/explosion.js\`, \`src/fx/explosion/\`, \`public/fx/explosion/\`.

No outside pictures, videos, models or code. Everything is made in this project:
- Blast, air burst and dust puffs: gas simulation and six-way light in \`src/fx/explosion/tools/blast.c\`, packed by \`pack.py\`.
- Scorch marks: noise and height fields, \`src/fx/explosion/tools/bake_marks.py\`.
- Stones, splinters and steel pieces: built in code, \`src/fx/explosion/debris.js\`. The stones use the normal map of ambientCG Concrete048 (CC0), already in the project.
- Compression: Basis Universal encoder in \`tools/compress\` (see compress.md).

Rebuild, in an empty work folder W (about 20 minutes on a free machine):

    gcc -O3 -march=native -ffast-math -fopenmp src/fx/explosion/tools/blast.c -o W/blast -lm
    cd W; R=/home/user/ara/src/fx/explosion/tools/run.sh
    $R ./blast ground1 ground 1 152 30 1.5 "0"; $R ./blast air1 air 3 128 14 1.2 "0"
    $R ./blast puff1 puff 1 128 3 1.0 "0 1 2 3"; $R ./blast puff2 puff 2 128 3 1.0 "0 1 2 3"
    python -I src/fx/explosion/tools/pack.py W W; python -I src/fx/explosion/tools/bake_marks.py W
    node src/fx/explosion/tools/encode.mjs W

blast.b and the normal and orm marks are kept in 2K only, WebP fallbacks in 1K (12 MB in all).
`;export{e as default};