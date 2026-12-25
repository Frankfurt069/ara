var e=`# Credits: vista air (src/map/vista/air.js)

| File | Source | Licence |
| --- | --- | --- |
| public/vista/air/shade.webp (red channel), public/vista/air/clouds.webp | Clouds cut out of the sky photo "Kloofendal 48d Partly Cloudy (Pure Sky)", asset id \`kloofendal_48d_partly_cloudy_puresky\`, polyhaven.com | CC0 |
| public/vista/air/shade.webp (green and blue channel) | Generated noise, tools/vista/air/build.py | own work |
| Gull and cormorant mesh, flight, haze shader | Written in src/map/vista/air.js | own work |

Rebuild: \`python tools/vista/air/build.py <kloofendal_48d_partly_cloudy_puresky.hdr, 4k> public/vista/air\` (needs numpy, scipy, pillow).
\`tools/vista/air/preview.html\` and \`preview.js\` show the air over a stand-in land; they are not part of the game.
`;export{e as default};