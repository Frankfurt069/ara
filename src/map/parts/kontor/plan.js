// Rooms of the Kontor as rectangles between the wall faces. The walls themselves come from the layout; from both together shell.js finds which finish belongs on which side of which wall.
// wall: material; tile: [height, material] below it; skirt, floor, ceil: materials; panels: height of a suspended ceiling, gone: share of its panels that are missing
export const rooms = (k) => {
  const g = k.floorY + 0.006, u = k.upperY, [x0, x1, z0, z1] = [k.footprint[0] + 0.2 + k.lining, k.footprint[1] - 0.2 - k.lining, k.footprint[2] + 0.2 + k.lining, k.footprint[3] - 0.2 - k.lining], room = (id, floor, rects, o) => ({ id, floor, y: floor ? u : g, top: floor ? k.height - 0.03 : u - 0.3, rects, skirt: 'swOak', ceil: 'swCeil', ...o });
  return [
    room('hall', 0, [[x0, 23.92, -25.52, -20.42], [x0, 23.92, -20.42, -18.28], [21.08, 23.92, -18.28, z1], [23.92, 27.92, -20.42, z1]], { wall: 'swOffice', floorMat: 'koTileFloor', skirt: 'swBlack' }),
    room('corridor', 0, [[27.92, x1, -20.42, -17.18]], { wall: 'swOffice', floorMat: 'swLino', skirt: 'swBlack', panels: 2.74, gone: 0.16 }),
    room('wages', 0, [[x0, 20.92, -18.12, z1]], { wall: 'swOfficeOchre', floorMat: 'swLino' }),
    room('archive', 0, [[x0, 23.92, z0, -25.68]], { wall: 'swPlaster', floorMat: 'swFloor', skirt: null }),
    room('lab', 0, [[24.08, 32.52, z0, -24.38]], { wall: 'swPlaster', tile: [1.5, 'koTile'], floorMat: 'koTileFloor', skirt: null }),
    room('samples', 0, [[24.08, 32.52, -24.22, -20.58]], { wall: 'swPlaster', floorMat: 'swLino', skirt: 'swBlack' }),
    room('kitchen', 0, [[28.08, 32.92, -17.02, z1]], { wall: 'swOfficeOchre', floorMat: 'swLino' }),
    room('wash', 0, [[33.08, x1, -17.02, z1]], { wall: 'swPlaster', tile: [1.8, 'koTile'], floorMat: 'koTileFloor', skirt: null }),
    room('stairs', 0, [[32.68, x1, z0, -20.58]], { wall: 'swOffice', floorMat: 'koTileFloor', skirt: 'swBlack', hole: true }),
    room('office', 1, [[x0, 23.92, z0, -22.08]], { wall: 'swOfficeOchre', floorMat: 'swParquet', panels: 6.42, gone: 0.13 }),
    room('drawing', 1, [[24.08, 32.52, z0, -22.08]], { wall: 'swOffice', floorMat: 'swParquet' }),
    room('boss', 1, [[x0, 20.92, -21.92, z1]], { wall: 'swWallpaper', floorMat: 'swParquet', cornice: true }),
    room('front', 1, [[21.08, 27.12, -21.92, z1]], { wall: 'swWallpaper', floorMat: 'swParquet' }),
    room('landing', 1, [[27.28, 32.68, -21.92, -18.68], [32.68, x1, -22.6, -18.68]], { wall: 'swOffice', floorMat: 'swLino', skirt: 'swBlack' }),
    room('well', 1, [[32.68, x1, z0, -22.6]], { wall: 'swPlaster', skirt: null, floorMat: null }),
    room('meeting', 1, [[27.28, x1, -18.52, z1]], { wall: 'swPlaster', floorMat: 'swParquet', panels: 6.42, gone: 0.1, wainscot: 1.05 }),
  ];
};
