// Lanze 338: finished model. Built by tools/weapons/lanze338/lanze338.py; nodes and sockets come from the GLB.
// The bolt works in two parts: `charge` (body, lugs, handle; child of `bolt`) turns about -Z by 60 degrees counter-clockwise seen from behind, that is rotation.z = +60 degrees,
// then `bolt` (with shroud, cocking piece and `safety`) slides 118 mm to the rear (+Z). Closing runs the other way round.
// safety: lever on the shroud, upright = safe, tip forward = fire (about X). release: paddle behind the magazine, tip forward. catch: bolt stop on the left, turns out about its front edge.
export default { model: true, third: true, sets: { main: 4096 },
  view: { hip: [0.122, -0.172, -0.3] } }; // closer than the default, so that cheek rest and butt leave the picture
