// All states by name. A state is { enter(ai, enemy, arg), update(ai, enemy, dt), exit(ai, enemy) }, every part optional.
// enemy.memo is empty on enter; enemy.stateTime counts from 0. Add your own with ai.states.<name> = {...}.
import { patrol } from './patrol.js';
import { advance } from './advance.js';
import { investigate } from './investigate.js';
import { search } from './search.js';
import { engage } from './engage.js';
import { cover } from './cover.js';
import { flank } from './flank.js';
import { suppress } from './suppress.js';
import { grenade } from './grenade.js';
import { evade } from './evade.js';
import { stagger } from './stagger.js';

export const STATES = { patrol, advance, investigate, search, engage, cover, flank, suppress, grenade, evade, stagger };
