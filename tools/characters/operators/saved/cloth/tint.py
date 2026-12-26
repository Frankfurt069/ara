"""Colours a gear or head-gear texture for each operator and team, so that all makers use ONE palette.
  <venv>/bin/python -I tint.py set=/path/vest ids=vest_id.png [detail=vest_color.png] [orm=vest_orm.png] [normal=vest_normal.png] [ops=1,2,3,4] [teams=f,a] [dirt=.5] [wear=.5] [out=/path/out]
ids     8 bit grey PNG, value = slot number of palette.py (1 cordura_main, 5 polymer_black ...), NO smoothing, same size as the others. 40 = keep the painted colour.
detail  any painted picture (colour or grey). Only its light and dark counts: it is divided by the mean of each slot, so scratches, stitches, seams and printed grain stay and the colour comes from the palette.
orm     R occlusion, G roughness, B metal. Is used for dirt in the hollows; with fix=1 a new orm (orm_<name>) is written whose roughness is brought into the range of the slot.
normal  gives edge wear (light, worn rims on polymer, paint and webbing).
Writes <out>/<set name>_color_<op><team>.png. As a module: tint(ids, detail, ao, normal, op, team) -> linear colour (h, w, 3)."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(sys.argv[0])) if __name__=='__main__' else os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, zoom
from palette import *
Image.MAX_IMAGE_PIXELS=None
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def fbm2(n,cell,seed,oct=4):
    r=np.random.default_rng(seed); a=np.zeros((n,n),'f4'); w=0
    for o in range(oct):
        k=max(2,min(n,int(cell*2**o))); g=r.random((k,k)).astype('f4'); g=np.pad(g,((0,2),(0,2)),'wrap'); z=zoom(g,n/k,order=1,mode='grid-wrap')[:n,:n]; a[:z.shape[0],:z.shape[1]]+=z*.5**o; w+=.5**o
    return a/w
def curvature(normal,px=2):
    """+ on edges and ridges, - in seams; normal 0..1, green up"""
    n=normal.astype('f4')*2-1; return (G(n[...,0],px,order=(0,1))-G(n[...,1],px,order=(1,0)))*px
def tint(ids,detail=None,ao=None,normal=None,op=1,team='f',dirt=.5,wear=.5):
    S=ids.shape[0]; out=np.zeros(ids.shape+(3,),'f4'); lum=np.ones(ids.shape,'f4'); raw=None
    if detail is not None:
        raw=lin(detail.astype('f4')/255 if detail.dtype==np.uint8 else detail); raw=raw if raw.ndim==3 else np.repeat(raw[...,None],3,2); lum=raw@np.array([.2126,.7152,.0722],'f4')
    cur=curvature(normal) if normal is not None else np.zeros(ids.shape,'f4'); ao=np.ones(ids.shape,'f4') if ao is None else ao.astype('f4'); big=fbm2(S,7,3); fine=fbm2(S,60,5); dust=lin(DUST[team]); bare=color(team,op,'metal_bare')
    for k in np.unique(ids):
        n=SLOTS.get(int(k),SLOTS[0])[0]; m=ids==k
        if n=='none': continue
        if n=='keep': out[m]=raw[m] if raw is not None else .3; continue
        c=lin(CAMO[team][op][0]) if n=='camo' else color(team,op,n); d=np.clip(lum[m]/max(float(np.median(lum[m])),1e-4),.25,2.6)
        if c.mean()<.03: d=1+(d-1)*1.15                                            # dark cloth needs its detail
        x=c[None]*d[:,None]; x*=(.90+.20*big[m])[:,None]
        soft=n in('cordura_main','cordura_second','webbing','elastic','helmet_cover','cap','hood','knit','scarf','velcro','jersey','trousers')
        e=ss(.10,.34,cur[m]+.16*(fine[m]-.5))*wear
        x=x*(1-e[:,None]*.5)+(x*1.75+.012)*(e[:,None]*.5) if soft or n in('polymer_black','polymer_team','rubber','rail','leather') else x
        if n in('metal_painted','helmet_shell','rail'): q=ss(.30,.46,cur[m]+.30*(fine[m]-.5))*wear; q=q[:,None]*(.9 if n!='helmet_shell' else .45); x=x*(1-q)+(bare if n!='helmet_shell' else c*2+.02)*q
        h=np.clip(ss(.9,.35,ao[m])*.55+ss(.52,.75,big[m]*.6+fine[m]*.4)*.5,0,1)*dirt*(.55 if soft else .30); x=x*(1-h[:,None])+dust*(.55+.45*d[:,None].clip(0,1.3))*h[:,None]*(1.0 if team=='f' else .55)
        out[m]=x
    return np.clip(out,0,1)
def fix_rough(ids,rough,normal=None):
    r=rough.copy()
    for k in np.unique(ids):
        s=SLOTS.get(int(k),SLOTS[0])
        if s[0] in('none','keep'): continue
        m=ids==k; a,b=np.percentile(rough[m],[4,96]); r[m]=np.clip(s[1]+(s[2]-s[1])*((rough[m]-a)/(b-a) if b-a>.02 else .65),s[1]-.05,s[2]+.04)
    return r
if __name__=='__main__':
    a=dict(x.split('=',1) for x in sys.argv[1:]); rd=lambda k,m:np.asarray(Image.open(a[k]).convert(m)) if k in a else None; ids=rd('ids','L'); det=rd('detail','RGB'); orm=rd('orm','RGB'); nor=rd('normal','RGB'); name=os.path.basename(a.get('set',a['ids'])).replace('_id.png',''); out=a.get('out') or os.path.dirname(os.path.abspath(a['ids'])); os.makedirs(out,exist_ok=True); bad=[int(k) for k in np.unique(ids) if int(k) not in SLOTS]
    if bad: print('WARNING unknown slots',bad[:20],'(was the id picture smoothed or saved as jpg/webp?)')
    for t in a.get('teams','f,a').split(','):
        for o in map(int,a.get('ops','1,2,3,4').split(',')): x=tint(ids,det,orm[...,0]/255. if orm is not None else None,nor/255. if nor is not None else None,o,t,float(a.get('dirt',.5)),float(a.get('wear',.5))); f=f'{out}/{name}_color_{o}{t}.png'; Image.fromarray((srgb(x)*255+.5).astype('u1')).save(f); print(f)
    if orm is not None and a.get('fix'): q=orm.copy(); q[...,1]=(np.clip(fix_rough(ids,orm[...,1]/255.),0,1)*255).astype('u1'); Image.fromarray(q).save(f'{out}/{name}_orm.png')
