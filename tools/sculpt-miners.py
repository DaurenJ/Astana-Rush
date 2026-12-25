# «Шахтёрская слава»: лепка двух горняков полем расстояний по фотографии. 1 ед. = 50 px фото.
import numpy as np, trimesh, base64, sys
from skimage.measure import marching_cubes
import fast_simplification as fs
A=np.array
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def cap(p,a,b,r0,r1):
    a,b=A(a,float),A(b,float); ba=b-a; t=np.clip(((p-a)@ba)/(ba@ba),0,1)
    return np.linalg.norm(p-a-t[...,None]*ba,axis=-1)-(r0+(r1-r0)*t)
def rot(p,c,ry=0,rz=0,rx=0):
    q=p-A(c,float)
    for ang,i,j in((ry,0,2),(rz,0,1),(rx,1,2)):
        if ang:
            c_,s_=np.cos(ang),np.sin(ang); u,v=q[...,i]*c_+q[...,j]*s_,-q[...,i]*s_+q[...,j]*c_
            q=q.copy(); q[...,i]=u;q[...,j]=v
    return q
def ell(p,c,r,**k):
    q=rot(p,c,**k); r=A(r,float); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/(r*r),axis=-1)
    return k0*(k0-1)/np.maximum(k1,1e-6)
def box(p,c,h,r=.05,**k):
    q=np.abs(rot(p,c,**k))-A(h,float)+r
    return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def U(k,*d):
    o=d[0]
    for e in d[1:]: o=smin(o,e,k)
    return o
def head(p,c,ry,capped):
    q=rot(p,c,ry=ry)            # лицо смотрит в +z
    e=lambda c,r,**k: ell(q,c,r,**k)
    d=U(.12,e((0,.12,-.05),(.41,.47,.47)),e((0,-.2,.1),(.32,.38,.34)),e((0,-.44,.24),(.17,.13,.15)))
    d=U(.06,d,e((0,.1,.36),(.3,.075,.1)),e((.2,-.1,.29),(.12,.1,.1)),e((-.2,-.1,.29),(.12,.1,.1)))
    d=smin(d,cap(q,(0,.06,.42),(0,-.13,.54),.05,.085),.05)
    for s in(-1,1): d=smax(d,-e((s*.15,-.005,.45),(.1,.06,.09)),.05)
    d=U(.03,d,e((0,-.25,.43),(.14,.036,.07)),e((0,-.33,.42),(.12,.04,.07)))
    for s in(-1,1): d=smin(d,e((s*.41,-.02,-.02),(.06,.14,.09)),.03)
    if capped:
        d=U(.04,d,e((0,.36,-.04),(.52,.24,.55),rx=-.12),box(q,(0,.21,-.04),(.44,.07,.46),.07))
        d=smin(d,e((0,.2,.5),(.36,.045,.25),rx=.25),.03)
    else:
        h=e((0,.27,-.1),(.45,.38,.49))+.012*np.sin(q[...,0]*26+q[...,1]*9)
        h=smax(h,-(q[...,1]-.12+.5*np.maximum(-q[...,2],0)),.05); d=smin(d,h,.03)
    return d
def boot(p,an,toe,w=.27):
    an,toe=A(an,float),A(toe,float); m=an*.35+toe*.65
    d=U(.12,cap(p,an,(an[0],.28,an[2]),.27,.29),cap(p,(an[0],.24,an[2]),(m[0],.24,m[2]),.28,.29),cap(p,(m[0],.2,m[2]),(toe[0],.17,toe[2]),.28,.22))
    dr=toe-an; ry=np.arctan2(dr[0],dr[2]); c=(an+toe)/2; L=np.hypot(dr[0],dr[2])/2+.3
    q=rot(p,(c[0],0,c[2]),ry=-ry); q2=rot(p,(c[0],0,c[2]),ry=ry)
    ax=(p[...,0]-c[0])*np.sin(ry)+(p[...,2]-c[2])*np.cos(ry); sx=(p[...,0]-c[0])*np.cos(ry)-(p[...,2]-c[2])*np.sin(ry)
    e=np.maximum(np.sqrt((ax/L)**2+(sx/.34)**2)-1,-1)*.33; sole=np.maximum(e,np.abs(p[...,1]-.08)-.08)
    return np.maximum(np.minimum(d,sole),-p[...,1])
def leg(p,hip,kn,an,seed):
    d=U(.18,cap(p,hip,kn,.62,.47),cap(p,kn,(an[0],an[1]-.02,an[2]),.45,.43))
    y=p[...,1]                    # складки брюк у колена и над сапогом
    f=np.exp(-((y-kn[1])/.55)**2)*.022+np.exp(-((y-.95)/.35)**2)*.022
    return d+f*np.sin(y*13+p[...,0]*4+p[...,2]*3+seed)
def hand(p,w,up,s):
    # ладонь под глыбой: пальцы отогнуты
    w=A(w,float); d=ell(p,w+A((0,.12,0)),(.24,.2,.26))
    for i in range(4): d=smin(d,cap(p,w+A((s*(-.18+.12*i),.2,.05)),w+A((s*(-.21+.14*i),.42,.4)),.085,.07),.05)
    return smin(d,cap(p,w+A((-s*.2,.12,0)),w+A((-s*.42,.38,.1)),.09,.07),.05)
def manA(p):
    z=.35; x,y,zz=p[...,0],p[...,1],p[...,2]
    t=U(.3,ell(p,(-1.38,6.3,z),(.86,1.0,.6)),ell(p,(-1.32,5.2,z),(.7,.95,.5)),ell(p,(-1.22,4.15,z),(.76,.62,.56)))
    for s in(-1,1): t=smin(t,ell(p,(-1.38+s*.36,6.5,z+.42),(.4,.32,.24),rz=s*.15),.08)
    t=smin(t,cap(p,(-1.36,6.9,z),(-1.36,7.4,z+.06),.38,.3),.15)
    t=t+.02*np.exp(-((x+1.33)/.06)**2)*(zz>z)*(y<6.8)                 # средняя линия
    for k in(5.5,5.15,4.85): t=t+.018*np.exp(-((y-k)/.05)**2)*(zz>z)
    belt=smax(ell(p,(-1.24,4.42,z),(.83,.9,.63)),np.abs(y-4.42)-.1,.03); t=smin(t,belt,.02)
    t=smin(t,box(p,(-1.24,4.42,z+.62),(.16,.13,.06),.03),.02)
    a=1e3
    for sh,el,wr in(((-2.2,7.0,z),(-2.38,8.4,z+.12),(-2.42,9.45,z)),((-.62,7.05,z),(-.55,8.4,z+.12),(-.6,9.45,z))):
        arm=U(.16,cap(p,sh,el,.46,.37),cap(p,el,wr,.36,.27))+.022*np.sin(y*9+x*5+sh[0])*np.exp(-((y-8.2)/.8)**2)
        arm=smin(arm,cap(p,A(wr)-A((0,.16,0)),A(wr)-A((0,.02,0)),.31,.31),.03)
        a=np.minimum(a,smin(arm,hand(p,wr,1,1 if sh[0]<-1 else -1),.05))
    # распахнутая куртка — раструб с крупными складками
    k=np.clip((7.25-y)/3.1,0,1.05); cx=-1.4-.2*k; rx=.84+.86*k**1.15; rz=.62+.42*k
    ang=np.arctan2((x-cx)/rx,(zz-z+.08)/rz); fold=1+.055*k*np.sin(ang*9+1)+.03*k*np.sin(ang*17)
    rr=np.sqrt(((x-cx)/rx)**2+((zz-z+.08)/rz)**2)/fold
    j=np.abs((rr-1)*np.minimum(rx,rz))*.85-.085
    j=smax(j,y-7.2,.1); j=smax(j,4.08+.1*np.sin(ang*3)-y,.04)
    op=np.where(zz>z-.1,.30+.42*k-np.abs(x-cx-.02),-1); j=smax(j,op,.04)
    lap=1e3
    for s in(-1,1): lap=np.minimum(lap,box(p,(-1.38+s*.62,6.55,z+.6),(.15,.5,.06),.04,rz=s*.28,ry=-s*.5))
    yoke=smin(cap(p,(-2.15,6.95,z-.05),(-.65,7.0,z-.05),.42,.42),cap(p,(-1.75,7.3,z-.15),(-1.0,7.3,z-.15),.2,.2),.15)
    yoke=smax(yoke,.36-np.linalg.norm((p-A((-1.37,7.2,z+.45)))*A((1,.6,1)),axis=-1),.06)
    coat=U(.06,j,lap,yoke)
    L=np.minimum(leg(p,(-1.6,3.95,z),(-2.1,2.15,z+.2),(-2.45,.62,z-.05),0),leg(p,(-.86,3.95,z),(-.3,2.2,z+.5),(-.02,.62,z+.35),2))
    d=smin(t,L,.14); d=smin(d,a,.12); d=smin(d,coat,.035)
    d=U(.03,d,boot(p,(-2.45,.55,z-.05),(-3.15,.2,z+.35)),boot(p,(-.02,.55,z+.35),(.06,.2,z+1.15)))
    return smin(d,head(p,(-1.36,7.86,z+.1),-.12,True),.05)
def manB(p):
    z=-.05; x,y,zz=p[...,0],p[...,1],p[...,2]
    t=U(.3,ell(p,(1.12,6.25,z),(.98,.92,.62),rz=-.12),ell(p,(1.14,5.2,z),(.76,.95,.5)),ell(p,(1.12,4.15,z),(.78,.62,.56)))
    for s in(-1,1): t=smin(t,ell(p,(1.06+s*.41,6.42-s*.08,z+.44),(.46,.35,.25),rz=s*.12),.07)
    t=smin(t,cap(p,(1.18,6.8,z-.02),(1.12,7.4,z+.02),.42,.32),.18)
    t=t+.025*np.exp(-((x-1.12)/.06)**2)*(zz>z)*(y<6.8)*(y>4.6)
    for k in(5.6,5.25,4.9): t=t+.022*np.exp(-((y-k)/.05)**2)*(zz>z)*(np.abs(x-1.12)<.45)
    belt=smax(ell(p,(1.12,4.4,z),(.84,.9,.62)),np.abs(y-4.42)-.11,.03); t=smin(t,belt,.02)
    t=smin(t,box(p,(1.12,4.42,z+.61),(.17,.13,.06),.03),.02)
    up=U(.12,cap(p,(.42,6.95,z),(.2,8.3,z+.15),.42,.33),ell(p,(.36,7.05,z),(.46,.5,.45)),ell(p,(.36,7.75,z+.16),(.33,.5,.32)),cap(p,(.2,8.3,z+.15),(.28,9.45,z+.1),.33,.2),ell(p,(.2,8.65,z+.14),(.33,.45,.31)))
    up=smin(up,hand(p,(.28,9.45,z+.1),1,-1),.06)
    dn=U(.12,cap(p,(2.0,6.65,z),(2.72,5.2,z-.02),.4,.32),ell(p,(2.05,6.62,z),(.48,.52,.47),rz=.4),ell(p,(2.4,5.85,z+.06),(.36,.55,.35),rz=.45),cap(p,(2.72,5.2,z-.02),(3.38,4.3,z+.15),.32,.19),ell(p,(2.9,4.97,z+.03),(.32,.45,.31),rz=.6))
    h=ell(p,(3.48,4.2,z+.22),(.3,.17,.28))
    for i in range(4): h=smin(h,cap(p,(3.4+.12*i,4.2,z+.35),(3.5+.13*i,4.02,z+.66),.08,.07),.04)
    dn=smin(dn,h,.06)
    L=np.minimum(leg(p,(1.5,3.9,z),(2.2,2.15,z+.35),(2.72,.62,z+.25),1),leg(p,(.72,3.95,z-.05),(0,2.15,z-.35),(-.7,.62,z-.6),3))
    d=smin(t,L,.14); d=smin(d,up,.16); d=smin(d,dn,.16)
    d=U(.03,d,boot(p,(2.72,.55,z+.25),(2.86,.2,z+1.05)),boot(p,(-.7,.55,z-.6),(-1.4,.2,z-.2)))
    return smin(d,head(p,(1.08,7.9,z+.08),.85,False),.05)
def solve(f,lo,hi,h,n):
    ax=[np.arange(l,u,h) for l,u in zip(lo,hi)]
    P=np.stack(np.meshgrid(*ax,indexing='ij'),-1); D=np.stack([f(P[i:i+1])[0] for i in range(len(P))])
    v,t,_,_=marching_cubes(D,0,spacing=(h,)*3); v=v+A(lo); t=t[:,::-1]
    m=trimesh.Trimesh(v,t); m=max(m.split(only_watertight=False),key=lambda q:len(q.faces))
    v,t=fs.simplify(m.vertices.astype('f4'),m.faces.astype('i4'),target_count=n,agg=4)
    m=trimesh.Trimesh(v,t); 
    if m.volume<0: m.invert()
    return m
rng=np.random.default_rng(4)
def chunk(c,h,j=.12,ry=0,rz=0):
    s=A([[a,b,d] for a in(-1,1) for b in(-1,1) for d in(-1,1)],float); pts=[]
    for q in s:
        for i in range(3):
            u=q.copy(); u[i]*=1-rng.uniform(.08,.35); pts.append(u*A(h)+rng.uniform(-j,j,3)*A((1,.5,1)))
    pts=A(pts); m=trimesh.Trimesh(pts).convex_hull if False else trimesh.convex.convex_hull(pts)
    for a,ax in((ry,(0,1,0)),(rz,(0,0,1))): m.apply_transform(trimesh.transformations.rotation_matrix(a,ax))
    m.apply_translation(c); return m
R=[]
# пласт: слоистая плита
for c,h in(((-.75,10.05,.2),(1.85,.2,.78)),((-.95,10.4,.18),(1.85,.24,.88)),((.55,10.35,.2),(.72,.3,.82)),((-.6,10.78,.15),(1.95,.23,.86)),((-1.1,11.05,.1),(1.35,.14,.72)),((.6,11.0,.12),(.62,.14,.7)),((-2.35,10.5,.2),(.42,.36,.7))):
    R.append(chunk(c,h,.07,rz=rng.uniform(-.025,.025)))
# глыба под рукой и осыпь
for c,h in(((3.12,3.72,-.1),(.72,.34,.75)),((3.05,3.05,-.15),(.8,.36,.7)),((3.0,2.45,-.2),(.62,.32,.62)),((2.95,1.85,-.25),(.52,.36,.55)),((1.9,.55,-.5),(1.55,.6,.8)),((1.3,1.45,-.6),(1.05,.45,.65)),((1.1,2.2,-.65),(.85,.4,.55)),((2.5,1.2,-.5),(.75,.5,.6)),((1.0,2.9,-.7),(.6,.4,.45)),((-1.5,.35,-.35),(.62,.36,.5)),((-1.05,.6,-.5),(.4,.35,.4)),((3.4,.3,-.1),(.4,.32,.5))):
    R.append(chunk(c,h,.17,ry=rng.uniform(-.55,.55),rz=rng.uniform(-.14,.14)))
rock=trimesh.util.concatenate(R)
N=int(sys.argv[1]) if len(sys.argv)>1 else 5200
ma=solve(manA,(-3.8,-.05,-1.2),(.7,10.2,2.0),.04,N); mb=solve(manB,(-2,-.05,-1.4),(4.2,10.2,1.5),.04,int(N*.85))
full=lambda p:np.minimum(manA(p),manB(p))
def rockd(p):
    d=np.full(len(p),9.)
    for r in R:
        n,o=r.face_normals,r.triangles[:,0]; d=np.minimum(d,((p[:,None]-o[None])*n[None]).sum(-1).max(1))
    return d
def ao(v,n):
    s=np.zeros(len(v))
    for h,w in((.1,1.2),(.25,.9),(.5,.55),(.9,.3)):
        q=v+n*h; s+=w*np.clip(h-np.minimum(full(q),rockd(q)),0,h)
    return np.clip(1-s*.82,.2,1)
def pack(m,flat):
    if flat: v=m.triangles.reshape(-1,3); n=np.repeat(m.face_normals,3,0); f=None
    else: v,n,f=m.vertices,m.vertex_normals,m.faces
    c=ao(v,n); q=np.round(np.clip((v-A((-4,-.1,-2)))/12,0,1)*65535).astype('<u2')
    return dict(v=base64.b64encode(q.tobytes()).decode(),c=base64.b64encode(np.round(c*255).astype('u1').tobytes()).decode(),f=None if f is None else base64.b64encode(f.astype('<u2').tobytes()).decode())
men=trimesh.util.concatenate([ma,mb]); a=pack(men,0); b=pack(rock,1)
o="""// Горняки «Шахтёрской славы» (Қарағанды): фигуры вылеплены по фотографии скриптом tools/sculpt-miners.py.
// Координаты — 16 бит, c — запечённая тень в складках. Файл создан скриптом, руками не править.
import * as THREE from 'three';
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function build(v, c, f) {
  const q = new Uint16Array(bytes(v).buffer), a = bytes(c), pos = new Float32Array(q.length), col = new Float32Array(q.length);
  for (let i = 0; i < q.length; i += 3) {
    pos[i] = q[i] / 65535 * 12 - 4; pos[i + 1] = q[i + 1] / 65535 * 12 - .1; pos[i + 2] = q[i + 2] / 65535 * 12 - 2;
    col[i] = col[i + 1] = col[i + 2] = a[i / 3] / 255;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (f) g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(f).buffer), 1));
  g.computeVertexNormals();
  return g;
}
"""
o+="export const minersGeo = () => build('%s', '%s', '%s');\nexport const coalGeo = () => build('%s', '%s');\n"%(a['v'],a['c'],a['f'],b['v'],b['c'])
open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../src/minersStatue.js'),'w').write(o); print(len(men.faces),len(rock.faces),len(o)//1024,'KB')
