"""The one colour and roughness table of the four operators. Python and JSON (palette.json) say the same; PALETTE.md explains it.
SLOTS: id -> name, roughness low..high (low = worn or greasy spots, high = clean flat), metal, weave, wear colour.   COL[team][operator][slot] = clean mean colour, sRGB hex, BEFORE dirt and occlusion."""
import numpy as np, json
OPS={1:'leader',2:'assault',3:'heavy',4:'scout'}; TEAMS={'f':'own team','a':'Salzwacht (enemies)'}
# id: (name, rough lo, rough hi, metal, what it is for)
SLOTS={
 0:('none',.80,.90,0,'free texels'),
 1:('cordura_main',.80,.92,0,'carrier, chest rig, belt: matte nylon 1000D'),
 2:('cordura_second',.80,.92,0,'pouches that differ from the carrier, dump pouch, backpack'),
 3:('webbing',.70,.84,0,'MOLLE bands, straps, slings: a little smoother and lighter than cordura'),
 4:('elastic',.76,.88,0,'shock cord, elastic loops, cummerbund'),
 5:('polymer_black',.42,.62,0,'buckles, radio, headset cups, goggle frame; scratches rougher and lighter'),
 6:('polymer_team',.45,.65,0,'magazines, holster, hard knuckles, knee pad caps in the team colour'),
 7:('metal_painted',.45,.62,0,'NVG shroud, helmet bolts; paint, edges show slot 8'),
 8:('metal_bare',.28,.45,1,'worn edges, snap hooks, magazine lips'),
 9:('rubber',.62,.80,0,'soles, cable jackets, PTT, ear cushions'),
 10:('helmet_shell',.55,.72,0,'painted shell with fine grain'),
 11:('helmet_cover',.84,.94,0,'fabric cover, uses the camouflage'),
 12:('rail',.48,.62,0,'helmet rails'),
 13:('lens',.05,.12,0,'ballistic glasses, goggles; dust makes it .35 at the rim'),
 14:('foam',.88,.96,0,'pads inside helmet and carrier, microphone windscreen'),
 15:('leather',.55,.75,0,'glove palm, boot'),
 16:('knit',.88,.97,0,'balaclava, cap, half mask'),
 17:('scarf',.88,.96,0,'shemagh ground'),
 18:('scarf_mark',.88,.96,0,'shemagh pattern'),
 19:('accent',.72,.86,0,'THE team colour: arm band, helmet band, marker strip. The only saturated colour'),
 20:('tourniquet',.70,.82,0,'tourniquet band and windlass, black or orange-brown'),
 21:('chemlight',.25,.40,0,'chem light tube'),
 22:('velcro',.92,.98,0,'loop fields'),
 23:('patch_mark',.80,.90,0,'own signs: thin bars and numbers, never flags or logos'),
 24:('cap',.84,.94,0,'cap fabric'),
 25:('hood',.86,.95,0,'hood of the scout'),
 30:('jersey',.82,.93,0,'shirt torso'),31:('camo',.82,.93,0,'sleeves, trousers, helmet cover: pattern, see CAMO'),32:('trousers',.82,.93,0,'plain combat trousers'),33:('pad_shell',.46,.66,0,'knee pad caps'),34:('boot',.60,.82,0,'boot leather and suede'),35:('glove',.72,.88,0,'glove cloth'),
 40:('keep',0,0,0,'left as it is painted (skin, eyes, teeth)'),
}
ID={v[0]:k for k,v in SLOTS.items()}
_f=dict(cordura_main='7A684B',cordura_second='565B45',webbing='77684C',elastic='3F4136',polymer_black='26282A',polymer_team='6E6048',metal_painted='34363A',metal_bare='8E8C86',rubber='242527',helmet_shell='6A6750',helmet_cover='6F6B52',rail='2B2D2E',lens='3A3428',foam='202123',leather='6E573C',knit='4A4B3E',scarf='A08F6C',scarf_mark='4B4F40',accent='2F5788',tourniquet='1F2022',chemlight='7FA6B8',velcro='4E503F',patch_mark='B7AE95',cap='6F6248',hood='565A44',jersey='5C6049',trousers='85775A',pad_shell='4A4536',boot='7C6446',glove='5B543F')
_a=dict(cordura_main='2B2D2F',cordura_second='3B3D3F',webbing='35383A',elastic='242628',polymer_black='1F2123',polymer_team='34373A',metal_painted='2C2E31',metal_bare='85847F',rubber='202123',helmet_shell='3A3D40',helmet_cover='3C3F41',rail='242628',lens='2A2622',foam='1C1D1F',leather='332E29',knit='26282A',scarf='84683A',scarf_mark='2A2A29',accent='9C7128',tourniquet='1D1E20',chemlight='B08A3C',velcro='2A2C2E',patch_mark='8F887A',cap='303234',hood='34373A',jersey='2F3235',trousers='3E4143',pad_shell='26282A',boot='2A2826',glove='2B2D2F')
_op={'f':{1:{},2:dict(cordura_main='555A44',cordura_second='6E6048',webbing='606550',jersey='7F7256',helmet_shell='565A46',polymer_team='4B4E3E',glove='3E4034',boot='6A583F',trousers='6B6A50'),
 3:dict(cordura_main='665A43',cordura_second='4C503E',jersey='50543F',trousers='585C46',helmet_shell='5D5A44',knit='2E302B',boot='3A332A',pad_shell='45443A',glove='34352E'),
 4:dict(cordura_main='4F543F',cordura_second='7A684B',webbing='5C614B',jersey='8C7F62',trousers='7A7055',cap='5A5D48',scarf='6C7058')},
 'a':{1:dict(trousers='46484A',jersey='26282B',scarf='8C6D3A'),2:dict(cordura_main='262829',cordura_second='303234',jersey='3A3D40',helmet_shell='303336'),
 3:dict(cordura_main='393C3F',cordura_second='292B2D',webbing='44474A',jersey='232527',trousers='2B2D30',helmet_shell='2B2D30',boot='1F1F1F'),
 4:dict(cordura_main='303234',jersey='4A4338',trousers='4A4B4A',hood='3A3936',cap='4C4334',cordura_second='4A4234')}}
COL={t:{o:{**b,**_op[t][o]} for o in OPS} for t,b in (('f',_f),('a',_a))}
# camouflage "Salzbruch": ground, broad fields, branches, dark cracks, small light chips
CAMO={'f':{1:['8D8061','6A6849','4C4F39','2F3127','A89A78'],2:['74725A','575C44','7E6C4D','2C2F26','978B6D'],3:['5E624B','4A4E3B','6A5E45','2A2C25','7C765B'],4:['93866A','74705A','5B5D46','3A392E','B0A383']},
      'a':{1:['4A4D4F','36393B','5D5A52','1E2022','6E6A5E'],2:['3F4244','2C2F31','565450','1A1C1E','666356'],3:['303335','25272A','40423F','17191B','50504A'],4:['4B4C4B','35373A','5C4C36','1F2021','6B6357']}}
# what is camouflage and what is plain on whom
WEAR={1:dict(sleeves='camo',trousers='trousers'),2:dict(sleeves='camo',trousers='camo'),3:dict(sleeves='trousers',trousers='trousers'),4:dict(sleeves='jersey',trousers='camo')}
DUST={'f':'9C8C6E','a':'7E786C'}      # dry dust on cloth, knees, soles
MUD='3E342A'; SWEAT=.62               # wet or greasy cloth: colour times SWEAT, roughness -.12
def lin(h):
    c=np.array([int(h[i:i+2],16) for i in (0,2,4)],float)/255 if isinstance(h,str) else np.asarray(h,float); return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4).astype('f4')
def srgb(c): c=np.clip(c,0,1); return np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)
def color(team,op,slot): return lin(COL[team][op][slot])
if __name__=='__main__':
    import os; from PIL import Image,ImageDraw; H=os.path.dirname(os.path.abspath(__file__)); json.dump(dict(ops=OPS,teams=TEAMS,slots={k:dict(name=v[0],rough=[v[1],v[2]],metal=v[3],use=v[4]) for k,v in SLOTS.items()},color=COL,camo=CAMO,wear=WEAR,dust=DUST,mud=MUD),open(H+'/palette.json','w'),indent=1)
    names=list(_f); im=Image.new('RGB',(170+8*110,24+18*(len(names)+5)),(120,120,120)); d=ImageDraw.Draw(im); x=170
    for t in 'fa':
        for o in OPS:
            d.text((x+4,6),f'{t}{o} {OPS[o]}',fill='white')
            for i,n in enumerate(names): d.rectangle((x,24+18*i,x+106,40+18*i),fill='#'+COL[t][o][n]); d.text((4,26+18*i),n,fill='white')
            for i,c in enumerate(CAMO[t][o]): y=24+18*(len(names)+i); d.rectangle((x,y,x+106,y+17),fill='#'+c); d.text((4,y+2),f'camo {i}',fill='white')
            x+=110
    im.save(H+'/palette.png')
