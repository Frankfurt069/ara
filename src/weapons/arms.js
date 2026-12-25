// Hook "arms" (specialist: arms). Basic version: nothing is drawn. See hooks.js for the interface.
// Attach meshes to weapons.rig.view (camera space). Each frame weapons.rig.hands.r and .l hold the wrist targets in final pose:
// call hands.r.updateWorldMatrix(true, false) and read matrixWorld (the view group sits at the origin with the camera's rotation).
export function create() { return {}; }
