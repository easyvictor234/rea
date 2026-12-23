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
  // Pe telefon se folosesc cadre pătrate, decupate în jurul obiectului.
  const size = matchMedia('(max-width: 860px)').matches ? 'mobil' : 'lat';
  [canvas.width, canvas.height] = size === 'lat' ? [1280, 720] : [640, 640];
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
  gsap.to('.cadru', { clipPath: 'inset(0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: '.cadru', start: 'top 80%', end: 'top 12%', scrub: true } });
  gsap.fromTo('.cadru img', { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.cadru', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.bare i', { scaleX: 0, stagger: 0.07, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.bare', start: 'top 78%' } });
  // Titlurile secțiunilor urcă ușor la prima apariție; textul rămâne mereu lizibil fără JavaScript.
  for (const el of document.querySelectorAll('.cap')) gsap.from(el.children, { y: 34, autoAlpha: 0, stagger: 0.09, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 86%' } });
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
