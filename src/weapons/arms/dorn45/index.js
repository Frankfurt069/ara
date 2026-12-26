// DORN 45, full-size .45 pistol. Model: tools/weapons/dorn45/dorn45.py. Nodes besides the usual ones: std_barrel, std_muzzle (thread cap), std_optic (cover plate), hammer, safety, catch, release.
// Parts that are coupled in the real mechanism follow the slide here, whoever moves it (recoil, reload, anim.js):
// the barrel unlocks and drops at the rear, the hammer is pushed back and stays cocked. An anim.js that turns the hammer itself is left alone.
const UNLOCK = 0.003, DROP = 0.036, BACK = 0.004, COCK = 0.95;
export default {
  model: true, third: true, sets: { main: 4096 },
  create(weapon) {
    const { bolt, hammer } = weapon.parts, barrel = weapon.by.std_barrel ?? null, rest = barrel ? { x: barrel.rotation.x, z: barrel.position.z } : null; let cocked = false;
    return {
      update() {
        const back = Math.max(0, bolt.position.z - bolt.userData.rest.pos.z), open = Math.min(1, Math.max(0, back - UNLOCK) / 0.006);
        if (barrel) { barrel.rotation.x = rest.x + DROP * open; barrel.position.z = rest.z + Math.min(back, BACK); }
        if (back > 0.012) cocked = true;
        if (hammer.quaternion.equals(hammer.userData.rest.quat)) hammer.rotateX((cocked ? COCK : 0) + (back > 0.02 ? 0.12 : 0));
      },
    };
  },
};
