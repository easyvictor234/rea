"""PNG -> WebP cu transparență: python cadre.py <src> <public/seq> [nr. cadre]
Cadrele lipsă se calculează din vecini, prin flux optic; cele randate se folosesc ca atare."""
import sys, glob, os
import numpy as np, cv2
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
src, out = sys.argv[1:3]; N = int(sys.argv[3]) if len(sys.argv) > 3 else 60
cv2.setNumThreads(1)
def load(k, i):  # RGBA premultiplicat, 0..1
    im = Image.open(f'{src}/{k}/{i:03d}.png')
    if k == 'lapte':  # randat pe negru: alfa vine din luminozitate
        c = np.asarray(im.convert('RGB')).astype('f4') / 255; c = np.clip((c - .02) / .98, 0, 1)
        return np.dstack([c, np.clip(c.max(2) * 1.3, 0, 1)])
    c = np.asarray(im.convert('RGBA')).astype('f4') / 255; c[..., :3] *= c[..., 3:]; return c
def gray(p): return (np.clip(p[..., :3].mean(2) * .85 + p[..., 3] * .15, 0, 1) * 255).astype('u1')
def flow(a, b):
    d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(0); return d.calc(gray(a), gray(b), None)
h = w = 840; gx, gy = np.meshgrid(np.arange(w, dtype='f4'), np.arange(h, dtype='f4'))
def warp(im, f, s): return cv2.remap(im, gx - f[..., 0] * s, gy - f[..., 1] * s, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def save(k, i, p):
    p = np.clip(p, 0, 1); a = p[..., 3:]; c = np.where(a > 1e-3, p[..., :3] / np.maximum(a, 1e-3), 0)
    im = Image.fromarray((np.dstack([np.clip(c, 0, 1), a]) * 255 + .5).astype('u1'), 'RGBA')
    for s in (840, 480):
        os.makedirs(f'{out}/{k}/{s}', exist_ok=True)
        (im if s == h else im.resize((s, s), Image.LANCZOS)).save(f'{out}/{k}/{s}/{i:02d}.webp', quality=80, alpha_quality=85, method=4)
def span(job):
    k, i, j = job; a = load(k, i); save(k, i, a)
    if j is None: return
    if j - i > 1:
        b = load(k, j); ab, ba = flow(a, b), flow(b, a)
        for m in range(i + 1, j):
            t = (m - i) / (j - i); save(k, m, warp(a, ab, t) * (1 - t) + warp(b, ba, 1 - t) * t)
jobs = []
for d in sorted(glob.glob(src + '/*/')):
    k = os.path.basename(d[:-1]); have = sorted(int(os.path.basename(f)[:3]) for f in glob.glob(d + '*.png'))
    if not have: continue
    assert have[0] == 0 and have[-1] == N - 1, (k, have[0], have[-1]); jobs += [(k, i, j) for i, j in zip(have, have[1:] + [None])]
with ThreadPoolExecutor(4) as e: list(e.map(span, jobs))
