"""Studio product shots: python studio.py <cereale|nutret|lapte> <outdir> <size> <samples> <total> [frames]"""
import bpy, sys, math, random
import numpy as np
from mathutils import Vector, Matrix, Euler
kind, out, size, spp, total = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
frames = [int(x) for x in sys.argv[6].split(',')] if len(sys.argv) > 6 else range(total)
random.seed(4); g = np.random.default_rng(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; R_ = S.render; C = S.cycles; R_.engine = 'CYCLES'; C.device = 'CPU'; C.samples = spp; C.seed = 1
C.use_denoising = True; C.denoiser = 'OPENIMAGEDENOISE'; C.use_adaptive_sampling = True; C.adaptive_threshold = .03; C.adaptive_min_samples = 12
C.max_bounces = 12; C.diffuse_bounces = 3; C.glossy_bounces = 5; C.transmission_bounces = 12; C.sample_clamp_indirect = 4; C.caustics_reflective = False
R_.resolution_x = size; R_.resolution_y = size*9//16; PLATE = len(sys.argv) > 7
CX, Y0 = {'cereale': (.73, .1), 'nutret': (.27, .1), 'lapte': (.73, .2593)}[kind]; RW, RH = 800/1920, 800/1080
if not PLATE: R_.use_border = True; R_.use_crop_to_border = True; R_.border_min_x, R_.border_max_x, R_.border_min_y, R_.border_max_y = CX-RW/2, CX+RW/2, Y0, Y0+RH; R_.image_settings.file_format = 'PNG'; R_.image_settings.color_mode = 'RGB'; R_.use_persistent_data = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
bg.inputs[0].default_value = (.5, .7, .62, 1); bg.inputs[1].default_value = .04
def area(loc, energy, sx, sy, color, aim=(0, 0, .8)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.energy = energy; l.size = sx; l.size_y = sy; l.color = color
    o = bpy.data.objects.new('a', l); o.location = loc; o.visible_camera = False
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); return o
def mat(name, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m, b
def ramp(m, b, sock, cols):
    t = m.node_tree; r = t.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = (*cols[0], 1); e[1].color = (*cols[-1], 1)
    for i, c in enumerate(cols[1:-1]): e.new((i + 1) / (len(cols) - 1)).color = (*c, 1)
    t.links.new(sock, r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color']); return r
def relief(m, b, scale, strength, dist, stretch, vary=0, vscale=2):
    t = m.node_tree; tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; t.links.new(tc.outputs['Object'], mp.inputs[0])
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 5; t.links.new(mp.outputs[0], n.inputs['Vector'])
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = dist; t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    if vary:
        n2 = t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = vscale; t.links.new(tc.outputs['Object'], n2.inputs['Vector'])
        mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .35; mr.inputs['From Max'].default_value = .65; mr.inputs['To Min'].default_value = 1 - vary; t.links.new(n2.outputs[0], mr.inputs[0])
        old = b.inputs['Base Color'].links[0].from_socket; h = t.nodes.new('ShaderNodeHueSaturation'); t.links.new(old, h.inputs['Color']); t.links.new(mr.outputs[0], h.inputs['Value']); t.links.new(h.outputs[0], b.inputs['Base Color'])
def mesh(name, v, f, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], f); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.update(); return me
def link(me, parent=None, M=None):
    o = bpy.data.objects.new(me.name, me); S.collection.objects.link(o); o.parent = parent
    if M is not None: o.matrix_local = M
    return o
def grid(nu, nv, closed=True): return [(j*nv+i, j*nv+(i+1) % nv, (j+1)*nv+(i+1) % nv, (j+1)*nv+i) for j in range(nu-1) for i in range(nv if closed else nv-1)]
def lathe(p, n=128): return [(r*math.cos(6.283185*i/n), r*math.sin(6.283185*i/n), z) for r, z in p for i in range(n)], grid(len(p), n)
def spline(pts, n=10):
    P = [pts[0]] + pts + [pts[-1]]; o = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i-1:i+3]
        for s in range(n): t = s/n; o.append(tuple(.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t**3) for k in (0, 1)))
    return o + [pts[-1]]
def backdrop(col, rough):  # seamless paper sweep
    pr = [(-14, 0), (5, 0)] + [(5 + 5*math.sin(a), 5 - 5*math.cos(a)) for a in [i*math.pi/2/24 for i in range(1, 25)]] + [(10, 20)]
    m, b = mat('fond', Base_Color=(*col, 1), Roughness=.9, Specular_IOR_Level=0)
    if kind != 'nutret': b.inputs['Base Color'].default_value = (.0012, .026, .016, 1) if kind == 'cereale' else (.0004, .009, .0055, 1); b.inputs['Emission Color'].default_value = (.002, .042, .026, 1); b.inputs['Emission Strength'].default_value = 1
    link(mesh('fond', [(x, y, z) for y, z in pr for x in (-30, 30)], [(i*2, i*2+1, i*2+3, i*2+2) for i in range(len(pr)-1)], m))
root = bpy.data.objects.new('root', None); S.collection.objects.link(root)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
def look(az, el, d, aim, lens, f=None, focus=None):
    p = Vector(aim) + Vector((d*math.cos(el)*math.sin(az), -d*math.cos(el)*math.cos(az), d*math.sin(el)))
    cam.location = p; cam.rotation_euler = (Vector(aim) - p).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; cam.data.sensor_width = 64; cam.data.shift_x = SHIFT
    if f: cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = f; cam.data.dof.focus_distance = focus or d
ease = lambda t: t*t*(3-2*t); mix = lambda a, b, t: a+(b-a)*t
EMERALD = (.003, .075, .046); SHIFT = .5-CX

if kind == 'cereale':
    backdrop(EMERALD, .55)
    area((-3.5, 2.8, 3.6), 330, 2.4, 1.4, (1, .86, .66)); area((3.6, -1.5, 3.4), 190, 1.6, 2.4, (1, .95, .88)); area((-2, -4, 2), 40, 3, 3, (.9, 1, .96)); area((0, 4, 5), 160, 6, 2, (.75, 1, .9), (0, 3, 0))
    # boabe
    v, n, k = [], 20, 26
    for j in range(n+1):
        th = math.pi*j/n; c = -math.cos(th); r = math.sin(th)**.78*(1+.13*c)
        for i in range(k):
            a = 6.283185*i/k; y, z = r*math.cos(a)*.5, r*math.sin(a)*.47
            if z > 0: z -= .3*math.exp(-(y/.07)**2)*r
            else: z -= .05*math.exp(-((c+.72)/.2)**2)*r
            v.append((c, y, z))
    km, kb = mat('bob', Roughness=.38, Specular_IOR_Level=.45, Subsurface_Weight=.18, Subsurface_Scale=.05); kb.inputs['Subsurface Radius'].default_value = (1, .55, .25)
    oi = km.node_tree.nodes.new('ShaderNodeObjectInfo'); ramp(km, kb, oi.outputs['Random'], [(.27, .115, .024), (.46, .235, .056), (.58, .33, .095), (.37, .165, .036), (.52, .285, .075)]); relief(km, kb, 7, .16, .05, (.35, 3, 3), .3, 1.4)
    kme = mesh('bob', v, grid(n+1, k), km)
    A, H = 1.62, .62; hz = lambda r: H*(.5+.5*math.cos(math.pi*min(1, r/A)))**.9
    fm, _ = mat('miez', Base_Color=(.12, .055, .015, 1), Roughness=1)
    link(mesh('miez', *lathe([(1e-3 + A*.97*i/24, hz(A*i/24) - .07) for i in range(25)], 64), fm), root)
    for i in range(5200):
        q = random.random(); r = A*math.sqrt(q)*1.0 if i < 4700 else A*(.92 + abs(random.gauss(0, .3))); a = random.random()*6.283; sc = .078*random.uniform(.88, 1.1)
        dz = (hz(min(A, r+.02)) - hz(max(0, r-.02)))/.04 if r < A else 0; N = Vector((-dz*math.cos(a), -dz*math.sin(a), 1)).normalized()
        z = hz(r) + random.uniform(-.055, .03) if r < A*.93 else sc*.46
        Q = N.to_track_quat('Z', 'Y').to_matrix().to_4x4(); Q = Q @ Matrix.Rotation(random.random()*6.283, 4, 'Z') @ Euler((random.random()*6.283, random.gauss(0, .16 if r < A*.93 else .02), 0)).to_matrix().to_4x4()
        T = Matrix.Translation((r*math.cos(a), r*math.sin(a), z)); link(kme, root, T @ Q @ Matrix.Scale(sc, 4))
    # spice: teci cu nervuri, așezate pe două rânduri, plus mustăți
    hm, hb = mat('teaca', Roughness=.5, Specular_IOR_Level=.4, Subsurface_Weight=.25, Subsurface_Scale=.03); hb.inputs['Subsurface Radius'].default_value = (1, .7, .35)
    geo = hm.node_tree.nodes.new('ShaderNodeNewGeometry'); ramp(hm, hb, geo.outputs['Random Per Island'], [(.46, .27, .07), (.66, .44, .15), (.76, .56, .24), (.57, .36, .11)]); relief(hm, hb, 30, .35, .008, (1, 1, 1), .25, 6)
    def shell(o, d, up, L, w, acc):  # teacă ascuțită
        d = d.normalized(); up = (up - d*up.dot(d)).normalized(); s = d.cross(up); V, F = acc; b0 = len(V); nu, nv = 13, 14
        for j in range(nu):
            u = j/(nu-1); r = w*(math.sin(math.pi*min(1, u**.62*.98+.02))**.85)*(1-.25*u)+.0012
            for i in range(nv):
                a = 6.283185*i/nv; rr = r*(1+.07*math.cos(a*7)); keel = .22*r*max(0, math.cos(a))**6
                V.append(o + d*(L*u) + s*(rr*math.sin(a)) + up*(rr*.72*math.cos(a)+keel + L*.1*math.sin(u*3.1)))
        F += [tuple(b0+q for q in f) for f in grid(nu, nv)]
    def hair(o, d, bend, L, w, acc):
        V, F = acc; b0 = len(V); nu = 14; d = d.normalized(); s = d.orthogonal().normalized(); t2 = d.cross(s)
        for j in range(nu):
            u = j/(nu-1); p = o + d*(L*u) + bend*(L*u*u); r = w*(1-.85*u)
            for i in range(4): a = 1.5708*i; V.append(p + s*(r*math.cos(a)) + t2*(r*math.sin(a)))
        F += [tuple(b0+q for q in f) for f in grid(nu, 4)]
    def ear(origin, az, pitch, roll, length, seed):
        rr = random.Random(seed); acc = ([], []); ax = Vector((1, 0, 0)); n = 22
        curve = lambda s: Vector((s, .05*math.sin(s*1.3+seed), -.055*s*s))
        for i in range(n):
            s = length*(i/n); p = curve(s); d = (curve(s+.02)-p).normalized(); side = 1 if i % 2 else -1; Y = Vector((0, side, 0)); Z = Vector((0, 0, 1)); k = 1-.35*(i/n)**3 if i > 2 else .75
            for q, (fy, fz) in enumerate([(.5, 0), (.36, .55), (.36, -.55), (.62, .3), (.62, -.3)]):
                dd = d + Y*(fy*rr.uniform(.75, 1.05)) + Z*(fz*.62); o = p + Y*.035 + Z*(fz*.075)
                L = .29*k*rr.uniform(.93, 1.07); shell(o, dd, Y*.8+Z*fz, L, .056*k, acc)
                if q < 3 and i > 1: tip = o + dd.normalized()*L*.96; hair(tip, d*1.5 + Y*(fy*.75+rr.gauss(0, .07)) + Z*(fz*.6+rr.gauss(0, .07)), Vector((0, rr.gauss(0, .06), rr.gauss(-.03, .05))), rr.uniform(1.0, 1.55)*(1-.3*i/n), .0052, acc)
        V, F = acc  # tulpina
        b0 = len(V)
        for j in range(30):
            u = j/29; x = mix(-1.25-.12*seed, length, u); c = Vector((x, .05*math.sin(x*1.3+seed), -.055*x*x if x > 0 else -.02*x*x)); r = .028 if x < 0 else .018
            for i in range(10): a = .6283185*i; V.append(c + Vector((0, r*math.cos(a), r*math.sin(a))))
        F += [tuple(b0+q for q in f) for f in grid(30, 10)]
        o = link(mesh(f'spic{seed}', V, F, hm), root); o.matrix_local = Matrix.Translation(origin) @ Euler((roll, pitch, az), 'XYZ').to_matrix().to_4x4()
    ear((-.95, -.42, .66), .3, -.12, .3, 1.9, 1); ear((-.72, .1, .8), .62, -.16, 1.1, 1.95, 2); ear((-.9, -.75, .52), -.06, -.1, -.5, 1.8, 3)
    def pose(t):
        root.rotation_euler = (0, 0, mix(-.5, .75, t)); look(0, .4, 14.2, (0, 0, .45), 66, .5)

if kind == 'nutret':
    backdrop((.0045, .005, .005), .42)
    R, L = 1.25, 2.1
    area((-3.8, -2.6, 4.6), 520, 2, 2.4, (1, .88, .7), (0, 0, 1.2)); area((2.6, 4.6, 4.4), 230, 1.6, 2.6, (.3, 1, .72), (0, 0, 1.7)); area((-3, 3.6, 3.4), 260, 1, 3, (1, .8, .55), (0, 0, 1.3)); area((3, -4.6, 2.2), 150, 4, 3, (1, .95, .88), (0, 0, 1.2))
    cm, _ = mat('miez', Base_Color=(.05, .03, .009, 1), Roughness=1)
    vv, ff = lathe([(1e-3, -L/2+.07), (R-.09, -L/2+.07), (R-.09, L/2-.07), (1e-3, L/2-.07)], 64); link(mesh('miez', [(z, x, y) for x, y, z in vv], ff, cm, False), root)
    hm, hb = mat('pai', Roughness=.42, Specular_IOR_Level=.45, Subsurface_Weight=.1, Subsurface_Scale=.01)
    geo = hm.node_tree.nodes.new('ShaderNodeNewGeometry'); ramp(hm, hb, geo.outputs['Random Per Island'], [(.16, .1, .03), (.42, .27, .085), (.6, .42, .16), (.34, .26, .08), (.72, .55, .26), (.5, .33, .11), (.25, .24, .075), (.8, .66, .38)])
    lump = lambda x, a: .008*np.sin(3*a+x) + .007*np.sin(7*a-2*x) + .012*np.sin(x*13+a) - .03*(x/1.05)**4
    def straws(N, where):
        J = 9; u = np.linspace(-.5, .5, J)[None, :]
        if where == 'manta':
            ln = g.uniform(.25, .95, N)[:, None]; a0 = g.random(N)[:, None]*6.28318; x0 = g.uniform(-L/2, L/2, N)[:, None]; tilt = g.normal(0, .2, N)[:, None]; bow = g.normal(0, .035, N)[:, None]
            lift = np.abs(g.normal(0, .04, N))[:, None]*(g.random(N) < .3)[:, None]; x = x0+u*ln*np.sin(tilt)+bow*(4*u*u-1); a = a0+u*ln*np.cos(tilt)/R
            r = R+lump(x, a)-np.maximum(0, np.abs(x)/(L/2)-.9)*.5+g.normal(-.022, .02, N)[:, None]+lift*(u+.5)**2; P = np.stack([x, r*np.cos(a), r*np.sin(a)], -1); nor = np.stack([0*a, np.cos(a), np.sin(a)], -1)
        elif where == 'capete':
            sd = np.where(g.random(N) < .5, -1., 1.)[:, None]; r0 = R*.985*np.sqrt(g.random(N))[:, None]; a0 = g.random(N)[:, None]*6.28318; ln = g.uniform(.12, .2+.5*r0[:, 0])[:, None]; tilt = g.normal(0, .22, N)[:, None]; bow = g.normal(0, .02, N)[:, None]
            r = np.abs(r0+u*ln*np.sin(tilt)+bow*(4*u*u-1))+.015; a = a0+u*ln*np.cos(tilt)/np.maximum(r0, .14)
            h = .032*np.sin(r*30+a)+.02*np.sin(5*a+r*4)-np.maximum(0, r/R-.9)*.5+g.normal(-.02, .016, N)[:, None]+(np.abs(g.normal(0, .04, N))*(g.random(N) < .25))[:, None]*(u+.5)**2
            P = np.stack([sd*(L/2+h), r*np.cos(a), r*np.sin(a)], -1); nor = np.stack([sd+0*a, 0*a, 0*a], -1)
        else:  # paie căzute pe podea
            ln = g.uniform(.1, .6, N)[:, None]; b = g.random(N)[:, None]*6.28318; rad = np.abs(g.normal(0, .4, N))[:, None]; th = g.random(N)[:, None]*6.28318
            x = np.cos(th)*(rad+.2)*1.5+u*ln*np.cos(b); y = np.sin(th)*(rad+.5)+u*ln*np.sin(b)+g.normal(0, .05, N)[:, None]*(4*u*u-1); z = .006+np.abs(g.normal(0, .012, N))[:, None]+0*u; P = np.stack([x, y, z], -1); nor = np.stack([0*x, 0*x, 0*x+1], -1)
        T = np.gradient(P, axis=1); T /= np.linalg.norm(T, axis=-1, keepdims=True)+1e-9; B = np.cross(nor, T); B /= np.linalg.norm(B, axis=-1, keepdims=True)+1e-9; nor = np.cross(T, B)
        w = g.choice([.0024, .0032, .004, .0056], N, p=[.3, .35, .25, .1])[:, None, None]; tw = (g.random(N)[:, None]*3.14+u*2)[..., None]; s1, s2 = np.cos(tw)*B+np.sin(tw)*nor, np.cos(tw)*nor-np.sin(tw)*B
        ring = np.stack([P+w*s1, P+w*.4*s2, P-w*s1, P-w*.4*s2], 2); base = (np.arange(N)*J*4)[:, None, None]; j = np.arange(J-1)[None, :, None]*4; q = np.arange(4)[None, None, :]; q2 = (q+1) % 4
        return ring.reshape(-1, 3), np.stack(np.broadcast_arrays(base+j+q, base+j+q2, base+j+4+q2, base+j+4+q), -1).reshape(-1, 4)
    for where, N in (('manta', 92000), ('capete', 78000), ('podea', 420)):
        v, f = straws(N, where); me = bpy.data.meshes.new(where); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype('f4').ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.astype('i4').ravel())
        me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype='i4')); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.materials.append(hm); me.update(calc_edges=True); link(me, root, Matrix.Translation((0, 0, .03-R)) if where == 'podea' else None)
    root.location = (0, 0, R - .03)
    def pose(t): root.rotation_euler = (0, 0, mix(-.85, .7, t)); look(0, .2, 13, (0, 0, 1.1), 66, .9)

if kind == 'lapte':
    backdrop(EMERALD, .3)
    area((-3.1, -.6, 2.6), 210, .55, 4.4, (1, .98, .95), (0, 0, 1.5)); area((3.2, .9, 2.6), 250, .9, 4.4, (.92, 1, .97), (0, 0, 1.5)); area((-1.4, -5.2, 3.2), 1050, 5, 4.2, (1, .965, .91), (0, 0, 1.3)); area((0, 4, 5.5), 260, 6, 2.4, (.8, 1, .92), (0, 4.5, 1))
    outer = spline([(.02, .035), (.42, .03), (.52, 0), (.6, .012), (.655, .09), (.665, .24), (.665, 1.0), (.66, 1.5), (.615, 1.82), (.45, 2.18), (.33, 2.46), (.298, 2.7), (.3, 2.8), (.345, 2.83), (.37, 2.89), (.362, 2.96), (.33, 2.985)])
    inner = spline([(.3, 2.975), (.272, 2.9), (.262, 2.75), (.292, 2.46), (.408, 2.18), (.572, 1.82), (.617, 1.5), (.622, 1.0), (.62, .28), (.57, .16), (.02, .13)])
    gm, _ = mat('sticla', Base_Color=(.985, 1, .992, 1), Roughness=.0, IOR=1.5, Transmission_Weight=1); link(mesh('sticla', *lathe([(1e-4, .035)]+outer+inner+[(1e-4, .13)], 192), gm), root)
    mm, mb = mat('lapte', Base_Color=(.985, .965, .92, 1), Roughness=.22, IOR=1.35, Subsurface_Weight=.7, Subsurface_Scale=.06); mb.inputs['Subsurface Radius'].default_value = (1, .8, .55)
    ins = sorted([p for p in inner if p[1] >= .13], key=lambda p: p[1])
    def rad(z):
        for a, b in zip(ins, ins[1:]):
            if a[1] <= z <= b[1]: return mix(a[0], b[0], (z-a[1])/max(1e-6, b[1]-a[1]))
        return ins[-1][0]
    old = []
    def pose(t):
        for o in old: bpy.data.objects.remove(o)
        old.clear(); lvl = mix(.24, 2.42, ease(min(1, t/.9))); Rl = rad(lvl)+.002; n = 70
        pr = [(1e-4, .132)] + [(rad(mix(.132, lvl, i/n))+.002, mix(.132, lvl, i/n)) for i in range(n+1)]; run = t < .93
        for q in np.linspace(.985, 0, 60):  # unde circulare acolo unde cade șuvoiul
            r = Rl*q; pr.append((r+1e-4, lvl-.016+.012*max(0, (q-.93)/.055)+(.010*math.cos(r*34-t*160)*math.exp(-r*4.2) if run else 0)))
        old.append(link(mesh('lapte', *lathe(pr, 128), mm), root))
        low = lvl-.03; high = 5.2 if t < .84 else mix(5.2, low, min(1, (t-.84)/.09))
        if high > low+.05:
            V, ns, ng = [], 220, 40
            for i in range(ns+1):
                h = mix(low, high, i/ns); fall = max(0, 4.6-h); w = .088/(1+.3*fall)**.5; w *= 1+.05*math.sin(h*8+t*70)+.035*math.sin(h*19+t*130); w += .11*math.exp(-(h-low)*15)
                if high < 5.1: w *= min(1, (high-h)*7+.02)
                fl = .24*math.sin(h*2.2+1); an = h*1.7+t*5; cx = .012*math.sin(h*3+t*30)*min(1, fall)
                for q in range(ng): a = 6.283185*q/ng; x, y = w*(1+fl)*math.cos(a), w*(1-fl)*math.sin(a); V.append((cx+x*math.cos(an)-y*math.sin(an), x*math.sin(an)+y*math.cos(an), h))
            old.append(link(mesh('suvoi', V, grid(ns+1, ng), mm), root))
        look(0, .16, 14.6, (0, 0, 1.28), 84)

for i in frames:
    pose(i/(total-1)); bpy.context.view_layer.update(); R_.filepath = f'{out}/{"plan" if PLATE else format(i, "03d")}.png'; bpy.ops.render.render(write_still=True); print('DONE', kind, i, flush=True)
