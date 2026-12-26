// The objects of the workshops, rooms and yards. Same tools as recipes.js.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
import { vary, rnd } from '../arch/shapes.js';
import { RECIPES as R, sheet, hangingHide, pile, sack, bottle, wheel, OLD, PALE, DARK, CUT, RED } from './recipes.js';
const H = Math.PI / 2, T = Math.PI * 2;
