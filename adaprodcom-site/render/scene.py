"""Randează secvențele 3D: blender-python scene.py <cereale|nutret|lapte> <outdir> <size> <samples> <frames total> [frame,...]"""
import bpy, sys, math, random, os
from mathutils import Vector, Matrix, Euler
kind, out, size, spp, total = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
frames = [int(x) for x in sys.argv[6].split(',')] if len(sys.argv) > 6 else range(total)
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets')
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = spp
S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
S.cycles.max_bounces = 14; S.cycles.transmission_bounces = 12; S.cycles.transparent_max_bounces = 16
S.cycles.seed = 1; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .04; S.cycles.adaptive_min_samples = 12
S.render.resolution_x = S.render.resolution_y = size
S.render.film_transparent = True; S.cycles.film_transparent_glass = True
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'
S.render.use_persistent_data = True
S.view_settings.view_transform = 'AgX'
try: S.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print(e)
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True
nt = W.node_tree; bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(A + '/studio.hdr')
nt.links.new(env.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.35

def area(loc, energy, sz, color):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = energy; l.size = sz; l.color = color
    o = bpy.data.objects.new('a', l); o.location = loc; o.visible_camera = o.visible_transmission = False
    o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
def mat(name, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m, b
def vary(m, b, stops):  # culoare diferită pentru fiecare instanță
    t = m.node_tree; info = t.nodes.new('ShaderNodeObjectInfo'); r = t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color = stops[0]; r.color_ramp.elements[1].color = stops[-1]
    for i, c in enumerate(stops[1:-1]): r.color_ramp.elements.new((i + 1) / (len(stops) - 1)).color = c
    t.links.new(info.outputs['Random'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
def mesh(name, verts, faces, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.update(); return me
def link(me, parent, mw=None):
    o = bpy.data.objects.new(me.name, me); S.collection.objects.link(o); o.parent = parent
    if mw is not None: o.matrix_local = mw
    return o
def lathe(prof, seg=128):
    v, f = [], []
    for (r, z) in prof:
        for i in range(seg):
            a = 2 * math.pi * i / seg; v.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(len(prof) - 1):
        for i in range(seg):
            k = (i + 1) % seg; f.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    return v, f
def smoothp(pts, n=10):  # Catmull-Rom
    P = [pts[0]] + pts + [pts[-1]]; o = []
    for i in range(1, len(P) - 2):
        for s in range(n):
            t = s / n; a, b, c, d = P[i-1], P[i], P[i+1], P[i+2]
            o.append(tuple(0.5 * (2*b[k] + (c[k]-a[k])*t + (2*a[k]-5*b[k]+4*c[k]-d[k])*t*t + (3*b[k]-a[k]-3*c[k]+d[k])*t**3) for k in (0, 1)))
    return o + [pts[-1]]

def detail(m, b, scale, strength, dist, stretch=(1, 1, 1), dark=.0, dscale=3):
    t = m.node_tree; tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    t.links.new(tc.outputs['Object'], mp.inputs[0])
    nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 6; t.links.new(mp.outputs[0], nz.inputs['Vector'])
    bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = strength; bu.inputs['Distance'].default_value = dist
    t.links.new(nz.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
    if dark:
        n2 = t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = dscale; n2.inputs['Detail'].default_value = 3; t.links.new(mp.outputs[0], n2.inputs['Vector'])
        mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .35; mr.inputs['From Max'].default_value = .65; mr.inputs['To Min'].default_value = 1 - dark; t.links.new(n2.outputs[0], mr.inputs[0])
        old = b.inputs['Base Color'].links[0].from_socket; hs = t.nodes.new('ShaderNodeHueSaturation')
        t.links.new(old, hs.inputs['Color']); t.links.new(mr.outputs[0], hs.inputs['Value']); t.links.new(hs.outputs[0], b.inputs['Base Color'])
root = bpy.data.objects.new('root', None); S.collection.objects.link(root)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
def look(pos, target, lens):
    cam.location = pos; cam.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
ease = lambda t: t * t * (3 - 2 * t)
mix = lambda a, b, t: a + (b - a) * t

def kernel():
    v, f, n, k = [], [], 16, 24
    for j in range(n + 1):
        th = math.pi * j / n
        for i in range(k):
            a = 2 * math.pi * i / k; r = math.sin(th) ** 0.72 * (1 - .1 * math.cos(th))
            y, z = r * math.cos(a) * .5, r * math.sin(a) * .46
            if z > 0: z -= 0.34 * math.exp(-(y / .085) ** 2) * r  # șanțul bobului
            v.append((-math.cos(th) * 1.08, y, z))
    for j in range(n):
        for i in range(k): f.append((j*k+i, j*k+(i+1)%k, (j+1)*k+(i+1)%k, (j+1)*k+i))
    return v, f

if kind == 'cereale':
    S.view_settings.exposure = .3
    area((3, -3, 4), 420, 2, (1, .86, .68)); area((-4, 1.5, 2.5), 260, 1.5, (1, .75, .5)); area((0, -5, .5), 40, 4, (.8, .9, 1))
    bpy.ops.import_scene.gltf(filepath=A + '/bucket/b.gltf')
    ob = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in ob for v in o.data.vertices]
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    print('BUCKET', lo, hi, [o.name for o in ob])
    zmax_rim = float(os.environ.get('RIM', '0')) or hi.z
    s = 2.0 / (hi.x - lo.x); c = (lo + hi) / 2
    fit = Matrix.Scale(s, 4) @ Matrix.Translation((-c.x, -c.y, -lo.z))
    for o in ob: mw = fit @ o.matrix_world; o.parent = root; o.matrix_local = mw
    H = (hi.z - lo.z) * s; rim = float(os.environ.get('RIMF', '.585')) * H; R = float(os.environ.get('RAD', '.86'))
    km, kb = mat('bob', Roughness=.5, Specular_IOR_Level=.35)
    vary(km, kb, [(.27, .115, .032, 1), (.45, .23, .075, 1), (.62, .38, .155, 1), (.37, .17, .05, 1), (.54, .3, .11, 1)])
    detail(km, kb, 5, .16, .06, (.5, 3, 3), .28, 1.2)
    me = mesh('bob', *kernel(), km)
    top = lambda r: rim + .3 * R * (1 - (r / R) ** 2) - .08
    fm, _ = mat('umplere', Base_Color=(.1, .045, .014, 1), Roughness=1)
    prof = [(R * .93, rim - .3)] + [(R * (1 - i / 12) + 1e-4, top(R * (1 - i / 12)) - .05) for i in range(13)]
    link(mesh('umplere', *lathe(prof, 48), fm), root)
    for layer in range(4):
        for i in range(5200):
            r = R * math.sqrt(random.random()) * .985; a = random.random() * 6.283
            sc = .0285 * random.uniform(.85, 1.12)
            M = Matrix.Translation((r*math.cos(a), r*math.sin(a), top(r) - .035 + layer * .014 + random.uniform(-.008, .008)))
            M = M @ Euler((random.random()*6.28, random.gauss(0, .38), random.random()*6.28)).to_matrix().to_4x4() @ Matrix.Scale(sc, 4)
            link(me, root, M)
    def pose(t):
        e = ease(t); root.rotation_euler = (0, 0, mix(-.9, 1.3, t))
        ang = mix(1.12, .36, e); d = mix(4.3, 6.4, e)
        look((0, -d * math.cos(ang), H * .5 + d * math.sin(ang)), (0, 0, mix(rim, H * .5, e)), 58)

if kind == 'nutret':
    S.view_settings.exposure = .4
    area((3.5, -3, 4), 520, 2, (1, .87, .7)); area((-4, 2, 3), 340, 1.5, (1, .78, .5)); area((-1, -5, 0), 60, 4, (.85, .92, 1))
    R, L = 1.25, 2.1  # axa balotului pe X
    cm, _ = mat('miez', Base_Color=(.06, .035, .01, 1), Roughness=1)
    v, f = lathe([(1e-3, -L/2+.07), (R-.09, -L/2+.07), (R-.09, L/2-.07), (1e-3, L/2-.07)], 64)
    link(mesh('miez', [(z, x, y) for x, y, z in v], f, cm, False), root)
    hm, hb = mat('pai', Roughness=.48, Specular_IOR_Level=.4)
    t_ = hm.node_tree; gi = t_.nodes.new('ShaderNodeNewGeometry'); rp = t_.nodes.new('ShaderNodeValToRGB'); e_ = rp.color_ramp.elements
    cols = [(.12, .07, .02), (.34, .2, .058), (.5, .33, .11), (.27, .2, .06), (.62, .46, .2), (.4, .25, .075), (.2, .19, .055), (.72, .58, .32)]
    e_[0].color = (*cols[0], 1); e_[1].color = (*cols[-1], 1)
    for i, c_ in enumerate(cols[1:-1]): e_.new((i + 1) / 7).color = (*c_, 1)
    t_.links.new(gi.outputs['Random Per Island'], rp.inputs[0]); t_.links.new(rp.outputs[0], hb.inputs['Base Color'])
    detail(hm, hb, 40, .3, .01, (.15, 1, 1), .35, 5)
    import numpy as np
    g = np.random.default_rng(5)
    lump = lambda x, a: .022*np.sin(3*a + x*2) + .016*np.sin(7*a - 4*x) + .014*np.sin(x*11 + 2*a)
    def straws(N, where):  # fiecare pai urmează curbura balotului, ușor deviat, turtit și îndoit
        J = 9; u = np.linspace(-.5, .5, J)[None, :]
        if where == 'manta':
            ln = g.uniform(.25, .95, N)[:, None]; a0 = g.random(N)[:, None] * 6.28318; x0 = g.uniform(-L/2, L/2, N)[:, None]
            tilt = g.normal(0, .2, N)[:, None]; bow = g.normal(0, .035, N)[:, None]; lift = np.abs(g.normal(0, .035, N))[:, None] * (g.random(N) < .3)[:, None]
            x = x0 + u*ln*np.sin(tilt) + bow*(4*u*u - 1); a = a0 + u*ln*np.cos(tilt)/R
            r = R + lump(x, a) - np.maximum(0, np.abs(x)/(L/2) - .9)*.5 + g.normal(-.022, .02, N)[:, None] + lift*(u + .5)**2
            P = np.stack([x, r*np.cos(a), r*np.sin(a)], -1); nor = np.stack([0*a, np.cos(a), np.sin(a)], -1)
        else:
            sd = np.where(g.random(N) < .5, -1., 1.)[:, None]; r0 = R*.985*np.sqrt(g.random(N))[:, None]; a0 = g.random(N)[:, None]*6.28318
            ln = g.uniform(.12, .2 + .5*r0[:, 0])[:, None]; tilt = g.normal(0, .2, N)[:, None]; bow = g.normal(0, .02, N)[:, None]
            r = np.abs(r0 + u*ln*np.sin(tilt) + bow*(4*u*u - 1)) + .015; a = a0 + u*ln*np.cos(tilt)/np.maximum(r0, .14)
            h = .032*np.sin(r*30 + a) + .02*np.sin(5*a + r*4) - np.maximum(0, r/R - .9)*.5 + g.normal(-.02, .016, N)[:, None] + (np.abs(g.normal(0, .035, N))*(g.random(N) < .25))[:, None]*(u + .5)**2
            P = np.stack([sd*(L/2 + h), r*np.cos(a), r*np.sin(a)], -1); nor = np.stack([sd + 0*a, 0*a, 0*a], -1)
        T = np.gradient(P, axis=1); T /= np.linalg.norm(T, axis=-1, keepdims=True) + 1e-9
        B = np.cross(nor, T); B /= np.linalg.norm(B, axis=-1, keepdims=True) + 1e-9; nor = np.cross(T, B)
        w = g.choice([.0024, .0032, .004, .0056], N, p=[.3, .35, .25, .1])[:, None, None]; tw = (g.random(N)[:, None]*3.14 + u*2)[..., None]
        s1, s2 = np.cos(tw)*B + np.sin(tw)*nor, np.cos(tw)*nor - np.sin(tw)*B
        ring = np.stack([P + w*s1, P + w*.4*s2, P - w*s1, P - w*.4*s2], 2)  # N,J,4,3
        base = (np.arange(N)*J*4)[:, None, None]; j = np.arange(J-1)[None, :, None]*4; q = np.arange(4)[None, None, :]; q2 = (q + 1) % 4
        return ring.reshape(-1, 3), np.stack(np.broadcast_arrays(base+j+q, base+j+q2, base+j+4+q2, base+j+4+q), -1).reshape(-1, 4)
    for where, N in (('manta', 92000), ('capete', 78000)):
        v, f = straws(N, where); me = bpy.data.meshes.new(where)
        me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype('f4').ravel())
        me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.astype('i4').ravel())
        me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype='i4')); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
        me.materials.append(hm); me.update(calc_edges=True); link(me, root)
    def pose(t):
        root.rotation_euler = (mix(0, 1.1, t), 0, mix(-.95, .55, ease(t)))
        look((0, -7.6, mix(1.2, 2.3, t)), (0, 0, 0), 62)

if kind == 'lapte':
    # Sticla: fundal negru pentru camera si transmisie; alfa se extrage din luminozitate in cadre.py
    S.render.film_transparent = False; S.view_settings.exposure = .45
    lp = nt.nodes.new('ShaderNodeLightPath'); mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'
    ml = nt.nodes.new('ShaderNodeMath'); ml.operation = 'MULTIPLY_ADD'; ml.inputs[1].default_value = -.35; ml.inputs[2].default_value = .35
    nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); nt.links.new(lp.outputs['Is Transmission Ray'], mx.inputs[1])
    nt.links.new(mx.outputs[0], ml.inputs[0]); nt.links.new(ml.outputs[0], bg.inputs[1])
    area((3.2, -2, 3.5), 300, 1.6, (1, .95, .88)); area((-3.4, 1.8, 2.4), 420, 1.2, (1, .82, .6)); area((-1.5, -5, 1.2), 330, 3.2, (1, .95, .87)); area((0, 4, 1), 120, 3, (.9, 1, .92))
    outer = smoothp([(.02, 0), (.55, .0), (.64, .05), (.66, .16), (.66, 1.0), (.655, 1.55), (.6, 1.85), (.43, 2.2), (.315, 2.5), (.29, 2.75), (.3, 2.86), (.355, 2.9), (.365, 2.97), (.33, 3.02)])
    inner = smoothp([(.29, 3.02), (.262, 2.9), (.25, 2.75), (.272, 2.5), (.385, 2.2), (.555, 1.85), (.61, 1.55), (.615, 1.0), (.612, .2), (.56, .11), (.02, .09)])
    gm, _ = mat('sticla', Base_Color=(.975, 1, .985, 1), Roughness=.015, IOR=1.5, Transmission_Weight=1)
    link(mesh('sticla', *lathe([(1e-4, 0)] + outer + inner + [(1e-4, .09)]), gm), root)
    mm, mb = mat('lapte', Base_Color=(.97, .95, .9, 1), Roughness=.2, IOR=1.35, Subsurface_Weight=.6, Subsurface_Scale=.12)
    mb.inputs['Subsurface Radius'].default_value = (1, .75, .5)
    ins = sorted([(r, z) for r, z in inner if z >= .09], key=lambda p: p[1])
    def rad(z):
        for a, b in zip(ins, ins[1:]):
            if a[1] <= z <= b[1]: return mix(a[0], b[0], (z - a[1]) / max(1e-6, b[1] - a[1]))
        return ins[-1][0]
    milk = [None]
    def pose(t):
        lvl = mix(.2, 2.5, ease(min(1, t / .9))); tilt = mix(.13, -.09, ease(t)); k = math.tan(tilt)
        for o in milk:
            if o: bpy.data.objects.remove(o)
        n, seg = 60, 96; vs, fs = [(0, 0, .093)], []
        rings = [(i / n, 1.0) for i in range(n + 1)] + [(1.0, q) for q in (.985, .95, .6, .001)]
        for h, q in rings:  # suprafața laptelui rămâne orizontală când sticla se înclină
            for j in range(seg):
                c, d = math.cos(6.28318 * j / seg), math.sin(6.28318 * j / seg); r = .5
                for _ in range(12): z = mix(.093, lvl + r * c * k, h); r = rad(z) + .002
                dip = 0 if q == 1 else .012 if q > .98 else .02
                r *= q; vs.append((r * c, r * d, (z if q == 1 else lvl + r * c * k) - dip))
        fs += [(0, 1 + (j + 1) % seg, 1 + j) for j in range(seg)]
        for g in range(len(rings) - 1):
            for j in range(seg): e = (j + 1) % seg; fs.append((1+g*seg+j, 1+g*seg+e, 1+(g+1)*seg+e, 1+(g+1)*seg+j))
        milk[:] = [link(mesh('lapte', vs, fs, mm), root)]
        root.location = (0, 0, -1.5); root.rotation_euler = (0, tilt, 0)
        neck = Vector((math.sin(tilt) * 2.9, 0, math.cos(tilt) * 2.9 - 1.5))  # șuvoi vertical, prin gâtul sticlei
        low = -1.5 + (lvl + neck.x * k) * math.cos(tilt) - .06; high = 3.2 if t < .84 else mix(3.2, low, min(1, (t - .84) / .1))
        if high > low + .05:
            sv, sf, ns, ng = [], [], 150, 40  # șuvoiul se subțiază în cădere, ondulează și se lărgește la impact
            for i in range(ns + 1):
                h = mix(low, high, i / ns); fall = max(0, 3.2 - h); w = .078 / (1 + .42 * fall) ** .5
                w *= 1 + .1 * math.sin(h * 9 + t * 70) + .06 * math.sin(h * 21 + t * 130); w += .085 * math.exp(-(h - low) * 17)
                w *= min(1, (high - h) * 9 + .02) if high < 3.1 else 1
                fl = .28 * math.sin(h * 2.2 + 1); an = h * 1.7 + t * 5; cx = .012 * math.sin(h * 3 + t * 30) * min(1, fall)
                for g in range(ng):
                    a = 6.28318 * g / ng; x, y = w * (1 + fl) * math.cos(a), w * (1 - fl) * math.sin(a)
                    sv.append((cx + x * math.cos(an) - y * math.sin(an), x * math.sin(an) + y * math.cos(an), h))
            for i in range(ns):
                for g in range(ng): sf.append((i*ng+g, i*ng+(g+1)%ng, (i+1)*ng+(g+1)%ng, (i+1)*ng+g))
            milk.append(link(mesh('suvoi', sv, sf, mm), None)); milk[-1].location = (neck.x, 0, 0)
        look((0, -8.2, mix(2.0, .8, ease(t))), (0, 0, .12), 76)

for i in frames:
    pose(i / (total - 1)); S.render.filepath = f'{out}/{i:03d}.png'; bpy.ops.render.render(write_still=True)
    print('DONE', kind, i, flush=True)
