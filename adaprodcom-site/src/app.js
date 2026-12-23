import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = (window.__ada = { frames: {}, loaded: {} });
const asset = (path) => window.__asset?.(path) ?? path; // variantele împachetate își livrează singure cadrele

if (!still) {
  // Derulare netedă la rotița mouse-ului; pe ecran tactil rămâne cea nativă.
  const lenis = new Lenis({ lerp: 0.11, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// Secvențele 3D: cadre randate dinainte, derulate după poziția paginii.
for (const canvas of document.querySelectorAll('canvas[data-seq]')) {
  const name = canvas.dataset.seq;
  const size = canvas.clientWidth * Math.min(devicePixelRatio, 2) <= 520 ? 480 : 840;
  canvas.width = canvas.height = size;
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
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(best, 0, 0, size, size);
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
  const section = canvas.closest('.chapter');
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); loadAll(); } }, { rootMargin: '150% 0px' }).observe(section);
  if (still) continue;
  gsap.to(play, { frame: CADRE - 1, ease: 'none', onUpdate: draw,
    scrollTrigger: { trigger: section, start: 'top 70%', end: 'bottom 112%', scrub: 0.35 } });
  gsap.fromTo(section.querySelector('.slab'), { yPercent: 14 }, { yPercent: -14, ease: 'none',
    scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true } });
}

if (!still) {
  gsap.fromTo('.film', { scale: 1 }, { scale: 1.12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.fromTo('.full-img img', { yPercent: -7, scale: 1.16 }, { yPercent: 7, scale: 1.16, ease: 'none', scrollTrigger: { trigger: '.full', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.culturi li', { clipPath: 'inset(100% 0% 0% 0%)', stagger: 0.08, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.culturi ul', start: 'top 75%' } });
}

const pause = document.querySelector('.pauza');
pause.addEventListener('click', () => {
  const off = document.querySelector('.film').classList.toggle('oprit');
  pause.setAttribute('aria-pressed', off);
  pause.textContent = off ? 'Pornește filmul' : 'Oprește filmul';
});

const menu = document.querySelector('.menu');
const setMenu = (open) => { menu.setAttribute('aria-expanded', open); document.body.classList.toggle('meniu-deschis', open); };
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.getElementById('nav').addEventListener('click', (e) => e.target.closest('a') && setMenu(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('meniu-deschis')) { setMenu(false); menu.focus(); } });

const form = document.querySelector('form');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(form);
  const body = `Nume: ${d.get('nume')}\nTelefon: ${d.get('telefon')}\nTip vizită: ${d.get('tip')}\n\n${d.get('mesaj')}`;
  location.href = state.mailto = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Programare vizită la fermă')}&body=${encodeURIComponent(body)}`;
  form.querySelector('.nota').textContent = `Dacă aplicația de e-mail nu s-a deschis, scrie-ne la ${form.dataset.email}. Mesajul nu a fost trimis încă.`;
});
