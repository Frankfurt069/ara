// The map materials. name: { set: folder in public/textures, tile: metres per repeat, ...options read by surface.js / materials.js }
//   color, metalness   multiply the texture values      wet 0..1  puddles on floors      salt  bleaches towards white
const m = (set, tile, options = {}) => ({ set, tile, ...options });
export const MATERIALS = {
  asphalt: m('Asphalt031', 4, { wet: 0.75 }), yard: m('Concrete048', 5, { wet: 0.6, slabs: 4 }), concrete: m('Concrete034', 3.5, { color: 0xcfc8ba }), concreteDark: m('Concrete047A', 3),
  brick: m('Bricks097', 2.6), brickOld: m('Bricks102', 2.6), plaster: m('Plaster007', 3), plasterTeal: m('Plaster002', 3, { color: 0x6fa39c }),
  metal: m('Metal049A', 1.6, { color: 0xa9b0b2 }), rust: m('Metal055A', 2), steel: m('Metal063', 1.5), paintTeal: m('Metal063', 2, { color: 0x2f6f6c, metalness: 0.25 }),
  paintOchre: m('Metal063', 2, { color: 0xb9772e, metalness: 0.25 }), wood: m('Wood094', 1.8), woodDark: m('Wood095', 1.8), rock: m('Rock063', 3),
  sandbag: m('Ground054', 0.9, { color: 0x857d6c }), salt: m('Ground054', 3, { color: 0xf4f1ea, salt: true }), dirt: m('Ground037', 3),
};
export const definition = (name) => MATERIALS[name] ?? MATERIALS.concrete;
