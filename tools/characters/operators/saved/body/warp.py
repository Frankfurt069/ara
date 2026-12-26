"""Rocketbox man (Biped, 81 bones) -> rest pose, proportions and 53 bones of the ARA rig."""
from rb import *
from scipy.spatial import cKDTree
unit=lambda v:v/max(np.linalg.norm(v),1e-9)
ARA=np.load(sys.argv[0].rsplit('/',1)[0]+'/ara_full.npz'); sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
RIGFILE='/tmp/claude-0/s/922367658858/scratchpad/work/finish/soldier/build/base.blend'
def get_rig():
    with bpy.data.libraries.load(RIGFILE) as (a,b): b.objects=['rig']
    r=b.objects[0]; bpy.context.scene.collection.objects.link(r); return r
def frame(along,side): y=unit(along); x=unit(side-y*side.dot(y)); return np.stack([x,y,np.cross(x,y)],1)
def rot(axis,ang):
    """(n,3,3) rotations about one axis"""
    a=unit(axis); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); s=np.sin(ang)[:,None,None]; c=(1-np.cos(ang))[:,None,None]; return np.eye(3)[None]+s*K[None]+c*(K@K)[None]
def twist_between(Fa,Fb): 
    """angle about the common Y axis that turns frame Fa into Fb"""
    return math.atan2(np.dot(Fb[:,0],-Fa[:,2]) ,np.dot(Fb[:,0],Fa[:,0]))
FING={'Finger0':'thumb','Finger1':'index','Finger2':'middle','Finger3':'ring','Finger4':'pinky'}
ZR=[-.1,.0,.80,.845,.895,1.02,1.17,1.428,1.52,1.565,1.80,2.0]; ZA=[-.1,.0,.925,.965,1.012,1.115,1.25,1.497,1.582,1.622,1.857,2.057]
def trunk(P):
    z=P[:,2]; k=sm(.09,.20,np.abs(P[:,0]))*sm(1.30,1.42,z)*(1-sm(1.5,1.56,z)); dy=np.interp(z,[.8,1.0,1.17,1.40,1.52,1.565],[0,.004,.015,.028,.032,.035])+.019*k
    sx=np.interp(z,[.85,.95,1.08,1.17,1.43],[1.10,1.07,1.03,1.0,1.0]); return np.stack([P[:,0]*sx,P[:,1]+dy,np.interp(z,ZR,ZA)],1)
def convert(V,W,names,J,rig):
    flip=np.array([-1,-1,1.]); P=V*flip; j={k[6:]:v[0]*flip for k,v in J.items()}; B={b.name:(np.array(b.head_local),np.array(b.tail_local)) for b in rig.data.bones}; h={k:v[0] for k,v in B.items()}
    out=np.zeros_like(P); T=trunk(P); bones=[b.name for b in rig.data.bones]; ix=bones.index; N=np.zeros((len(P),53)); col={n[6:]:i for i,n in enumerate(names)}
    lat=dict(upperarm=1.0,lowerarm=1.02,hand=1.13,finger=1.12,thigh=1.04,calf=1.04)
    done=np.zeros(len(names),bool)
    def use(rb,ara,Q):
        nonlocal out
        if rb not in col: return
        w=W[:,col[rb]]; out=out+Q*w[:,None]; N[:,ix(ara)]+=w; done[col[rb]]=True
    def limb(a0,a1,b0,b1,Fa,Fb,scale,twist0=0,twist1=0,t0=0,t1=1):
        """map of a bone a0-a1 with frame Fa onto b0-b1 with frame Fb, twisted from twist0 at t0 to twist1 at t1"""
        L=np.linalg.norm(a1-a0); q=(P-a0)@Fa; t=q[:,1]/L; q=q*[scale,np.linalg.norm(b1-b0)/L,scale]; ang=twist0+(twist1-twist0)*sm(t0,t1,t); c,s=np.cos(ang),np.sin(ang); q=np.stack([q[:,0]*c+q[:,2]*s,q[:,1],-q[:,0]*s+q[:,2]*c],1); return b0+q@Fb.T
    for S,s in (('L','l'),('R','r')):
        A=lambda n:j[f'{S} {n}']; b=lambda n:h[f'{n}_{s}']
        nr=np.cross(A('Forearm')-A('UpperArm'),A('Hand')-A('Forearm')); na=np.cross(b('lowerarm')-b('upperarm'),b('hand')-b('lowerarm'))
        Fu,Fu2=frame(A('Forearm')-A('UpperArm'),nr),frame(b('lowerarm')-b('upperarm'),na); Ff,Ff2=frame(A('Hand')-A('Forearm'),nr),frame(b('hand')-b('lowerarm'),na)
        Fh,Fh2=frame(A('Finger2')-A('Hand'),A('Finger1')-A('Finger4')),frame(b('middle_01')-b('hand'),b('index_01')-b('pinky_01'))
        # shoulder: least turn from the trunk; wrist: turn that the hand really makes
        def least(F,d2):
            y=F[:,1]; d=unit(d2); v=np.cross(y,d); c=y.dot(d); K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return (np.eye(3)+K+K@K/(1+c))@F
        tw_s=twist_between(Fu2,least(Fu,Fu2[:,1])); Rh=Fh2@Fh.T; tw_w=twist_between(Ff2,least(Rh@Ff,Ff2[:,1]))
        print(S,'twist shoulder %.0f wrist %.0f deg'%(math.degrees(tw_s),math.degrees(tw_w)))
        use(f'{S} UpperArm',f'upperarm_{s}',limb(A('UpperArm'),A('Forearm'),b('upperarm'),b('lowerarm'),Fu,Fu2,lat['upperarm'],tw_s,0,0,.8))
        use(f'{S} Forearm',f'lowerarm_{s}',limb(A('Forearm'),A('Hand'),b('lowerarm'),b('hand'),Ff,Ff2,lat['lowerarm'],0,tw_w,.15,1))
        use(f'{S} Hand',f'hand_{s}',limb(A('Hand'),A('Finger2'),b('hand'),b('middle_01'),Fh,Fh2,lat['hand']))
        for f,n in FING.items():
            side_a,side_b=(A('Finger1')-A('Finger4'),b('index_01')-b('pinky_01')) if f!='Finger0' else (Fh[:,1],Fh2[:,1])
            q=[A(f),A(f+'1'),A(f+'2')]; q.append(q[2]+(q[2]-q[1])*.8); r=[b(f'{n}_0{k}') for k in (1,2,3)]; r.append(B[f'{n}_03_{s}'][1])
            for k in range(3): use(f'{S} {f}'+('' if k==0 else str(k)),f'{n}_0{k+1}_{s}',limb(q[k],q[k+1],r[k],r[k+1],frame(q[k+1]-q[k],side_a),frame(r[k+1]-r[k],side_b),lat['finger']))
        X=np.array([1.,0,0]); d1=A('Toe0')-A('Foot'); d2=b('ball')-b('foot'); hd=math.atan2(d1[0],d1[1])-math.atan2(d2[0],d2[1])
        Ft,Ft2=frame(A('Calf')-A('Thigh'),X),frame(b('calf')-b('thigh'),X); Fc,Fc2=frame(A('Foot')-A('Calf'),X),frame(b('foot')-b('calf'),X)
        use(f'{S} Thigh',f'thigh_{s}',limb(A('Thigh'),A('Calf'),b('thigh'),b('calf'),Ft,Ft2,lat['thigh'])); use(f'{S} Calf',f'calf_{s}',limb(A('Calf'),A('Foot'),b('calf'),b('foot'),Fc,Fc2,lat['calf'],0,-hd,.3,1))
        c,q=math.cos(hd),math.sin(hd); f=(P-A('Foot'))*[1.05,1.07,.98]; Q=np.stack([f[:,0]*c-f[:,1]*q,f[:,0]*q+f[:,1]*c,P[:,2]*.98],1)+[*b('foot')[:2],0]; use(f'{S} Foot',f'foot_{s}',Q); use(f'{S} Toe0',f'ball_{s}',Q)
        use(f'{S} Clavicle',f'clavicle_{s}',T)
    use('Neck','neck_01',T)
    for k in ('Spine','Spine1','Spine2','Pelvis'): use(k,'pelvis',T)
    for i in np.flatnonzero(~done): out+=T*W[:,i:i+1]; N[:,ix('head')]+=W[:,i]
    tot=N.sum(1,keepdims=True); out/=np.maximum(tot,1e-6); N/=np.maximum(tot,1e-6)
    # trunk share: along the spine like the present body
    an=[str(n) for n in ARA['names']]; tr=['pelvis','spine_01','spine_02','spine_03']; aw=ARA['W'][:,[an.index(n) for n in tr]]; on=aw.sum(1)>.35; d,i=cKDTree(ARA['V'][on]).query(out,k=6); w=1/np.maximum(d,.004)[:,:,None]; q=(aw[on][i]*w).sum(1); q/=np.maximum(q.sum(1,keepdims=True),1e-6); m=N[:,ix('pelvis')].copy(); m0=m[:,None]*q; N[:,ix('pelvis')]=0
    for k,n in enumerate(tr): N[:,ix(n)]+=m0[:,k]
    return out,N,bones
