"""Frames <src>/<k>/NNN.png (800x800) + plan.png (1920x1080) -> webp. Missing frames: optical-flow in-between (preview only)."""
from PIL import Image; import os,sys,glob
import numpy as np, cv2
S='/home/user/rea/adaprodcom-site/public/seq/' if len(sys.argv)<3 else sys.argv[2]+'/'
src=sys.argv[1]; lipsa=0
for k in('cereale','nutret','lapte'):
    os.makedirs(S+k,exist_ok=True); p=Image.open(f'{src}/{k}/plan.png').convert('RGB'); p.save(f'{S}{k}/plan.webp',quality=86,method=6); print(k,p.size,'colt',p.getpixel((30,500) if k!='nutret' else (1880,500)))
    have={int(os.path.basename(f)[:3]):f for f in glob.glob(f'{src}/{k}/0*.png')}
    if not have: print('fara cadre',k); continue
    for i in range(60):
        if i in have: a=cv2.imread(have[i])
        else:
            lipsa+=1; lo=max([j for j in have if j<i],default=min(have)); hi=min([j for j in have if j>i],default=max(have)); A,B=cv2.imread(have[lo]),cv2.imread(have[hi]); t=0 if hi==lo else min(1,max(0,(i-lo)/(hi-lo)))
            if hi-lo>4: a=A if t<.5 else B
            else:
                n=A.shape[0]; ga,gb=[cv2.cvtColor(x,cv2.COLOR_BGR2GRAY) for x in(A,B)]; d=cv2.DISOpticalFlow_create(2); F,G=d.calc(ga,gb,None),d.calc(gb,ga,None); y,x=np.mgrid[0:n,0:n].astype('f4')
                wa=cv2.remap(A,x-t*F[...,0],y-t*F[...,1],1,borderMode=cv2.BORDER_REPLICATE); wb=cv2.remap(B,x-(1-t)*G[...,0],y-(1-t)*G[...,1],1,borderMode=cv2.BORDER_REPLICATE); a=cv2.addWeighted(wa,1-t,wb,t,0)
        im=Image.fromarray(a[...,::-1])
        for s,n in(('lat',800),('mobil',560)): os.makedirs(f'{S}{k}/{s}',exist_ok=True); im.resize((n,n),Image.LANCZOS).save(f'{S}{k}/{s}/{i:02d}.webp',quality=82,method=4)
print('interpolate',lipsa)
