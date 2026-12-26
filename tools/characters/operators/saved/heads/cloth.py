"""cloth.py [balaclava|mask|hood|shemagh ...] -> tmp/cloth_<name>.npz: real cloth. A net around the outside of all heads gets more cloth than room (rest shape larger than the start) and falls into folds in Blender's cloth solver.
Grid P[i,j]: i around (0 = nape, seam), j from the top edge down."""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path.insert(0,HERE)
import bpy,numpy as np,math; from mathutils import Vector; from mathutils.bvhtree import BVHTree; from scipy import ndimage as ni; from scipy.spatial import ConvexHull
from geo import BODY; from build import head
S=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def sock(bv,NU,rows,limit=.2):
    """rows: list of (origin z, elevation in degrees); outermost hit from outside along each ray"""
    P=np.zeros((NU,len(rows),3)); Rr=np.zeros((NU,len(rows))); O=[]; D=np.zeros_like(P)
    for j,(z,el) in enumerate(rows):
        y=np.interp(z,[1.55,1.60,1.66,1.72,1.77],[.020,.022,.037,.055,.055]); o=np.array([0,y,z]); O.append(o); e=math.radians(el)
        for i in range(NU):
            a=2*math.pi*i/NU; d=np.array([math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)]); D[i,j]=d; r=0.
            for b in bv:
                h=b.ray_cast(Vector(o+d*limit),Vector(-d),limit)
                if h[0] is not None: r=max(r,limit-h[3])
            Rr[i,j]=max(r,.03)
    return np.array(O),D,Rr
def hull(R,D,k):
    """ring by ring towards the convex outline: cloth does not follow hollows"""
    out=R.copy()
    for j in range(R.shape[1]):
        q=D[:,j,:2]*R[:,j,None]; l=np.linalg.norm(q,axis=1)
        if l.max()<.02: continue
        h=ConvexHull(q); c=h.points[h.vertices]; eq=h.equations; u=q/l[:,None]; t=1/np.maximum((u@eq[:,:2].T/(-eq[:,2])[None]).max(1),1e-6); f=t/l; out[:,j]=R[:,j]*(1+(f-1)*k[j])
    return out
def smooth(R,su,sv): return np.maximum(R,ni.gaussian_filter1d(ni.gaussian_filter1d(R,su,axis=0,mode='wrap'),sv,axis=1,mode='nearest'))
def shell(name,O,D,R):
    """collider: the outside of all heads as one light net"""
    i=np.arange(0,R.shape[0],2); j=np.r_[np.arange(0,R.shape[1]-1,2),R.shape[1]-1]; Q=(O[None]+D*R[...,None])[i][:,j]; d=bpy.data.meshes.new(name); d.from_pydata(Q.reshape(-1,3).tolist(),[],faces(len(i),len(j)).tolist()); o=bpy.data.objects.new(name,d); bpy.context.scene.collection.objects.link(o); print(name,len(d.polygons),flush=True); return o
def faces(NU,NV): i,j=np.meshgrid(np.arange(NU),np.arange(NV-1),indexing='ij'); n=(i+1)%NU; f=lambda a,b:a*NV+b; return np.stack([f(i,j),f(i,j+1),f(n,j+1),f(n,j)],-1).reshape(-1,4)
def sim(name,P,rest,pin,colliders,frames,bend=.25,ten=12,grav=1.,selfd=.0016,fr=6.,cd=.002):
    NU,NV=P.shape[:2]; d=bpy.data.meshes.new(name); d.from_pydata(P.reshape(-1,3).tolist(),[],faces(NU,NV).tolist()); o=bpy.data.objects.new(name,d); sc=bpy.context.scene; sc.collection.objects.link(o); o.shape_key_add(name='Basis'); k=o.shape_key_add(name='rest'); k.data.foreach_set('co',rest.ravel()); k.value=0
    g=o.vertex_groups.new(name='pin')
    for i,w in enumerate(pin.ravel()):
        if w>0: g.add([i],float(w),'REPLACE')
    for c in colliders:
        if not any(m.type=='COLLISION' for m in c.modifiers): c.modifiers.new('c','COLLISION'); c.collision.thickness_outer=cd; c.collision.cloth_friction=fr; c.collision.use_culling=False
    m=o.modifiers.new('cloth','CLOTH'); s=m.settings; s.quality=5; s.mass=.25; s.air_damping=2.; s.tension_stiffness=s.compression_stiffness=ten; s.shear_stiffness=4; s.bending_stiffness=bend; s.tension_damping=s.compression_damping=8; s.shear_damping=8; s.bending_damping=1.; s.rest_shape_key=k; s.vertex_group_mass='pin' if pin.max()>0 else ''; s.pin_stiffness=3.; s.effector_weights.gravity=grav
    c=m.collision_settings; c.collision_quality=2; c.distance_min=cd; c.use_self_collision=True; c.self_distance_min=selfd; c.self_friction=5; m.point_cache.frame_start=1; m.point_cache.frame_end=frames
    for f in range(1,frames+1): sc.frame_set(f)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V=np.zeros(NU*NV*3,np.float32); e.vertices.foreach_get('co',V); V=V.reshape(NU,NV,3); print(name,'moved mm mean/max',(np.linalg.norm(V-P,axis=-1).mean()*1e3).round(2),(np.linalg.norm(V-P,axis=-1).max()*1e3).round(1),flush=True); return V
def restof(P,O,circ,tall):
    """rings `circ` times as wide, distances between the rings `tall` times as long"""
    ax=O.copy(); L=P-ax[None]; mid=P.mean(0); Q=P.copy(); Q[...,:2]=ax[None,:,:2]+L[...,:2]*np.asarray(circ)[None,:,None]; dz=np.diff(P[...,2],axis=1)*np.asarray(tall)[None,1:]; Q[...,2]=P[:,:1,2]+np.concatenate([np.zeros((len(P),1)),np.cumsum(dz,1)],1); return Q
def main():
    global sock; raw=sock; last={}
    def sock(*a,**k): last['q']=raw(*a,**k); return last['q']
    todo=[a for a in sys.argv[1:] if '=' not in a] or ['balaclava','mask','hood','shemagh']; bpy.ops.wm.open_mainfile(filepath=BODY); ob=bpy.data.objects; bv=lambda n:BVHTree.FromObject(ob[n],bpy.context.evaluated_depsgraph_get())
    for o in ob:
        for m in list(o.modifiers): o.modifiers.remove(m)
        o.parent=None
    slim=['head_goatee_slim','head_stubble_slim','head_buzz']; H=[bv(n) for n in slim]; col=[ob[n] for n in slim+['shirt_torso']]; rng=np.random.default_rng(2)
    def wav(NU,NV,su,sv,seed): a=np.random.default_rng(seed).normal(size=(NU,NV)); a=ni.gaussian_filter1d(ni.gaussian_filter1d(a,su,axis=0,mode='wrap'),sv,axis=1,mode='nearest'); return a/a.std()
    if 'balaclava' in todo:
        NU,NV=160,126; rows=[(1.768,90-88*(j/46)**.95) for j in range(47)]; rows[0]=(1.768,88.5); rows+=[(z,0) for z in np.linspace(1.764,1.585,NV-47)]; O,D,R=sock(H,NU,rows); z=np.array([r[0] for r in rows]); R=hull(R,D,S(1.60,1.64,z)*.92); R=smooth(R,1.6,2.2)+.0028; P=O[None]+D*R[...,None]; x,y,zz=P[...,0],P[...,1],P[...,2]
        slot=((np.abs(x)/.052)**4+((zz-1.7465)/.020)**2)*np.where(y>.05,1,99); pin=np.where(slot<1.5,1.,0)+S(1.80,1.83,zz)*.5; tall=np.interp(z,[1.585,1.62,1.65,1.70],[1.9,1.75,1.25,1.05]); circ=np.interp(z,[1.585,1.63,1.68],[1.10,1.07,1.035]); P=P+D*(.0006*wav(NU,NV,5,1.6,3))[...,None]
        V=sim('balaclava',P,restof(P,O,circ,tall),np.clip(pin,0,1),[shell('cb',*last['q'])],24,bend=.12); np.savez(HERE+'/tmp/cloth_balaclava.npz',P=V,start=P,O=O)
    if 'mask' in todo:
        NU,NV=160,84; rows=[(z,0) for z in np.linspace(1.735,1.575,150)]; O,D,R=sock(H,NU,rows); z=np.array([r[0] for r in rows]); R=hull(R,D,S(1.60,1.63,z)*.94); R=smooth(R,1.6,2.)+.0026
        a=np.abs(np.arange(NU)/NU*2-1); top=np.interp(a,[0,.09,.2,.34,.5,.62,1],[1.7225,1.7190,1.7125,1.7080,1.6980,1.6820,1.6640]); top=ni.gaussian_filter1d(top,3,mode='wrap'); P=np.zeros((NU,NV,3)); OO=np.zeros((NV,3)); t=np.linspace(0,1,NV)
        for i in range(NU): zz=top[i]+(1.578-top[i])*t; r=np.interp(-zz,-z,R[i]); y=np.interp(zz,[1.55,1.60,1.66,1.72,1.77],[.020,.022,.037,.055,.055]); P[i]=np.c_[D[i,0,0]*r,y+D[i,0,1]*r,zz]
        OO[:,1]=.035; OO[:,2]=P[...,2].mean(0); zz=P[...,2]; pin=np.zeros((NU,NV)); pin[:,:3]=1; tall=np.interp(OO[:,2],[1.58,1.615,1.645,1.68],[2.3,2.2,1.35,1.06]); circ=np.interp(OO[:,2],[1.58,1.62,1.66],[1.22,1.12,1.03]); P=P+D[:,:1]*(.0007*wav(NU,NV,5,1.6,4))[...,None]*S(0,.06,t)[None,:,None]
        V=sim('mask',P,restof(P,OO,circ,tall),pin,[shell('cm',*last['q'])],26,bend=.12); np.savez(HERE+'/tmp/cloth_mask.npz',P=V,start=P,O=OO)
    if 'hood' in todo:
        NU,NV=160,120; rows=[(1.768,88.5-86.5*(j/45)) for j in range(46)]+[(z,0) for z in np.linspace(1.762,1.612,56)]; rows+=[(1.612-.0*k,-62*(k/(NV-103))**.8) for k in range(NV-102)]; O,D,R=sock(H+[bv('shirt_torso')],NU,rows,.17); z=np.array([r[0] for r in rows]); el=np.array([r[1] for r in rows]); R=np.minimum(R,.150); R=hull(R,D,np.where(el>-1,S(1.58,1.62,z),0)); R=smooth(R,4,4); R=smooth(R,3,3); up=np.clip(D[...,2],0,1); R=R+np.where(el>-1,.0095+.012*S(1.66,1.72,z)*S(.2,-1,D[...,1])+.006*up,.008)
        P=O[None]+D*R[...,None]; n=np.arange(NV); low=S(1.72,1.63,z); circ=1.05+.10*low; tall=np.where(el>1,1.06,1.10+.42*low); P=P+D*(.0011*wav(NU,NV,6,2.2,5))[...,None]; pin=np.zeros((NU,NV)); pin[:,-2:]=.6
        V=sim('hood',P,restof(P,O,circ,tall),pin,[shell('ch',*last['q'])],28,bend=.45,ten=10); np.savez(HERE+'/tmp/cloth_hood.npz',P=V,start=P,O=O)
    if 'shemagh' in todo:
        NU,NV=184,84; B=H+[bv('head_beard_slim')]; rows=[(z,0) for z in np.linspace(1.70,1.612,40)]+[(1.612,-66*(k/30)) for k in range(1,31)]; O,D,R=sock(B+[bv('shirt_torso')],NU,rows,.17); R=np.minimum(R,.148); z=np.array([r[0] for r in rows]); nk=np.minimum(R,.098); R=np.where(np.arange(70)[None]<40,nk,R); R=smooth(R,5,5)+.010; Q=O[None]+D*R[...,None]        # a wide collar from under the jaw to the shoulders
        t=np.linspace(0,1,NV); a=np.arange(NU)/NU*2*math.pi; P=np.zeros((NU,NV,3)); fr=np.abs(np.arange(NU)/NU*2-1); up=np.interp(fr,[0,.25,.5,.75,1],[13,10,9,11,12])
        for i in range(NU):
            c=np.interp(t,[0,.12,1],[1,0,1]); s=np.where(t<.12,up[i]+(.12-t)/.12*7,up[i]+(68-up[i])*(t-.12)/.88); q=np.stack([np.interp(s,np.arange(70),Q[i,:,k]) for k in range(3)],1); d=D[i,0]; q=q+d*(np.where(t<.12,-.0045,.0)+.010*np.sin(np.pi*np.clip((t-.12)/.88,0,1))**.7)[:,None]; P[i]=q
        f=.0045*np.sin(2*math.pi*(t[None]*5.5+a[:,None]/(2*math.pi)*3+.35*wav(NU,NV,14,8,7)))+.002*wav(NU,NV,5,3,8); P=P+D[:,:1]*(f*S(.10,.25,t)[None])[...,None]; P[...,2]+=.5*f*S(.10,.25,t)[None]
        OO=np.zeros((NV,3)); OO[:,1]=.022; OO[:,2]=P[...,2].mean(0); rest=P.copy(); L=rest[...,:2]-OO[None,:,:2]; tw=.55*t[None]*np.ones((NU,1)); ca,sa=np.cos(tw),np.sin(tw); L=np.stack([L[...,0]*ca-L[...,1]*sa,L[...,0]*sa+L[...,1]*ca],-1)*1.16; rest[...,:2]=OO[None,:,:2]+L; dz=np.diff(P[...,2],axis=1)*1.7; rest[...,2]=P[:,:1,2]+np.concatenate([np.zeros((NU,1)),np.cumsum(dz,1)],1); pin=np.zeros((NU,NV)); pin[:,:2]=.5
        c2=[shell('cs',*last['q'])]; V=sim('shemagh',P,rest,pin,c2,34,bend=.35,ten=8,selfd=.0022,fr=12); np.savez(HERE+'/tmp/cloth_shemagh.npz',P=V,start=P,O=OO)
if __name__=='__main__': main()
