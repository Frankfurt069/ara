"""Three men of the Salzwacht, as weights of the CC0 MakeHuman shape targets.
All share the rig, the rest pose and nearly the same skull, neck base and wrists, so uniforms, helmets and clips can be swapped.
BODIES[id] can be handed to pipeline/mhlib.Human(...) to dress the same body."""
import sys, os
PIPE = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../src/characters/pipeline')
sys.path.insert(0, PIPE)
from presets import macro

def both(name, w, skew=0.0):
    """left and right target; skew makes the face slightly uneven, as real ones are"""
    folder, rest = name.split('/')
    return {f'{folder}/l-{rest}': w * (1 + skew), f'{folder}/r-{rest}': w * (1 - skew)}

def mix(*parts):
    out = {}
    for p in parts:
        for k, v in p.items(): out[k] = out.get(k, 0) + v
    return out

def faces(**w):
    t = {}
    for k, v in w.items(): t[f'macrodetails/{k}-male-young'] = v
    return t

def base(muscle, weight, height, ideal=.6, **mixes):
    m = macro(muscle=muscle, weight=weight, height=height, ideal=ideal)
    m.pop('macrodetails/caucasian-male-young'); m.update(faces(**(mixes or {'caucasian': 1.0}))); return m

def lids(w, skew=0.0):
    """opens the eyes; the MakeHuman default looks sleepy"""
    return mix(*(both(f'eyes/eye-height{i}-incr', w, skew) for i in (1, 2, 3)))

BODIES = {
    # a: about 30, square jaw, broken nose, light skin. Same macro shape as the first soldier, so everything made for it still fits.
    'a': mix(base(.74, .52, .12, caucasian=1.0), both('cheek/cheek-bones-incr', .45, .1), both('cheek/cheek-volume-decr', .35), lids(.45, .12), both('eyes/eye-eyefold-down', .25), both('eyes/eye-bag-incr', .30, .2),
             both('eyes/eye-push1-in', .15), both('ears/ear-wing-incr', .15, .5), both('ears/ear-scale-decr', .15),
             {'head/head-square': .30, 'head/head-age-incr': .42, 'chin/chin-width-incr': .35, 'chin/chin-prominent-incr': .15, 'chin/chin-cleft-incr': .25, 'nose/nose-hump-incr': .30, 'nose/nose-scale-depth-decr': .35, 'nose/nose-width2-incr': .3,
              'nose/nose-point-width-incr': .2, 'nose/nose-point-down': .15, 'eyebrows/eyebrows-trans-down': .20, 'eyebrows/eyebrows-trans-forward': .10, 'mouth/mouth-scale-horiz-incr': .15, 'mouth/mouth-laugh-lines-in': .35,
              'mouth/mouth-upperlip-volume-decr': .25, 'mouth/mouth-angles-up': .15, 'neck/neck-scale-horiz-incr': .30, 'neck/measure-neck-circ-incr': .15}),
    # b: about 25, lean and tall, long face, darker skin
    'b': mix(base(.72, .46, .15, african=.72, caucasian=.28), both('cheek/cheek-bones-incr', .50, -.1), both('cheek/cheek-volume-decr', .55), both('cheek/cheek-inner-decr', .25), lids(.60, -.1), both('eyes/eye-eyefold-down', .10),
             both('ears/ear-scale-decr', .25), both('ears/ear-lobe-decr', .3),
             {'head/head-oval': .35, 'head/head-rectangular': .20, 'head/head-age-incr': .22, 'chin/chin-bones-incr': .25, 'chin/chin-height-incr': .15, 'chin/chin-prominent-incr': .2, 'nose/nose-scale-depth-decr': .25,
              'eyebrows/eyebrows-trans-down': .25, 'eyebrows/eyebrows-angle-up': .2, 'mouth/mouth-lowerlip-volume-decr': .1, 'mouth/mouth-upperlip-volume-decr': .1, 'nose/nose-width3-incr': .15, 'mouth/mouth-scale-horiz-decr': .1, 'mouth/mouth-laugh-lines-in': .15,
              'neck/neck-scale-horiz-incr': .30}),
    # c: about 42, broad and heavy, round strong face with short beard
    'c': mix(base(.90, .58, .095, caucasian=.62, asian=.38), both('cheek/cheek-bones-incr', .30, .15), both('cheek/cheek-volume-incr', .12), lids(.38, -.15), both('eyes/eye-eyefold-down', .40), both('eyes/eye-bag-incr', .60, .2), both('eyes/eye-epicanthus-out', .3),
             both('ears/ear-lobe-incr', .3), both('ears/ear-wing-incr', .25, -.4), both('eyes/eye-corner2-down', .25),
             {'head/head-square': .20, 'head/head-round': .15, 'head/head-fat-incr': .12, 'head/head-age-incr': .75, 'chin/chin-width-incr': .45, 'chin/chin-bones-incr': .3, 'chin/chin-jaw-drop-decr': .1, 'nose/nose-hump-incr': .2, 'nose/nose-volume-incr': .25, 'nose/nose-width1-incr': .25, 'nose/nose-trans-out': .08,
              'eyebrows/eyebrows-trans-down': .25, 'eyebrows/eyebrows-trans-forward': .15, 'eyebrows/eyebrows-angle-down': .15, 'nose/nose-scale-depth-decr': .2, 'mouth/mouth-laugh-lines-in': .45, 'mouth/mouth-angles-up': .15, 'mouth/mouth-lowerlip-volume-decr': .15,
              'neck/neck-scale-horiz-incr': .45, 'neck/measure-neck-circ-incr': .3, 'torso/torso-muscle-dorsi-incr': .5, 'torso/torso-muscle-pectoral-incr': .5, 'torso/measure-shoulder-dist-incr': .35}),
}
