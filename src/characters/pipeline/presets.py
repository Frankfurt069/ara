"""Body and face shapes. Every variant shares the rig layout, so clips and gear are interchangeable."""
M = 'macrodetails/'
def macro(muscle=.7, weight=.5, height=.35, ideal=.6, face='caucasian'):
    """muscle, weight 0..1 (0.5 = average); height -1..1; ideal 0..1"""
    t = {M + face + '-male-young': 1.0}
    mus = {'averagemuscle': 1 - abs(muscle - .5) * 2, ('maxmuscle' if muscle > .5 else 'minmuscle'): abs(muscle - .5) * 2}
    wei = {'averageweight': 1 - abs(weight - .5) * 2, ('maxweight' if weight > .5 else 'minweight'): abs(weight - .5) * 2}
    for a, x in mus.items():
        for b, y in wei.items():
            if x * y <= 0: continue
            t[f'{M}universal-male-young-{a}-{b}'] = x * y
            t[f'{M}proportions/male-young-{a}-{b}-idealproportions'] = x * y * ideal
            t[f"{M}height/male-young-{a}-{b}-{'maxheight' if height > 0 else 'minheight'}"] = x * y * abs(height)
    return t
BODIES = {
    'a': {**macro(muscle=.74, weight=.52, height=.12), 'head/head-square': .25, 'chin/chin-width-incr': .3, 'nose/nose-hump-incr': .3, 'cheek/l-cheek-bones-incr': .35, 'cheek/r-cheek-bones-incr': .35, 'head/head-age-incr': .3},
}
