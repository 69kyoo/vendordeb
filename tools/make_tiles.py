"""Procedural facade tiles (NOT photographs of any real building). 4 bays x 2 floors, albedo + normal + roughness. python tools/make_tiles.py"""
import cv2,numpy as np,os,random,sys
OUT=os.path.join(os.path.dirname(__file__),'../public/facades');os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(3);random.seed(5)
def noise(h,w,s):
    a=np.zeros((h,w),np.float32);amp=1;t=0
    for k in(s,s//2,s//4,s//8):
        k=max(k,1);g=rng.random((max(2,h//k),max(2,w//k))).astype(np.float32);g=np.pad(g,((0,1),(0,1)),'wrap')
        a+=amp*cv2.resize(g,(w+k,h+k),interpolation=cv2.INTER_CUBIC)[:h,:w];t+=amp;amp*=.55
    return a/t-.5
class T:
    def __init__(s,W,H,wall=(232,232,232)):
        s.W,s.H=W,H;s.a=np.full((H,W,3),wall,np.float32);s.z=np.zeros((H,W),np.float32);s.r=np.full((H,W),.9,np.float32)
    def rect(s,x0,y0,x1,y1,c=None,z=None,r=None):
        q=np.s_[max(0,int(y0)):int(y1),max(0,int(x0)):int(x1)]
        if c is not None:s.a[q]=c
        if z is not None:s.z[q]=z
        if r is not None:s.r[q]=r
    def mask(s,m,c=None,z=None,r=None):
        if c is not None:s.a[m]=c
        if z is not None:s.z[m]=z
        if r is not None:s.r[m]=r
    def window(s,x0,y0,x1,y1,arch=False,cols=2,rows=(.32,),fr=(74,84,92),curt=None,depth=-9):
        X,Y=np.meshgrid(np.arange(s.W),np.arange(s.H));m=(X>=x0)&(X<x1)&(Y>=y0)&(Y<y1);R=(x1-x0)/2
        if arch:m&=(Y>=y0+R)|((X-(x0+x1)/2)**2+(Y-y0-R)**2<R*R)
        g=np.clip((Y-y0)/(y1-y0),0,1)[...,None];sky=np.array([86,74,62],np.float32)*(1-g)+np.array([44,40,36],np.float32)*g
        s.a[m]=sky[m];s.z[m]=depth;s.r[m]=.12
        ct=curt if curt is not None else random.choice([0,1,1,2,3])
        inner=m&(X>x0+5)&(X<x1-5)
        if ct==1:                                         # lace curtain
            k=inner&(Y>y0+(y1-y0)*.12);s.a[k]=s.a[k]*.45+(150+26*np.sin(X*.5))[k][:,None]*.55
        if ct==2:                                         # shutter half down
            k=m&(Y<y0+(y1-y0)*random.choice([.35,.55,.8]));s.a[k]=((178+22*((Y%9)<2)*-1))[k][:,None];s.r[k]=.7;s.z[k]=depth+3
        e=max(4,int((x1-x0)*.055))
        er=cv2.erode(m.astype(np.uint8),np.ones((2*e+1,2*e+1),np.uint8),borderValue=0).astype(bool);f=m&~er
        for i in range(1,cols):c=x0+(x1-x0)*i/cols;f|=m&(abs(X-c)<e*.6)
        for q in rows:c=y0+(y1-y0)*q;f|=m&(abs(Y-c)<e*.6)
        s.mask(f,fr,depth+4,.5)
        # contact shadow of the reveal
        sh=m&((Y-y0)<14);s.a[sh]*=.62;sh=m&((X-x0)<8);s.a[sh]*=.75
        return m
    def save(s,n,dirt=.10):
        nz=noise(s.H,s.W,256);fn=noise(s.H,s.W,16);k=(s.r>.75)
        s.a*=(1+dirt*nz*2+.05*fn)[...,None]
        st=np.repeat(cv2.resize(rng.random((1,s.W//6)).astype(np.float32),(s.W,1)),s.H,0);s.a[k]*=(1-.05*st)[k][:,None]
        ao=cv2.GaussianBlur(s.z,(0,0),7)-s.z;s.a*=np.clip(1-np.clip(ao,0,20)*.022,.55,1)[...,None]
        z=cv2.GaussianBlur(s.z,(0,0),1.1)+fn*k*1.1
        gx=(np.roll(z,-1,1)-np.roll(z,1,1))*.5;gy=(np.roll(z,-1,0)-np.roll(z,1,0))*.5
        N=np.dstack([-gx*.55,gy*.55,np.ones_like(z)]);N/=np.linalg.norm(N,axis=2,keepdims=True)
        cv2.imwrite(f'{OUT}/{n}_diff.jpg',np.clip(s.a,0,255).astype(np.uint8),[1,88]);cv2.imwrite(f'{OUT}/{n}_nor.jpg',((N[...,::-1]*.5+.5)*255).astype(np.uint8),[1,90])
        o=np.dstack([np.zeros_like(z),s.r*255,np.clip(1-np.clip(ao,0,20)*.03,0,1)*255]);cv2.imwrite(f'{OUT}/{n}_arm.jpg',o.astype(np.uint8),[1,85])
W,H=2048,1024;B=W//4;FL=H//2
def trim(t,x0,y0,x1,y1,w=20,c=(246,246,246),z=6):t.rect(x0-w,y0-w,x1+w,y1+w,c,z)
def classic():
    t=T(W,H);PX=B/3.
    for f in(0,1):
        o=f*FL;t.rect(0,o+FL-26,W,o+FL-8,(247,247,247),7);t.rect(0,o+FL-8,W,o+FL,(236,236,236),3)
        for b in range(4):
            c=b*B+B/2;x0,x1=c-92,c+92;y0,y1=o+110,o+FL-88
            trim(t,x0,y0,x1,y1);t.rect(x0-34,y1+14,x1+34,y1+32,(240,240,240),14)
            if f==0:
                for k in range(34):t.rect(c-(150-k*0),o+58+k,c+150,o+59+k)
                t.rect(c-138,o+66,c+138,o+82,(248,248,248),16)
                X,Y=np.meshgrid(np.arange(W),np.arange(H));m=(Y<o+66)&(Y>o+18+abs(X-c)*.35)&(abs(X-c)<138);t.mask(m,(242,242,242),9)
            else:t.rect(c-130,o+70,c+130,o+86,(248,248,248),14)
            t.window(x0,y0,x1,y1,cols=2,rows=(.3,))
    t.save('classic')
def ground(name,arch,shop):
    t=T(W,FL,(226,226,226));z=t.z
    for y in range(0,FL-60,58):t.rect(0,y,W,y+5,(206,206,206),-5)
    for r_,y in enumerate(range(0,FL-60,58)):
        for x in range((r_%2)*64,W,128):t.rect(x,y,x+4,y+58,(208,208,208),-5)
    t.rect(0,FL-60,W,FL,(150,154,158),6)
    for b in range(4):
        c=b*B+B/2;door=b==2;hw=128 if shop else 88;x0,x1=c-hw,c+hw;y0=96 if arch else 120;y1=FL-4 if door or shop else FL-150
        X,Y=np.meshgrid(np.arange(W),np.arange(FL))
        if arch:
            m=(X>=x0-26)&(X<x1+26)&(Y<y1)&((Y>=y0+hw)|((X-c)**2+(Y-y0-hw)**2<(hw+26)**2));t.mask(m,(240,240,240),7)
        else:trim(t,x0,y0,x1,y1,22)
        if door:
            t.window(x0,y0,x1,y1,arch,2,(.34,.62),(58,74,98),0);k=(X>x0+12)&(X<x1-12)&(Y>y0+(y1-y0)*.62)&(Y<y1);t.mask(k,(52,66,90),-5,.6)
        elif shop:t.window(x0,y0,x1,y1,arch,1,(.3,),random.choice([(60,62,64),(48,60,44),(52,44,70)]),0)
        else:t.window(x0,y0,x1,y1,arch,2,(.32,),(74,84,92))
    if shop and not arch:t.rect(0,52,W,84,(120,122,124),10)
    t.save(name)
def block():
    t=T(W,H,(222,224,225))
    for f in(0,1):
        o=f*FL;t.rect(0,o,W,o+5,(168,170,172),-6)
        for b in range(4):
            t.rect(b*B,o,b*B+5,o+FL,(170,172,174),-6);c=b*B+B/2
            if b%4==1:
                t.rect(c-215,o+40,c+215,o+FL-20,(120,124,128),-18);t.window(c-190,o+70,c-20,o+FL-60,cols=1,rows=(.5,),fr=(228,230,232),depth=-22);t.window(c+10,o+70,c+190,o+330,cols=2,rows=(),fr=(228,230,232),depth=-22)
                t.rect(c-220,o+300,c+220,o+FL-24,(196,200,204),16)
                for x in range(int(c-215),int(c+215),22):t.rect(x,o+306,x+3,o+FL-30,(172,176,180),12)
            else:t.window(c-150,o+120,c+150,o+390,cols=3 if b==2 else 2,rows=(),fr=(230,232,234));t.rect(c-162,o+390,c+162,o+404,(190,192,194),8)
    t.save('block',.13)
def house():
    t=T(W,FL,(230,230,230));t.rect(0,FL-70,W,FL,(160,163,166),6);t.rect(0,0,W,22,(244,244,244),12);t.rect(0,22,W,34,(238,238,238),6)
    for b in range(4):
        c=b*B+B/2
        if b==3:trim(t,c-150,120,c+150,FL-4,18);t.window(c-150,120,c+150,FL-4,False,2,(),(48,66,88),0);t.rect(c-140,130,c-8,FL-6,(50,72,98),-5,.6);t.rect(c+8,130,c+140,FL-6,(50,72,98),-5,.6)
        else:trim(t,c-82,120,c+82,FL-150,18);t.rect(c-116,84,c+116,98,(246,246,246),13);t.window(c-82,120,c+82,FL-150)
    t.save('house')
def plain():
    t=T(W//2,FL,(214,214,212));t.rect(0,FL-50,W//2,FL,(158,160,162),4);t.window(330,150,480,300,cols=2,rows=(),fr=(150,156,160));t.save('plain',.2)
{'a':lambda:(classic(),house(),plain()),'b':lambda:(ground('gArch',True,False),ground('gShop',False,True)),'c':block}[sys.argv[1]]()
