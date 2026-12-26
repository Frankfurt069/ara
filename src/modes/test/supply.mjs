// node src/modes/test/supply.mjs   Refills of ammunition and grenades with the real weapon rules.
import assert from 'node:assert/strict';
import { Events } from '../../core/events.js';
import { Machine } from '../../weapons/machine.js';
import { GRENADES } from '../../weapons/data.js';
import { resupply } from '../supply.js';

function setup() {
  const events = new Events(), log = [], machine = new Machine({ shot() {}, empty() {}, phase() {}, switched() {}, melee() {}, thrown() {} });
  events.on('mode:supply', (e) => log.push(e));
  return { log, machine, ctx: { events, player: { alive: true, armor: 0, maxArmor: 50 }, weapons: { get slots() { return machine.slots; }, get grenades() { return machine.grenades; }, data: { GRENADES } } } };
}
const tests = {
  'a used grenade counts down and comes back'() {
    const { ctx, machine, log } = setup(), idle = { slot: -1, cycle: 0 };
    assert.deepEqual({ ...machine.grenades }, { frag: GRENADES.frag.count, smoke: GRENADES.smoke.count });
    for (let i = 0; i < 60; i++) machine.tick(1 / 60, idle, {});
    for (let i = 0; i < 30; i++) machine.tick(1 / 60, { ...idle, smoke: true }, {});
    for (let i = 0; i < 60; i++) machine.tick(1 / 60, idle, {});
    assert.equal(machine.grenades.smoke, GRENADES.smoke.count - 1);
    assert(resupply(ctx, 1, { grenades: 1 })); assert.equal(machine.grenades.smoke, GRENADES.smoke.count); assert.equal(log[0].grenades.smoke, 1);
    assert(!resupply(ctx, 1, { grenades: 1 }), 'full: nothing to give'); assert.equal(log.length, 1);
  },
  'small deliveries add up, never above the full count'() {
    const { ctx, machine } = setup(); machine.grenades.frag = machine.grenades.smoke = 0; const seen = [];
    for (let i = 0; i < 12; i++) { resupply(ctx, 0.2); seen.push([machine.grenades.frag, machine.grenades.smoke].join('/')); }
    assert.equal(seen[1], '0/0'); assert.equal(seen[2].split('/')[0], '1'); assert.equal(machine.grenades.frag, GRENADES.frag.count); assert.equal(machine.grenades.smoke, GRENADES.smoke.count);
    machine.grenades.frag--; resupply(ctx, 0.2); assert.equal(machine.grenades.frag, GRENADES.frag.count - 1, 'nothing is saved up while the pouch is full');
  },
  'one kind alone, zero, nothing broken without weapons'() {
    const { ctx, machine } = setup(); machine.grenades.frag = machine.grenades.smoke = 0;
    resupply(ctx, 1, { grenades: { smoke: 1 } }); assert.deepEqual({ ...machine.grenades }, { frag: 0, smoke: 1 });
    resupply(ctx, 1, { grenades: 0 }); assert.equal(machine.grenades.frag, 0);
    assert.equal(resupply({ events: new Events() }, 1, { grenades: 1, armor: 50 }), false);
  },
  'reserve and armour'() {
    const { ctx, machine, log } = setup(), s = machine.slots[0], mag = s.ammo; s.reserve = 0;
    resupply(ctx, 1, { armor: 80 }); assert.equal(s.reserve, s.stats.reserve); assert.equal(s.ammo, mag); assert.equal(ctx.player.armor, 50); assert.equal(log[0].armor, 50);
  },
};
let failed = 0; for (const [name, fn] of Object.entries(tests)) { try { fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, e.stack.split('\n').slice(0, 5).join('\n')); } } process.exitCode = failed ? 1 : 0;
