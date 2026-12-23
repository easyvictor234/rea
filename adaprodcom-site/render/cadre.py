"""PNG -> WebP cu transparenta: python cadre.py <src> <public/seq>"""
import sys,glob,os
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
src,out=sys.argv[1:3]
def one(f):
    k,i=f.split('/')[-2],int(os.path.basename(f)[:3]); im=Image.open(f)
    if k=='lapte':
        c=np.asarray(im.convert('RGB')).astype(float)/255; c=np.clip((c-.02)/.98,0,1)
        a=np.clip(c.max(2)*1.3,0,1); c=np.where(a[...,None]>0,c/np.maximum(a[...,None],1e-4),0)
        im=Image.fromarray((np.dstack([np.clip(c,0,1),a])*255+.5).astype('uint8'),'RGBA')
    else: im=im.convert('RGBA')
    for s in (840,480):
        os.makedirs(f'{out}/{k}/{s}',exist_ok=True); im.resize((s,s),Image.LANCZOS).save(f'{out}/{k}/{s}/{i:02d}.webp',quality=80,alpha_quality=85,method=5)
with ThreadPoolExecutor(4) as e: list(e.map(one,sorted(glob.glob(src+'/*/*.png'))))
