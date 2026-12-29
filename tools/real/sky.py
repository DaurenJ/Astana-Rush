import cv2,numpy as np,json,os
D='/home/claude/astana-rush/assets/sky';os.makedirs(D,exist_ok=True)
W=2048;out={}
# имя: (файл, где сейчас солнце/куда его поставить в долях ширины или None+сдвиг, экспозиция горизонта, гамма насыщенности)
J={'day':('kloppenheim_05_2k',None,.25,.50,2.0),'sunset':('umhlanga_sunrise_1k','sun',.789,.34,1.5),'dawn':('umhlanga_sunrise_1k','sun',.711,.34,1.6),
 'cloud':('evening_road_01_puresky_1k',None,.62,.42,1.5),'snow':('winter_lake_01_1k',None,.45,.46,1.4),'rain':('aristea_wreck_puresky_1k',None,.25,.30,.5)}
LOW={'sunset':344,'dawn':344,'snow':356}
WARM={'sunset':(1.42,.86,.86),'dawn':(1.12,1.,.94)}
for k,(f,m,at,target,sat) in J.items():
    h=cv2.imread('hdr/'+f+'.hdr',cv2.IMREAD_UNCHANGED);h=cv2.resize(h,(W,1024),interpolation=cv2.INTER_CUBIC);h=np.maximum(h,0)
    if k=='sunset': h=h[:,::-1]
    if m=='sun':
        l=cv2.GaussianBlur(h[:540],(0,0),4).mean(2);x=int(np.unravel_index(l.argmax(),l.shape)[1]);h=np.roll(h,int(at*W)-x,1)
    else: h=np.roll(h,int(at*W),1)
    c=h[102:614].copy()                      # 0.1π…0.6π
    hz=c[396:404];amb=np.median(hz.reshape(-1,3),0)
    e=-np.log(1-target)/max(1e-6,np.median(c[300:396,int(.6*W):int(.9*W)].mean(2)));x=1-np.exp(-c*e)
    x=np.clip(x,0,1);g=x.mean(2,keepdims=True);x=np.clip(g+(x-g)*sat,0,1)
    if k in WARM: d=(.35+.65*np.clip(np.arange(512)/360,0,1))[:,None,None];x=x*(1+(np.array(WARM[k][::-1])-1)*d)
    if k=='sunset':
        yy,xx=np.mgrid[0:512,0:W];band=np.exp(-np.clip(372-yy,0,None)/95.);sun=np.exp(-(((xx-at*W)/330.)**2+((yy-350)/120.)**2));core=np.exp(-(((xx-at*W)/60.)**2+((yy-345)/40.)**2))
        a_=np.clip(.62*band+.5*sun,0,.93)[:,:,None];x=x*(1-a_)+np.array([.13,.36,.88])*a_;x=x+core[:,:,None]*np.array([.45,.75,.6]);x=np.clip(x,0,1)
    x=np.clip(x,0,1)**(1/2.2)
    # горизонт: деревья и поле исходного места уходят в дымку
    row=cv2.GaussianBlur(np.median(x[LOW.get(k,376)-26:LOW.get(k,376)-4],0,keepdims=True),(0,0),160,borderType=cv2.BORDER_REPLICATE)
    y=np.arange(512)[:,None,None];t=np.clip((y-LOW.get(k,376))/26,0,1);t=t*t*(3-2*t);x=x*(1-t)+row*t
    i=(np.clip(x,0,1)*255).astype('uint8');cv2.imwrite(f'{D}/{k}.webp',i,[cv2.IMWRITE_WEBP_QUALITY,82])
    a=int(.6*W);b=int(.9*W);q=lambda y:'#%02x%02x%02x'%tuple(int(v) for v in np.median(i[max(0,y-6):y+6,a:b].reshape(-1,3),0)[::-1])
    out[k]=[q(6),q(212),q(323),q(389),q(405)];print(k,out[k],os.path.getsize(f'{D}/{k}.webp')//1024,'KB')
cv2.imwrite('/tmp/t/sk.png',np.vstack([cv2.resize(cv2.imread(f'{D}/{k}.webp'),(1024,256)) for k in J]))
