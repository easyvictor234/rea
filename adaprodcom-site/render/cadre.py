"""Frames g/<k>/*.png -> webp 'lat' (1280x720) and 'mobil' (640 square crop). Missing frames: flow in-between (preview only)."""
from PIL import Image; import os,sys,glob
import numpy as np, cv2
S='/home/user/rea/adaprodcom-site/public/seq/'; FX={'cereale':.66,'nutret':.33,'lapte':.67}
src=sys.argv[1]; lipsa=0
for k,fx in FX.items():
    have={int(os.path.basename(f)[:3]):f for f in glob.glob(f'{src}/{k}/*.png')}
    if not have: print('fara cadre',k); continue
    rd=lambda i: cv2.resize(cv2.imread(have[i]),(1280,720),interpolation=cv2.INTER_AREA)
    for s in('lat','mobil'): os.makedirs(S+k+'/'+s,exist_ok=True)
    for i in range(60):
        if i in have: a=rd(i)
        else:
            lipsa+=1; lo=max([j for j in have if j<i],default=min(have)); hi=min([j for j in have if j>i],default=max(have)); A,B=rd(lo),rd(hi); t=0 if hi==lo else min(1,max(0,(i-lo)/(hi-lo)))
            if hi-lo>4: a=A if t<.5 else B
            else:
                ga,gb=[cv2.cvtColor(x,cv2.COLOR_BGR2GRAY) for x in(A,B)]; d=cv2.DISOpticalFlow_create(2); F,G=d.calc(ga,gb,None),d.calc(gb,ga,None); y,x=np.mgrid[0:720,0:1280].astype('f4')
                wa=cv2.remap(A,x-t*F[...,0],y-t*F[...,1],1,borderMode=cv2.BORDER_REPLICATE); wb=cv2.remap(B,x-(1-t)*G[...,0],y-(1-t)*G[...,1],1,borderMode=cv2.BORDER_REPLICATE); a=cv2.addWeighted(wa,1-t,wb,t,0)
        im=Image.fromarray(a[...,::-1]); im.save(f'{S}{k}/lat/{i:02d}.webp',quality=80,method=4)
        x0=int(min(560,max(0,fx*1280-360))); im.crop((x0,0,x0+720,720)).resize((640,640),Image.LANCZOS).save(f'{S}{k}/mobil/{i:02d}.webp',quality=78,method=4)
print('interpolate',lipsa)
