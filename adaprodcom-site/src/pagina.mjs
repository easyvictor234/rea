const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const img = (name, alt, { lazy = true, sizes = '100vw' } = {}) =>
  `<img src="public/img/${name}-1600.webp" srcset="public/img/${name}-800.webp 800w, public/img/${name}-1600.webp 1600w" sizes="${sizes}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async">`;
const cap = (titlu, text = '') => `<div class="cap"><h2>${esc(titlu)}</h2>${[].concat(text).filter(Boolean).map((t) => `<p>${esc(t)}</p>`).join('')}</div>`;
const cifre = (l) => `<dl class="cifre">${l.map(([n, t]) => `<div><dt>${esc(t)}</dt><dd>${esc(n)}</dd></div>`).join('')}</dl>`;
const lista = (l, h = 'h4') => `<ul class="lista">${l.map(([t, d]) => `<li><${h} class="mic">${esc(t)}</${h}><p>${esc(d)}</p></li>`).join('')}</ul>`;
const galerie = (titlu, l) => `<div class="galerie" role="group" aria-label="${esc(titlu)}">
    <div class="galerie-cap"><h3>${esc(titlu)}</h3><div class="sageti"><button type="button" data-pas="-1" aria-label="Fotografia anterioară">&#8592;</button><button type="button" data-pas="1" aria-label="Fotografia următoare">&#8594;</button></div></div>
    <ul class="banda" tabindex="0" aria-label="${esc(titlu)}, fotografii">${l.map(([f, t, d]) => `<li><figure>${img(f, `${t}: ${d}`, { sizes: '(max-width:860px) 82vw, 46vw' })}<figcaption><strong>${esc(t)}</strong> ${esc(d)}</figcaption></figure></li>`).join('')}</ul>
  </div>`;

// Versiunea cu pagini: fiecare secțiune primește pagina ei, iar src/app.js arată câte una.
export const cuPagini = (c) => {
  const [acasa, ...restul] = c.pagini;
  const usi = `<section class="bloc usi" data-pag="top"><h2>Intră în fermă</h2><ul>${restul.map((p) => `<li><a href="#${p.id}"><strong>${esc(p.nume)}</strong><span>${esc(p.text)}</span><i>${img(p.foto, '', { sizes: '30vw' })}</i></a></li>`).join('')}</ul></section>`;
  const ordine = c.pagini.flatMap((p) => Array(p.sectiuni).fill(p.id));
  let i = 0;
  const html = pagina({ ...c, meniu: c.pagini.slice(0, -1).map((p) => [`#${p.id}`, p.nume]) })
    .replace(/<section class="/g, () => { const pag = ordine[i++]; return `<section data-pag="${pag}" class="`; });
  if (i !== ordine.length) throw new Error(`continut.json împarte ${ordine.length} secțiuni, dar pagina are ${i}`);
  return html.replace(`<section data-pag="${restul[0].id}"`, `${usi}\n  $&`)
    .replace('<body>', '<body class="pagini">')
    .replace('</main>', `  <a class="urmeaza" href="#${restul[0].id}"><span>Urmează</span><strong>${esc(restul[0].nume)}</strong></a>\n</main>\n<div class="cortina" aria-hidden="true"><img src="public/logo/semn-alb.svg" width="100" height="100" alt=""></div>`);
};

export default function pagina(c) {
  const capitol = (id) => `<section class="capitol ${id}" id="${id}" aria-labelledby="t-${id}">
    <div class="scena">
      <div class="plan"><img class="fundal" src="public/seq/${id}/plan.webp" width="1920" height="1080" alt="" loading="lazy" decoding="async">
        <canvas data-seq="${id}" role="img" aria-label="${esc(c.capitole[id].alt)}"></canvas>
        <noscript><img class="poster" src="public/seq/${id}/lat/${String(c.cadre - 1).padStart(2, '0')}.webp" alt=""></noscript></div>
      <div class="capitol-text"><h2 id="t-${id}">${esc(c.capitole[id].titlu)}</h2><p>${esc(c.capitole[id].text)}</p></div>
    </div>
  </section>`;
  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.firma.nume)} | Cereale și lapte, Viișoara, Cluj</title>
<meta name="description" content="${esc(c.hero.text)}">
<meta name="theme-color" content="#000000">
<link rel="icon" href="public/logo/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<a class="skip" href="#continut">Sari la conținut</a>
<header class="bar">
  <a class="logo" href="#top"><img src="public/logo/ada-alb.svg" width="${c.logo.w}" height="${c.logo.h}" alt="${esc(c.firma.nume)}, prima pagină"></a>
  <button class="menu" type="button" aria-expanded="false" aria-controls="nav">Meniu</button>
  <nav id="nav" aria-label="Principal">${c.meniu.map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join('')}<a class="btn" href="#vizita">Programează o vizită</a></nav>
</header>
<main id="continut">
  <section class="hero" id="top">
    <div class="hero-scena">
      <div class="cadru">${img(c.hero.foto, c.hero.alt, { lazy: false })}</div>
      <canvas class="decupaj" data-litere="${esc(c.hero.litere)}" aria-hidden="true"></canvas>
      <div class="hero-text"><h1>${esc(c.hero.titlu)}</h1><div><p>${esc(c.hero.text)}</p>
        <div class="actiuni"><a class="btn" href="#activitati">Descoperă ferma</a><a class="link" href="#vizita">Programează o vizită</a></div></div></div>
      <div class="hero-cifre">${cifre(c.hero.cifre)}</div>
    </div>
  </section>

  <section class="bloc" id="activitati">
    ${cap(c.activitati.titlu, c.activitati.text)}
    <div class="doua">${c.activitati.carduri.map((k) => `<article><div class="foto">${img(k.foto, k.alt, { sizes: '(max-width:860px) 100vw, 50vw' })}</div><h3>${esc(k.titlu)}</h3><p>${esc(k.text)}</p><ul class="puncte">${k.puncte.map((p) => `<li>${esc(p)}</li>`).join('')}</ul><a class="link" href="${k.link}">Află mai multe</a></article>`).join('')}</div>
  </section>
  <section class="bloc verde">
    <div class="ciclu"><div>${cap(c.activitati.ciclu.titlu, c.activitati.ciclu.text)}</div>
      <svg class="inel" viewBox="-130 -130 260 260" aria-hidden="true"><circle r="110" class="urma"/><circle r="110" class="drum" pathLength="100" transform="rotate(-90)"/><g class="cap-inel"><circle cy="-110" r="9"/></g></svg></div>
    <ol class="pasi">${c.activitati.ciclu.pasi.map(([t, d]) => `<li><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join('')}</ol>
  </section>

  ${capitol('cereale')}
  <section class="bloc">
    ${cap(c.culturi.titlu, c.culturi.text)}
    <div class="hectare"><canvas class="puncte-ha" data-culturi='${JSON.stringify(c.culturi.lista.map(([, ha]) => ha))}' role="img" aria-label="Câte un punct pentru fiecare hectar cultivat"></canvas>
      <p class="legenda">${esc(c.culturi.legenda)}</p>
      <ul class="alege">${c.culturi.lista.map(([n, ha], i) => `<li><button type="button" aria-pressed="false" data-i="${i}"><span>${esc(n)}</span><strong>${ha} ha</strong></button></li>`).join('')}</ul></div>
    <h3 class="sub">${esc(c.culturi.metodeTitlu)}</h3>${lista(c.culturi.metode)}
    ${galerie(c.culturi.galerieTitlu, c.culturi.galerie)}
  </section>
  <section class="bloc verde">
    ${cap(c.depozitare.titlu, c.depozitare.text)}
    ${cifre(c.depozitare.cifre)}
    ${galerie(c.depozitare.galerieTitlu, c.depozitare.galerie)}
  </section>

  ${capitol('nutret')}
  <section class="bloc">
    <div class="alaturi"><div>${cap(c.nutret.titlu, c.nutret.text)}${lista(c.nutret.lista, 'h3')}</div><div class="foto inalt">${img(c.nutret.foto, c.nutret.alt, { sizes: '(max-width:860px) 100vw, 50vw' })}</div></div>
  </section>

  ${capitol('lapte')}
  <section class="bloc">
    ${cap(c.vaci.titlu, c.vaci.text)}
    ${cifre(c.vaci.cifre)}
    <dl class="tabel">${c.vaci.detalii.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
    ${galerie(c.vaci.galerieTitlu, c.vaci.galerie)}
  </section>
  <section class="bloc verde">
    ${cap(c.vaci.ingrijireTitlu, c.vaci.ingrijireText)}${lista(c.vaci.ingrijire, 'h3')}
  </section>

  <section class="zi" id="zi" aria-labelledby="t-zi"><div class="zi-scena">
    <h2 id="t-zi">${esc(c.zi.titlu)}</h2>
    <p class="ceas" aria-hidden="true">4:30</p>
    <ol>${c.zi.ore.map(([o, t, d, f, alt]) => `<li data-ora="${o}"><div class="zi-foto">${img(f, alt)}</div><div class="zi-text"><time datetime="${o.padStart(5, '0')}">${o}</time><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join('')}</ol>
  </div></section>

  <section class="bloc" id="ferma">
    ${cap(c.ferma.titlu, c.ferma.text)}
    <div class="foto lat">${img(c.ferma.foto, c.ferma.alt)}</div>
    <h3 class="sub">${esc(c.ferma.facilitatiTitlu)}</h3>${lista(c.ferma.facilitati)}
  </section>

  <section class="rabdare"><div class="rabdare-foto">${img(c.rabdare.foto, c.rabdare.alt)}</div><p>${c.rabdare.text.split(' ').map((w) => `<span>${esc(w)}</span>`).join(' ')}</p></section>

  <section class="bloc" id="despre">
    ${cap(c.despre.titlu, c.despre.text)}
    <h3 class="sub">${esc(c.despre.istoricTitlu)}</h3>
    <ol class="istoric">${c.despre.istoric.map(([a, t, d]) => `<li><time datetime="${a}">${a}</time><div><h4>${esc(t)}</h4><p>${esc(d)}</p></div></li>`).join('')}</ol>
    <h3 class="sub">${esc(c.despre.valoriTitlu)}</h3>${lista(c.despre.valori)}
    ${galerie(c.despre.galerieTitlu, c.despre.galerie)}
  </section>

  <section class="bloc verde" id="vizita">
    ${cap(c.vizita.titlu, c.vizita.text)}
    <div class="alaturi">
      <form data-email="${esc(c.firma.email)}">
        <label>Nume complet<input id="camp-nume" name="nume" autocomplete="name" required></label>
        <label>Email<input id="camp-email" name="email" type="email" autocomplete="email" required></label>
        <label>Număr de telefon<input id="camp-telefon" name="telefon" type="tel" autocomplete="tel" required></label>
        <label>Tip vizită<select id="camp-tip" name="tip" required><option value="">Selectează tipul vizitei</option>${c.vizita.tipuri.map((t) => `<option>${esc(t)}</option>`).join('')}</select></label>
        <label class="tot">Mesaj<textarea id="camp-mesaj" name="mesaj" rows="4"></textarea></label>
        <button class="btn alb" type="submit">Scrie e-mailul</button>
        <p class="nota" role="status">Se deschide aplicația ta de e-mail, cu mesajul gata completat.</p>
      </form>
      <div class="info">
        <h3>Contact</h3>
        <address><a href="tel:${c.firma.telefonLink}">${esc(c.firma.telefon)}</a>${c.firma.emailuri.map((e) => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join('')}<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent('Ada Prod Com Viișoara 1527 Cluj')}" target="_blank" rel="noopener">${esc(c.firma.adresa)}</a></address>
        <h3>Program</h3><dl class="tabel">${c.vizita.program.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
        <h3>Bine de știut</h3><ul class="puncte">${c.vizita.utile.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        <h3>Cum ajungi la fermă</h3><dl class="tabel">${c.vizita.drum.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
      </div>
    </div>
  </section>
</main>
<footer>
  <img class="semn" src="public/logo/semn-alb.svg" width="100" height="100" alt="" loading="lazy">
  <nav aria-label="Subsol">${c.meniu.map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join('')}<a href="#vizita">Contact</a></nav>
  <p>© ${esc(c.firma.nume)}. CUI ${c.firma.cui}, ${c.firma.registru}. ${esc(c.firma.adresa)}</p>
</footer>
<script src="app.js" defer></script>
</body>
</html>
`;
}
