import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = (window.__ada = { frames: {}, loaded: {} });
const asset = (path) => window.__asset?.(path) ?? path; // variantele împachetate își livrează singure cadrele

const pagini = document.body.classList.contains('pagini');
let lenis = null;
if (!still) {
  // Derulare netedă la rotița mouse-ului; pe ecran tactil rămâne cea nativă.
  lenis = new Lenis({ lerp: 0.11, anchors: !pagini });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// Versiunea cu pagini: adresa (#cereale, #lapte...) alege ce secțiuni se văd.
if (pagini) {
  const sectiuni = [...document.querySelectorAll('[data-pag]')], next = document.querySelector('.urmeaza'), cortina = document.querySelector('.cortina');
  const ids = [...new Set(sectiuni.map((s) => s.dataset.pag))], titlu = document.title;
  const nume = Object.fromEntries([...document.querySelectorAll('.bar nav a')].map((a) => [a.hash.slice(1), a.textContent]));
  const h1 = Object.assign(document.createElement('h1'), { className: 'ascuns', tabIndex: -1 });
  document.querySelector('main').prepend(h1);
  let current = null, busy = null;
  const show = (pag, target) => {
    if (pag !== current) {
      current = state.pagina = pag;
      for (const s of sectiuni) s.hidden = s.dataset.pag !== pag;
      for (const a of document.querySelectorAll('nav a')) a.hash === `#${pag}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
      const dupa = ids[ids.indexOf(pag) + 1];
      next.hidden = !dupa || pag === ids[0];
      if (dupa) { next.hash = dupa; next.lastElementChild.textContent = nume[dupa]; }
      h1.hidden = pag === ids[0];
      h1.textContent = nume[pag];
      document.title = pag === ids[0] ? titlu : `${nume[pag]} | Ada Prod Com`;
      dispatchEvent(new Event('resize')); // pânzele ascunse își recalculează mărimea
      lenis?.resize();
    }
    const top = target ? target.getBoundingClientRect().top + scrollY - 64 : 0;
    lenis ? lenis.scrollTo(top, { immediate: true, force: true }) : scrollTo({ top, behavior: 'instant' });
    ScrollTrigger.refresh();
  };
  const go = (first) => {
    const el = document.getElementById(location.hash.slice(1)), sec = el?.closest('[data-pag]');
    if (!sec && !first) return; // de exemplu „Sari la conținut”
    const pag = sec?.dataset.pag ?? ids[0], target = sec && sec.id !== pag && el.id !== pag ? el : null;
    if (first || still || pag === current) { show(pag, target); return; }
    busy?.kill();
    busy = gsap.timeline()
      .set(cortina, { visibility: 'visible' })
      .fromTo(cortina, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.42, ease: 'power3.inOut' })
      .add(() => { show(pag, target); h1.focus({ preventScroll: true }); })
      .to(cortina, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.5, ease: 'power3.inOut' }, '+=0.12')
      .set(cortina, { visibility: 'hidden' });
  };
  history.scrollRestoration = 'manual';
  addEventListener('hashchange', () => go(false));
  // Un click pe pagina deja deschisă duce înapoi sus.
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) go(false); });
  go(true);
}

// Secvențele 3D: cadre randate dinainte, derulate după poziția paginii.
for (const canvas of document.querySelectorAll('canvas[data-seq]')) {
  const name = canvas.dataset.seq;
  // Pe telefon se folosesc cadre pătrate, mai mici.
  const size = matchMedia('(max-width: 860px)').matches ? 'mobil' : 'lat';
  [canvas.width, canvas.height] = size === 'lat' ? [800, 800] : [560, 560];
  const ctx = canvas.getContext('2d');
  const images = [];
  const play = { frame: still ? CADRE - 1 : 0 };
  let shown = null;
  const draw = () => {
    const want = Math.round(play.frame);
    state.frames[name] = want;
    let best = null; // cel mai apropiat cadru deja încărcat
    for (let d = 0; d < CADRE && !best; d++) best = images[want - d] ?? images[want + d] ?? null;
    if (!best || best === shown) return;
    shown = best;
    ctx.drawImage(best, 0, 0, canvas.width, canvas.height);
  };
  const load = async (i) => {
    const image = new Image();
    try {
      image.src = await asset(`public/seq/${name}/${size}/${String(i).padStart(2, '0')}.webp`);
      await image.decode();
    } catch { return; }
    // ImageBitmap ține cadrul decodat, deci desenarea nu mai blochează derularea.
    images[i] = await createImageBitmap(image).catch(() => image);
    state.loaded[name] = (state.loaded[name] ?? 0) + 1;
    draw();
  };
  const loadAll = async () => {
    if (still) return load(CADRE - 1);
    const order = [];
    for (const step of [8, 4, 2, 1]) for (let i = 0; i < CADRE; i += step) if (!order.includes(i)) order.push(i);
    const worker = async () => { while (order.length) await load(order.shift()); };
    await Promise.all(Array.from({ length: 6 }, worker));
  };
  const section = canvas.closest('.capitol');
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); loadAll(); } }, { rootMargin: '150% 0px' }).observe(section);
  if (still) continue;
  gsap.to(play, { frame: CADRE - 1, ease: 'none', onUpdate: draw,
    scrollTrigger: { trigger: section, start: 'top 70%', end: 'bottom 112%', scrub: 0.35 } });
}

if (!still) {
  // Titlurile secțiunilor urcă ușor la prima apariție; textul rămâne mereu lizibil fără JavaScript.
  for (const el of document.querySelectorAll('.cap')) gsap.from(el.children, { y: 34, autoAlpha: 0, stagger: 0.09, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 86%' } });
}

// Deschiderea: literele sunt decupate dintr-un strat negru; derularea trece prin litera din mijloc.
{
  const canvas = document.querySelector('.decupaj'), ctx = canvas.getContext('2d'), word = canvas.dataset.litere;
  const hero = { p: 0 };
  const draw = () => {
    const dpr = Math.min(devicePixelRatio, 1.5), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (hero.p >= 1) return;
    ctx.font = '800 100px Geist, sans-serif';
    const wide = ctx.measureText(word).width / 100;
    const pad = Math.max(20, (w - 1200) / 2), em = Math.min((w - pad * 2) / wide, (h * 0.5) / 0.71);
    const target = ctx.measureText(word[0]).width / 100 + 0.145; // mijlocul piciorului literei D
    const grow = Math.pow((Math.max(w, h) * 11) / em, Math.pow(hero.p, 1.25));
    const size = em * grow, x0 = pad, base = 64 + (w < 860 ? h * 0.13 : h * 0.045) + em * 0.71;
    const fx = x0 + target * em, fy = base - em * 0.355, q = 1 - Math.pow(1 - hero.p, 2);
    const cx = fx + (w / 2 - fx) * q, cy = fy + (h / 2 - fy) * q;
    ctx.globalAlpha = Math.min(1, (1 - hero.p) / 0.12);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.font = `800 ${size}px Geist, sans-serif`;
    ctx.fillText(word, cx - target * size, cy + 0.355 * size);
    ctx.globalCompositeOperation = 'source-over';
  };
  document.fonts.load('800 100px Geist', word).then(draw, draw);
  addEventListener('resize', draw);
  draw();
  if (!still) {
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: 0.4 } });
    tl.to(hero, { p: 1, duration: 0.72, onUpdate: draw }, 0)
      .fromTo('.cadru img', { scale: 1.18 }, { scale: 1, duration: 1 }, 0)
      .to('.hero-text', { autoAlpha: 0, y: -40, duration: 0.14 }, 0.02)
      .to('.hero-cifre', { autoAlpha: 1, duration: 0.14 }, 0.72);
    state.hero = hero;
  } else gsap.set('.hero-cifre', { position: 'relative', autoAlpha: 1, paddingTop: '6rem' });
}

// Un punct = un hectar: semințele împrăștiate se așază pe rânduri, grupate pe culturi.
{
  const canvas = document.querySelector('.puncte-ha'), ctx = canvas.getContext('2d');
  const ha = JSON.parse(canvas.dataset.culturi), total = ha.reduce((a, b) => a + b, 0);
  const tone = ['#5fd6a6', '#0b8a5f', '#d9f3e7', '#2fb585', '#075c40', '#93e6c3'];
  const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const crop = ha.flatMap((n, c) => Array(n).fill(c));
  const field = { p: still ? 1 : 0, glow: ha.map(() => 1) };
  let picked = -1;
  const draw = () => {
    const dpr = Math.min(devicePixelRatio, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    const gap = Math.sqrt((w * h) / total) * 0.985, rows = Math.floor(h / gap), cols = Math.ceil(total / rows), step = w / cols;
    for (let c = 0, i = 0; c < ha.length; c++) {
      ctx.fillStyle = tone[c]; ctx.globalAlpha = field.glow[c];
      ctx.beginPath();
      for (let n = 0; n < ha[c]; n++, i++) {
        const col = Math.floor(i / rows), row = i % rows;
        const t = Math.min(1, Math.max(0, field.p * 1.7 - (col / cols) * 0.5 - rnd(i, 3) * 0.2)), e = 1 - Math.pow(1 - t, 3);
        const x = (col + 0.5) * step, y = (row + 0.5) * (h / rows);
        const sx = rnd(i, 1) * w, sy = rnd(i, 2) * h * 0.5 - h * 0.1;
        const px = sx + (x - sx) * e, py = sy + (y - sy) * e, r = Math.min(step, h / rows) * (0.16 + 0.2 * e);
        ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, 6.2832);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  draw();
  addEventListener('resize', draw);
  if (!still) gsap.to(field, { p: 1, ease: 'none', onUpdate: draw, scrollTrigger: { trigger: canvas, start: 'top 92%', end: 'center 52%', scrub: 0.4 } });
  const buttons = [...document.querySelectorAll('.alege button')];
  const show = (i) => gsap.to(field.glow, { endArray: ha.map((_, c) => (i < 0 || c === i ? 1 : 0.13)), duration: still ? 0 : 0.45, onUpdate: draw, onComplete: draw, overwrite: true });
  for (const b of buttons) {
    const i = Number(b.dataset.i);
    b.addEventListener('click', () => { picked = picked === i ? -1 : i; buttons.forEach((x, j) => x.setAttribute('aria-pressed', j === picked)); show(picked); });
    b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(i));
    b.addEventListener('pointerleave', () => show(picked));
  }
}

// O zi la fermă: ceasul merge odată cu derularea.
if (!still) {
  const items = [...document.querySelectorAll('.zi li')], ceas = document.querySelector('.ceas');
  const min = items.map((li) => { const [h, m] = li.dataset.ora.split(':').map(Number); return h * 60 + m; });
  const time = { m: min[0] };
  const tick = () => { const m = Math.round(time.m); ceas.textContent = state.ora = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.zi', start: 'top top', end: 'bottom bottom', scrub: 0.4 } });
  tl.to({}, { duration: 0.35 });
  items.forEach((li, i) => {
    if (!i) return;
    const at = `m${i}`;
    tl.addLabel(at)
      .to(time, { m: min[i], duration: 1, ease: 'power1.inOut', onUpdate: tick }, at)
      .fromTo(li.querySelector('.zi-foto'), { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8 }, `${at}+=0.15`)
      .fromTo(li.querySelector('img'), { scale: 1.25 }, { scale: 1, duration: 1 }, `${at}+=0.1`)
      .to(items[i - 1].querySelector('.zi-text'), { autoAlpha: 0, duration: 0.2 }, `${at}+=0.1`)
      .fromTo(li.querySelector('.zi-text'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.3 }, `${at}+=0.75`)
      .to({}, { duration: 0.45 });
  });

  gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.ciclu', start: 'top 75%', end: 'bottom 25%', scrub: 0.4 } })
    .fromTo('.drum', { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: 1 }, 0)
    .fromTo('.cap-inel', { rotation: 0, svgOrigin: '0 0' }, { rotation: 360, svgOrigin: '0 0', duration: 1 }, 0);
  gsap.fromTo('.rabdare p span', { opacity: 0.16 }, { opacity: 1, stagger: 0.2, ease: 'none', scrollTrigger: { trigger: '.rabdare', start: 'top 45%', end: 'bottom 98%', scrub: 0.4 } });
  gsap.fromTo('.rabdare-foto img', { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.rabdare', start: 'top bottom', end: 'bottom top', scrub: true } });
}

for (const g of document.querySelectorAll('.galerie')) {
  const banda = g.querySelector('.banda');
  g.querySelector('.sageti').addEventListener('click', (e) => {
    const pas = Number(e.target.closest('button')?.dataset.pas ?? 0);
    banda.scrollBy({ left: pas * (banda.firstElementChild.offsetWidth + 20), behavior: still ? 'auto' : 'smooth' });
  });
}

const menu = document.querySelector('.menu');
const setMenu = (open) => { menu.setAttribute('aria-expanded', open); document.body.classList.toggle('meniu-deschis', open); };
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.getElementById('nav').addEventListener('click', (e) => e.target.closest('a') && setMenu(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('meniu-deschis')) { setMenu(false); menu.focus(); } });

const form = document.querySelector('form');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(form);
  const body = `Nume: ${d.get('nume')}\nEmail: ${d.get('email')}\nTelefon: ${d.get('telefon')}\nTip vizită: ${d.get('tip')}\n\n${d.get('mesaj')}`;
  location.href = state.mailto = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Programare vizită la fermă')}&body=${encodeURIComponent(body)}`;
  form.querySelector('.nota').textContent = `Dacă aplicația de e-mail nu s-a deschis, scrie-ne la ${form.dataset.email}. Mesajul nu a fost trimis încă.`;
});
