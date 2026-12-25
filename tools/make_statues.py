"""Original sculpts for the square's monuments: capsule/ellipsoid distance fields -> marching cubes. Approximations of pose and silhouette,
NOT scans. python tools/make_statues.py <name>   -> blender/assets/models/<name>.bin (uint32 nv,nt, float32 pos, uint32 idx)"""
import numpy as np,sys,os
from skimage.measure import marching_cubes
OUT=os.path.join(os.path.dirname(__file__),'../blender/assets/models');os.makedirs(OUT,exist_ok=True)
class F:
    def __init__(s,lo,hi,res):
        s.lo=np.array(lo,float);s.res=res;n=((np.array(hi)-s.lo)/res).astype(int)+1
        s.p=np.stack(np.meshgrid(*[s.lo[i]+np.arange(n[i])*res for i in range(3)],indexing='ij'),-1).astype(np.float32);s.d=np.full(n,9,np.float32)
    def add(s,d,k=.05):
        h=np.clip(.5+.5*(s.d-d)/k,0,1);s.d=s.d*(1-h)+d*h-k*h*(1-h)
    def sub(s,d,k=.02):
        h=np.clip(.5-.5*(s.d+d)/k,0,1);s.d=s.d*(1-h)-d*h+k*h*(1-h)
    def cap(s,a,b,r0,r1=None,k=.05):
        r1=r0 if r1 is None else r1;a=np.array(a,np.float32);b=np.array(b,np.float32);ba=b-a;t=np.clip(((s.p-a)@ba)/(ba@ba),0,1)
        s.add(np.linalg.norm(s.p-a-t[...,None]*ba,axis=-1)-(r0+(r1-r0)*t),k)
    def ell(s,c,r,k=.04,cut=False):
        q=(s.p-np.array(c,np.float32))/np.array(r,np.float32);l=np.linalg.norm(q,axis=-1);d=(l-1)*min(r);(s.sub if cut else s.add)(d,k)
    def save(s,name):
        v,f,_,_=marching_cubes(np.pad(s.d,1,constant_values=1),0,spacing=(s.res,)*3);v=v+s.lo-s.res
        import fast_simplification as fs
        v,f=fs.simplify(v.astype('<f4'),f.astype('<i4'),target_reduction=.62)   # keep silhouettes, drop flat detail
        with open(f'{OUT}/{name}.bin','wb') as o:o.write(np.array([len(v),len(f)],'<u4').tobytes());o.write(v.astype('<f4').tobytes());o.write(f.astype('<u4').tobytes())
        print(name,len(v),len(f))
def fig(f,x=0,z=0,yaw=0,h=1.8,cloak=True,arms='down',hat=False,lean=0,skirt=False,seat=False,y0=0):
    """standing figure, y up, facing +z at yaw 0"""
    s=h/1.8;c,n=np.cos(yaw),np.sin(yaw)
    P=lambda a,b,d:(x+(a*c+d*n)*s,y0+b*s,z+(-a*n+d*c)*s)
    cap=lambda a,b,r0,r1=None,k=.05:f.cap(P(*a),P(*b),r0*s,(r1 if r1 is not None else r0)*s,k*s)
    ell=lambda q,r,k=.04:f.ell(P(*q),(np.array(r)*s).tolist(),k*s)
    l=lean
    cap((.1,.06,.02),(.11,.5,0),.055,.075);cap((.11,.5,0),(.1,.92,0),.075,.1);cap((-.1,.06,.08),(-.11,.5,.05),.055,.075);cap((-.11,.5,.05),(-.1,.92,0),.075,.1)
    for q in(.1,-.1):cap((q,.05,.02),(q*1.3,.04,.2),.055,.045)
    cap((0,.95,0),(l,1.18,.0),.15,.15,.08);cap((l,1.15,0),(l,1.38,-.01),.155,.17,.08);cap((l-.17,1.43,0),(l+.17,1.43,0),.075,.075,.09)
    cap((l,1.45,0),(l,1.56,.02),.055,.055);ell((l,1.67,.03),(.085,.115,.1));cap((l,1.56,.1),(l,1.5,.1),.05,.02,.05)   # head, beard
    ell((l,1.665,.13),(.018,.03,.025),.02);cap((l-.05,1.7,.115),(l+.05,1.7,.115),.015,.015,.02)
    if hat:ell((l,1.76,.01),(.13,.05,.13),.03);cap((l,1.78,0),(l,1.86,0),.08,.06,.02)
    if arms=='cross':
        for q in(-1,1):cap((l+q*.2,1.42,0),(l+q*.27,1.16,.06),.062,.055);cap((l+q*.27,1.16,.06),(l-q*.06,1.2,.2),.05,.045)
    elif arms=='raise':
        cap((l+.2,1.43,0),(l+.42,1.5,.12),.06,.05);cap((l+.42,1.5,.12),(l+.6,1.78,.2),.047,.035);cap((l-.2,1.42,0),(l-.28,1.14,.02),.062,.055);cap((l-.28,1.14,.02),(l-.2,.98,.18),.05,.042)
    else:
        for q in(-1,1):cap((l+q*.2,1.42,0),(l+q*.27,1.14,-.01),.062,.055);cap((l+q*.27,1.14,-.01),(l+q*.22,.9,.12),.05,.04)
    if cloak or skirt:
        X=f.p;a=((X[...,0]-x)*c-(X[...,2]-z)*n)/s;d=((X[...,0]-x)*n+(X[...,2]-z)*c)/s;y=(X[...,1]-y0)/s
        t=np.clip((1.45-y)/1.32,0,1);ang=np.arctan2(a,d+.05);fold=.022*t*np.sin(ang*13+np.sin(y*5)*.7)+.012*t*np.sin(ang*29+1.7)
        R=(.2+.17*t**.9)+fold;r=np.sqrt((a-l*(1-t))**2+((d+.05)*1.18)**2)
        q=np.maximum(np.maximum(r-R,y-1.47),.1-y)
        if cloak and not skirt:q=np.maximum(q,-(np.sqrt((a*1.25)**2+(d-.34-.12*t)**2)-.27))   # open front
        f.add(q*.6*s,.045*s)
n=sys.argv[1] if len(sys.argv)>1 else ''
if n=='kossuth':f=F((-.6,-.02,-.6),(.6,1.95,.6),.0125);fig(f,arms='cross');f.save(n)
if n=='group1':
    f=F((-1.1,-.02,-.75),(1.1,2,.75),.016);fig(f,-.55,.05,-.35,1.75,arms='cross');fig(f,.05,.2,.05,1.82,cloak=False,arms='down',hat=True);fig(f,.6,-.05,.4,1.78);fig(f,.2,-.4,.2,1.85,hat=True);f.save(n)
if n=='group2':
    f=F((-1.1,-.02,-.75),(1.1,2.6,.75),.016);fig(f,-.5,.15,-.3,1.7,skirt=True,arms='cross');fig(f,.1,.1,.1,1.85,cloak=False,arms='raise',hat=True);fig(f,.6,-.15,.5,1.78);f.cap((.75,1.0,.2),(.55,2.5,-.1),.02);f.ell((.25,2.25,-.12),(.4,.24,.035),.05);f.save(n)
if n=='bocskai':
    f=F((-.7,-.02,-.6),(.7,2.05,.6),.0125);fig(f,arms='raise',hat=True);f.cap((.6,1.8,.2),(.6,.6,.3),.016);f.save(n)
if n=='citizen':f=F((-.6,-.02,-.6),(.6,1.95,.6),.014);fig(f,arms='down');f.save(n)
if n=='family':f=F((-1,-.02,-.6),(1,1.95,.6),.016);fig(f,-.4,0,.2,1.8,cloak=False);fig(f,.35,0,-.2,1.68,skirt=True,arms='cross');fig(f,0,.28,0,1.05,cloak=False);f.save(n)
if n=='phoenix':
    f=F((-1.3,-.05,-.7),(1.3,2.3,.7),.02);f.ell((0,.7,0),(.3,.48,.3));f.cap((0,1.05,.05),(0,1.5,.2),.17,.09,.1);f.ell((0,1.58,.26),(.1,.1,.14));f.cap((0,1.57,.36),(0,1.5,.52),.05,.012,.03)
    for q in(-1,1):
        for i in range(11):
            t=i/10;a=(q*(.22+.5*t),.85+.35*t,-.08);b=(q*(.55+.62*t),1.15+1.0*t-.1*abs(t-.7),-.22-.1*t);f.cap(a,b,.07,.03,.035)
        f.cap((q*.2,.85,0),(q*.75,1.25,-.1),.11,.08,.1)
    for i in range(7):t=(i-3)/3;f.cap((0,.45,-.18),(t*.42,.02+.1*abs(t),-.6),.08,.045,.05)
    f.save(n)
