"""Tables of the operator build (see README.md). SRC: finished parts of the makers, WORK: everything this build writes."""
import os, json, sys
HERE = os.path.dirname(os.path.abspath(__file__)); PROJECT = os.path.abspath(HERE + '/../../..')
SRC = os.environ.get('ARA_OPERATORS_SRC', '/tmp/claude-0/s/922367658858/scratchpad/work/operators')
WORK = os.environ.get('ARA_OPERATORS_WORK', SRC + '/assemble/build'); os.makedirs(WORK, exist_ok=True)
VEST = 2048                                                                      # the atlas of the carriers fills the left square of the gear picture
# head: face map, state of the skin; gear: gear picture (1 or 2) and its colours; wear: objects by source file
OPS = {
    'leader': dict(face='beard', state='weathered', gear='1', head=['head_beard_slim', 'eyes_beard', 'lashes_beard', 'tufts_beard'], vests=['vest_leader', 'belt_leader'],
                   headgear=['cap', 'headset', 'headset_band', 'headset_boom', 'headset_cable', 'glove_guard', 'watch'], drape=['shemagh']),
    'scout': dict(face='stubble', state='sweat', gear='1', head=['head_stubble_for_hood', 'eyes_stubble', 'lashes_stubble'], vests=['vest_scout', 'belt_scout', 'pack_scout'],
                  headgear=['cap', 'headset', 'headset_boom', 'glove_guard'], drape=['hood'], fit='hood'),
    'assault': dict(face='goatee', state='dirt', gear='2', head=['head_goatee_for_mask', 'eyes_goatee', 'lashes_goatee'], vests=['vest_assault', 'belt_assault'],
                    headgear=['helmet_cover', 'helmet_rails', 'helmet_shroud', 'helmet_pads', 'helmet_strap', 'counterweight', 'strobe', 'nvg', 'headset', 'headset_arm', 'headset_boom', 'headset_cable', 'glasses', 'glasses_lens', 'glove_guard'], drape=['half_mask']),
    'heavy': dict(face='buzz', state='sweat', gear='2', head=['head_buzz_for_balaclava', 'eyes_buzz', 'lashes_buzz'], vests=['vest_heavy', 'belt_heavy'],
                  headgear=['helmet_full', 'helmet_strap', 'goggles', 'headset_boom'], drape=['balaclava']),
}
GEAR = {'1': dict(width=3328, f='friend_1', a='foe_1'), '2': dict(width=3584, f='friend_2', a='foe_2')}
DRAPE = (1024, 512)                                                              # head cloth in the gear picture
# colours of the head cloth (sRGB, PALETTE.md): team -> (cloth, None = as painted)
CLOTH = {'shemagh': {'f': 'A08F6C', 'a': '6E5836'}, 'hood': {'f': None, 'a': '34363A'}, 'half_mask': {'f': '46483C', 'a': '232527'}, 'balaclava': {'f': '34362F', 'a': '26282A'}}
def parts_of(gear, key): return list(dict.fromkeys(p for o in OPS.values() if o['gear'] == gear for p in o[key]))
