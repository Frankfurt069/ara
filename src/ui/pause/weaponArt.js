// Side views of the weapons come from the kill feed part. Without that part the screens show the names only.
let glyph = null;
for (const load of Object.values(import.meta.glob('../feed/glyphs.js'))) load().then((m) => { glyph = m.glyph ?? null; }, () => {});
export function weaponArt(id) { try { const el = glyph?.(typeof id === 'string' ? id : id?.id); el?.classList.add('gun-art'); return el ?? null; } catch { return null; } }
