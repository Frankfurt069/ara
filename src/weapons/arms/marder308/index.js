// Marder 308: finished model. Built by tools/weapons/marder308/marder308.py; nodes and sockets come from the GLB.
// Moving nodes: bolt (98 mm back), charge (90 mm back), trigger, safety (lever forward = fire, 180 degrees back about X = safe), catch (about its rod along Z), release (2 mm to the left),
// dustcover (rests open, closes with about 170 degrees round its rod), magazine (straight down out of the well).
export default { model: true, third: true, sets: { main: 4096 },
  view: { hip: [0.114, -0.172, -0.285] } }; // closer than the default, so that cheek rest and butt leave the picture
