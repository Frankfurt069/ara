"""show.py out=x.png [sets=leader,..] [poses=rest,run@0.45] [yaw=25,-60] [z=1.2 w=.62 size=420x640] [look=foe_1] [lod=1] [clay=1] [cover=1]  textured quick look at vests.blend on the body (own renderer pre.py, no queue)"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,json; from pre import *; from assemble import WEAR,LOOK; from gk import HERE,BODY,TMP
a=dict(x.split('=',1) for x in sys.argv[1:]); data=json.load(open(BODY+'/poses.json')); C=np.array([[1,0,0,0],[0,0,-1,0],[0,1,0,0],[0,0,0,1.]])
img=lambda f,lin=False:(lambda x:np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4) if lin else x)(np.asarray(Image.open(f).convert('RGB'),'f4')/255)
TX={}
def tex(look):
    if look not in TX: TX[look]=dict(color=img(f'{HERE}/tex/vests_color_{look}.png',True),normal=img(HERE+'/tex/vests_normal.png'),orm=img(HERE+'/tex/vests_orm.png'))
    return TX[look]
TINT={'shirt_torso':('a06',(.075,.078,.055)),'sleeves_long':('m05',(.15,.14,.10)),'sleeves_rolled':('m03',(.15,.14,.10)),'trousers_pads':('m03',(.15,.13,.09)),'trousers_plain':('p02',(.09,.09,.07))}
def body_tex(o):
    k=o.name.split('.')[0]
    if k in TX: return TX[k]
    m=o.data.materials[0]; f=[n.image.filepath for n in m.node_tree.nodes if n.type=='TEX_IMAGE']; f=[bpy.path.abspath(x) for x in f]; t={}
    for x in f: t['normal' if 'normal' in x.lower() else 'color']=img(x,'normal' not in x.lower())
    if k in TINT: c=np.asarray(Image.open(f'{BODY}/tex/{TINT[k][0]}_cavity.png').convert('L'),'f4')[...,None]/255; t['color']=np.array(TINT[k][1])*(.2+1.6*c)
    TX[k]=t; return t
def grab(o):
    d=o.data; V=np.zeros(len(d.vertices)*3); d.vertices.foreach_get('co',V); d.calc_loop_triangles(); n=len(d.loop_triangles); T=np.zeros(n*3,np.int32); L=T.copy(); d.loop_triangles.foreach_get('vertices',T); d.loop_triangles.foreach_get('loops',L); N=np.zeros(len(d.loops)*3); d.corner_normals.foreach_get('vector',N); uv=np.zeros(len(d.loops)*2); d.uv_layers[0].data.foreach_get('uv',uv); W={}
    ca=d.color_attributes.get('AO'); vc=np.ones(len(d.vertices)*4); ca and ca.data.foreach_get('color',vc); vc=vc.reshape(-1,4)[:,0][T.reshape(-1,3)]
    for v in d.vertices:
        for g in v.groups: W.setdefault(o.vertex_groups[g.group].name,([],[])); W[o.vertex_groups[g.group].name][0].append(v.index); W[o.vertex_groups[g.group].name][1].append(g.weight)
    return V.reshape(-1,3),T.reshape(-1,3),N.reshape(-1,3)[L].reshape(-1,3,3),uv.reshape(-1,2)[L].reshape(-1,3,2),W,vc
def main():
    size=tuple(map(int,a.get('size','420x640').split('x'))); rows=[]; sets=a.get('sets','leader,assault,heavy,scout').split(','); need=sorted({x for s in sets for x in WEAR[s]}); lod='_lod'+a['lod'] if 'lod' in a else ''; cov=json.load(open(HERE+'/cover.json')) if 'cover' in a else {}
    with bpy.data.libraries.load(BODY+'/body.blend') as (x,y): y.objects=['rig']+need
    rig=y.objects[0]; bo=dict(zip(need,y.objects[1:])); rest={b.name:np.array(b.matrix_local) for b in rig.data.bones}
    with bpy.data.libraries.load(HERE+'/vests.blend') as (x,y): y.objects=[n for n in x.objects if any(n.endswith('_'+s+lod) for s in sets) and n.split('_')[0] in('vest','belt','pack')]
    gear={o.name:o for o in y.objects}
    for s in sets:
        obs=[(bo[n],None) for n in WEAR[s]]+[(o,a.get('look',LOOK[s])) for n,o in gear.items() if n.endswith('_'+s+lod)]; G=[(o,l,grab(o)) for o,l in obs]; row=[]
        for pn in a.get('poses','rest').split(','):
            P=data['poses'].get(pn); Vs=[];Ts=[];Ns=[];VC=[];U=[];K=[];tx=[];o_=0
            for o,l,(V,T,N,uv,W,vc) in G:
                if o.name.startswith('shirt_torso') and s in cov: 
                    pol=np.zeros(len(o.data.loop_triangles),np.int32); o.data.loop_triangles.foreach_get('polygon_index',pol); k=~np.isin(pol,cov[s]['shirt_torso']); T,N,uv,vc=T[k],N[k],uv[k],vc[k]
                if P:
                    X=np.zeros_like(V); R=np.zeros((len(V),3,3))
                    for b,(i,w) in W.items(): e=P[b]; m=C@np.array([[e[r+4*c] for c in range(4)] for r in range(4)])@np.linalg.inv(rest[b]); w=np.array(w)[:,None]; X[i]+=(V[i]@m[:3,:3].T+m[:3,3])*w; R[i]+=m[:3,:3][None]*w[...,None]
                    V=X; N=unit(np.einsum('tcij,tcj->tci',R[T],N))
                Vs.append(V);Ts.append(T+o_);Ns.append(N);U.append(uv);VC.append(vc);K.append(np.full(len(T),len(tx)));tx.append(tex(l) if l else body_tex(o)); o_+=len(V)
            if P:
                w=data['weapon']; Q=np.array(w['P']).reshape(-1,3); F=np.array(w['F']).reshape(-1,3); e=P['socket']; m=C@np.array([[e[r+4*c] for c in range(4)] for r in range(4)]); Q=Q@m[:3,:3].T+m[:3,3]; n=unit(np.cross(Q[F[:,1]]-Q[F[:,0]],Q[F[:,2]]-Q[F[:,0]])); Vs.append(Q);Ts.append(F+o_);Ns.append(np.repeat(n[:,None],3,1));U.append(np.zeros((len(F),3,2)));VC.append(np.ones((len(F),3)));K.append(np.full(len(F),len(tx)));tx.append(dict(color=np.full((2,2,3),.02),orm=np.tile([1,.5,.3],(2,2,1)).astype(float)))
            V,T,N,uv,k=map(np.concatenate,(Vs,Ts,Ns,U,K)); c=(float(a.get('x',0)),float(a.get('y',.02)),float(a.get('z',1.2)))
            if P: c=(c[0]+V[:,0].mean()*.0,V[:,1].mean()*.6,c[2])
            row+=[render(V,T,N,size,c,float(a.get('w',.62)),yaw=float(yy),pitch=float(a.get('pitch',6)),uv=uv,tex=None if 'clay' in a else tx,matid=k,vc=np.concatenate(VC),cull='nocull' not in a,ss=int(a.get('ss',1)),exposure=float(a.get('exp',1.25))) for yy in a.get('yaw','25,-60,180').split(',')]
        rows.append(row)
    if 'cols' in a: f=[x for r in rows for x in r]; c=int(a['cols']); rows=[f[i:i+c] for i in range(0,len(f),c)]
    save(a.get('out',TMP+'/show.png'),*rows)
if __name__=='__main__': main()
