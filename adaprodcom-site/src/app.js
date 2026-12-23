import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = (window.__ada = { webgl: false, progress: 0, fill: 0 });

// Card tilt follows a real pointer only.
if (!still && matchMedia('(hover: hover)').matches) {
  for (const card of document.querySelectorAll('.tilt')) {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 14}deg`);
      card.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 14}deg`);
    });
    card.addEventListener('pointerleave', () => card.removeAttribute('style'));
  }
}

if (!still) {
  for (const el of document.querySelectorAll('[data-count]')) {
    const value = { n: 0 };
    const show = () => (el.textContent = (el.dataset.prefix ?? '') + Math.round(value.n).toLocaleString('ro-RO', { useGrouping: 'always' }));
    gsap.to(value, { n: Number(el.dataset.count), duration: 1.6, ease: 'power2.out', onUpdate: show,
      scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  }
  for (const step of document.querySelectorAll('.step')) {
    gsap.fromTo(step.children, { opacity: 0, y: 60 }, { opacity: 1, y: 0, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: step, start: 'top 75%', end: 'top 25%', scrub: true } });
  }
}

function start3d() {
  const canvas = document.getElementById('scena');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const small = innerWidth < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const horizon = new THREE.Color('#d98a55');
  scene.fog = new THREE.Fog(horizon, 14, 62);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);

  // Dawn sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { low: { value: horizon }, high: { value: new THREE.Color('#14233f') } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 low,high;varying vec3 p;void main(){
      vec3 c=mix(low,high,smoothstep(0.,.45,p.y));
      float sun=max(dot(p,normalize(vec3(.35,.09,-1.))),0.);
      c+=vec3(1.,.72,.35)*(pow(sun,900.)*1.4+pow(sun,18.)*.35);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  }));
  scene.add(sky);

  scene.add(new THREE.HemisphereLight('#ffd9b0', '#1d2f17', 1.6));
  const sunLight = new THREE.DirectionalLight('#ffc37a', 2.6);
  sunLight.position.set(6, 5, -4);
  scene.add(sunLight);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#4a3a18', roughness: 1 }));
  scene.add(ground);

  // Wheat: one stalk (stem + ear) instanced thousands of times, bent by wind in the shader.
  const time = { value: 0 };
  const sway = (material) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.time = time;
      shader.vertexShader = 'uniform float time;\n' + shader.vertexShader.replace('#include <project_vertex>', `
        vec4 w = instanceMatrix * vec4(transformed, 1.0);
        float bend = w.y * w.y * 0.09;
        w.x += sin(time * 1.4 + w.x * 0.35 + w.z * 0.25) * bend;
        w.z += cos(time * 1.1 + w.x * 0.2) * bend * 0.5;
        vec4 mvPosition = modelViewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;`);
    };
    return material;
  };
  const count = small ? 5000 : 14000;
  const stem = new THREE.CylinderGeometry(0.008, 0.014, 1, 3).translate(0, 0.5, 0);
  const ear = new THREE.SphereGeometry(0.045, 5, 6).scale(1, 3.2, 1).translate(0, 1.1, 0);
  const stems = new THREE.InstancedMesh(stem, sway(new THREE.MeshLambertMaterial({ color: '#a8862f' })), count);
  const ears = new THREE.InstancedMesh(ear, sway(new THREE.MeshLambertMaterial({ color: '#e8b94f' })), count);
  const dummy = new THREE.Object3D();
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    let x = (random() - 0.5) * 44;
    const z = 6 - random() * 46;
    if (Math.abs(x) < 1.1) x += x < 0 ? -1.1 : 1.1; // path for the camera
    dummy.position.set(x, 0, z);
    dummy.scale.setScalar(0.65 + random() * 0.55);
    dummy.rotation.set((random() - 0.5) * 0.25, random() * 6.28, (random() - 0.5) * 0.25);
    dummy.updateMatrix();
    stems.setMatrixAt(i, dummy.matrix);
    ears.setMatrixAt(i, dummy.matrix);
  }
  scene.add(stems, ears);

  // Milk bottle: glass lathe with a milk body that rises with scroll.
  const profile = [[0, 0], [0.62, 0], [0.68, 0.12], [0.68, 1.65], [0.6, 1.95], [0.34, 2.3], [0.3, 2.75], [0.36, 2.82], [0.36, 2.9]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const bottle = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), new THREE.MeshPhysicalMaterial({
    color: '#dff1ff', transparent: true, opacity: 0.26, roughness: 0.04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  glass.renderOrder = 2;
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  renderer.localClippingEnabled = true;
  const milkMaterial = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.35, emissive: '#7a7260', clippingPlanes: [clip] });
  const milk = new THREE.Mesh(new THREE.LatheGeometry(profile.slice(0, -2), 64), milkMaterial);
  milk.scale.set(0.95, 0.99, 0.95);
  const surface = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#fffdf6', roughness: 0.2, emissive: '#7a7260' }));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.16, 48),
    new THREE.MeshStandardMaterial({ color: '#2f5a34', roughness: 0.4, metalness: 0.3 }));
  cap.position.y = 2.96;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.2, emissive: '#7a7260' }), 28);
  bottle.add(milk, surface, cap, glass, drops);
  scene.add(bottle);

  const radiusAt = (y) => {
    for (let i = 2; i < profile.length; i++) {
      const a = profile[i - 1], b = profile[i];
      if (y <= b.y) return b.y === a.y ? b.x : a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y));
    }
    return 0.3;
  };

  let journey = 0, visible = 0;
  ScrollTrigger.create({ trigger: '#drum', start: 'top bottom', end: 'bottom bottom',
    onUpdate: (self) => (journey = state.progress = self.progress), onRefresh: (self) => (journey = state.progress = self.progress) });

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', () => { resize(); if (still) draw(0); });
  resize();

  const smooth = THREE.MathUtils.smoothstep;
  function draw(ms) {
    const t = still ? 0 : ms / 1000;
    time.value = t;
    const p = journey;
    visible = smooth(p, 0.08, 0.28);
    const narrow = camera.aspect < 0.85;
    camera.position.set(0, 1.75 + smooth(p, 0.05, 0.4) * 0.9, 6 - p * 5);
    camera.lookAt(0, 1.55, camera.position.z - 6);
    bottle.visible = visible > 0.001;
    bottle.position.set(narrow ? 0 : 1.35, (narrow ? 0.6 : 0.3) - (1 - visible) * 4, camera.position.z - (narrow ? 8 : 5.6));
    bottle.rotation.y = t * 0.3 + p * 5;
    const fill = (state.fill = smooth(p, 0.2, 0.88));
    const level = 0.04 + fill * 2.4;
    clip.constant = bottle.position.y + level;
    surface.position.y = level;
    surface.scale.setScalar(radiusAt(level) * 0.94);
    for (let i = 0; i < drops.count; i++) {
      const a = i * 2.4 + t * 0.35, r = 1.05 + (i % 5) * 0.16;
      dummy.position.set(Math.cos(a) * r, ((i * 0.37 + t * 0.12) % 1) * 3.4 - 0.2, Math.sin(a) * r);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1.4, 1).multiplyScalar(0.4 + (i % 4) * 0.25);
      dummy.updateMatrix();
      drops.setMatrixAt(i, dummy.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }

  state.webgl = true;
  if (still) { draw(0); addEventListener('scroll', () => requestAnimationFrame(() => draw(0)), { passive: true }); }
  else renderer.setAnimationLoop(draw);

  // Opaque sections cover the canvas; stop drawing there to save battery.
  if (!still) new IntersectionObserver(([entry]) => {
    renderer.setAnimationLoop(entry.boundingClientRect.top > 0 ? draw : null);
  }, { rootMargin: '0px 0px -100% 0px', threshold: [0, 1] }).observe(document.getElementById('ferma'));
}

try { start3d(); } catch (error) { console.warn('3D indisponibil:', error); }
