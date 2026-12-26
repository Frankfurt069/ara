"""make.py  builds every part and lays out the shared atlas -> tmp/parts.pkl (hi, lo, atlas UVs)"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from parts import *; import pickle,time
def parts(names=None,redo=()):
    f=TMP+'/built.pkl'; D=pickle.load(open(f,'rb')) if os.path.exists(f) else {}; import inspect
    src={k:hashlib.md5((inspect.getsource(PARTS[k][0])+repr(PARTS[k][1:])).encode()).hexdigest() for k in PARTS}; dep=hashlib.md5(open(HERE+'/gk.py','rb').read()+open(HERE+'/hard.py','rb').read()).hexdigest()
    for k in PARTS:
        if names and k not in names: continue
        if k in D and D[k]['src']==src[k] and k not in redo and ('all' not in redo): continue
        t=time.time(); D[k]=build([k])[k]; D[k]['src']=src[k]; print('%-12s hi %7d lo %4d tris %d islands %.1fs'%(k,D[k]['hi'].tris(),D[k]['lo'].tris(),D[k]['lo'].isl.max()+1,time.time()-t),flush=True)
    D={k:D[k] for k in PARTS if k in D}; pickle.dump(D,open(f,'wb')); return D
def pack(D,size=2048,margin=5):
    bpy.ops.wm.read_factory_settings(use_empty=True); L=[]
    for k,d in D.items(): q=d['lo'].copy(); q.uv=[u*d['den'] for u in q.uv]; L.append(q)
    J_=Mesh.join(L); J_.V=J_.V*0+np.random.default_rng(1).random(J_.V.shape); 
    # own vertices for every island, so that the packer sees them apart
    o=J_.obj('pack'); me=o.data; bpy.context.view_layer.objects.active=o; o.select_set(True)
    F=[];c=0
    V=[];uv=[]
    key={}
    for f,(q,i,u) in enumerate(zip(J_.F,J_.isl,J_.uv)):
        t=[]
        for a,b in zip(q,u):
            k=(int(i),round(float(b[0]),7),round(float(b[1]),7),int(a))
            if k not in key: key[k]=len(V); V.append((b[0]+i*.0,b[1],i*.01))
            t.append(key[k])
        F.append(t)
    bpy.data.objects.remove(o); me=bpy.data.meshes.new('p'); me.from_pydata(V,[],F); n=len(me.loops); assert n==sum(map(len,F)),'lost faces'; lay=me.uv_layers.new(name='UVMap'); lay.data.foreach_set('uv',np.concatenate(J_.uv).ravel()); o=bpy.data.objects.new('p',me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.context.scene.tool_settings.use_uv_select_sync=True; bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,rotate_method='CARDINAL',scale=True,margin_method='FRACTION',margin=margin/size/2,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    U=np.zeros(n*2); me.uv_layers[0].data.foreach_get('uv',U); U=U.reshape(-1,2); i=0; area=0
    for k,d in D.items():
        out=[]
        for q in d['lo'].F: out.append(U[i:i+len(q)].copy()); i+=len(q)
        d['atlas']=out
        a0=np.concatenate(d['lo'].uv); a1=np.concatenate(out); 
        for q0,q1 in zip(d['lo'].uv,out): x,y=q1.T; area+=abs(np.sum(x*np.roll(y,-1)-np.roll(x,-1)*y))/2
        q0,q1=d['lo'].uv[0],out[0]; d['mpp']=np.linalg.norm(q0[1]-q0[0])/max(np.linalg.norm(q1[1]-q1[0])*size,1e-9)
        if d['lo'].F and k in ('web25','web38','cable','cord','marker','markerlong'): A=np.c_[a0,np.ones(len(a0))]; d['affine']=np.linalg.lstsq(A,a1,rcond=None)[0]
    print('atlas filled %.0f %%'%(area*100),'mm per pixel:',' '.join('%s %.2f'%(k,d['mpp']*1000) for k,d in D.items()),flush=True); pickle.dump(D,open(TMP+'/parts.pkl','wb')); return D
if __name__=='__main__':
    a=dict(x.split('=') for x in sys.argv[1:]); D=parts(redo=a.get('redo','').split(',')); pack(D)
