const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const img = (name, alt, { lazy = true, sizes = '100vw' } = {}) =>
  `<img src="public/img/${name}-1920.webp" srcset="public/img/${name}-900.webp 900w, public/img/${name}-1920.webp 1920w" sizes="${sizes}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async">`;

export default (c) => `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.firma.nume)} | Cereale și lapte, Viișoara, Cluj</title>
<meta name="description" content="${esc(c.hero.text)}">
<meta name="theme-color" content="#10201a">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<a class="skip" href="#continut">Sari la conținut</a>
<header class="bar">
  <a class="logo" href="#top"><img src="public/img/logo.webp" width="${c.logo.w}" height="${c.logo.h}" alt="${esc(c.firma.nume)}, prima pagină"></a>
  <button class="menu" type="button" aria-expanded="false" aria-controls="nav">Meniu</button>
  <nav id="nav" aria-label="Principal">${c.meniu.map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join('')}<a class="btn" href="#vizita">Programează o vizită</a></nav>
</header>
<main id="continut">
  <section class="hero" id="top">
    <div class="film" aria-hidden="true">${c.hero.imagini.map((n, i) => img(n, '', { lazy: i > 0 })).join('')}</div>
    <div class="hero-text"><h1>${esc(c.hero.titlu)}</h1><p>${esc(c.hero.text)}</p></div>
    <button class="pauza" type="button" aria-pressed="false">Oprește filmul</button>
  </section>

  <section class="intro"><h2>${esc(c.intro.titlu)}</h2><p>${esc(c.intro.text)}</p></section>

  <div id="producem">${c.capitole.map((k) => `
  <section class="chapter ${k.id}" id="${k.id}">
    <div class="stage">
      <div class="object" role="img" aria-label="${esc(k.alt)}">
        <div class="slab">${img(k.foto, '', { sizes: '40vw' })}</div>
        <canvas data-seq="${k.id}" width="840" height="840"></canvas>
        <noscript><img class="poster" src="public/seq/${k.id}/840/${String(c.cadre - 1).padStart(2, '0')}.webp" alt=""></noscript>
      </div>
      <div class="copy"><h2>${esc(k.titlu)}</h2><p>${esc(k.text)}</p>
        <p class="stat"><strong>${esc(k.cifra)}</strong> ${esc(k.eticheta)}</p></div>
    </div>
  </section>`).join('')}
  </div>

  <section class="culturi" id="culturi">
    <h2>${esc(c.culturi.titlu)}</h2><p>${esc(c.culturi.text)}</p>
    <ul>${c.culturi.lista.map(([n, ha, col]) => `<li style="--ha:${ha};--c:${col}"><span>${esc(n)}</span><strong>${ha} ha</strong></li>`).join('')}</ul>
  </section>

  <section class="full">
    <div class="full-img">${img(c.turma.foto, c.turma.alt)}</div>
    <div class="band"><h2>${esc(c.turma.titlu)}</h2><p>${esc(c.turma.text)}</p><a class="btn" href="#vizita">Programează o vizită</a></div>
  </section>

  <section class="zi" id="zi"><h2>${esc(c.zi.titlu)}</h2>
    <ol>${c.zi.lista.map((z) => `<li>${img(z.foto, z.alt, { sizes: '(max-width:800px) 100vw, 45vw' })}<h3><time datetime="${z.ora.padStart(5, '0')}">${z.ora}</time> ${esc(z.titlu)}</h3></li>`).join('')}</ol>
  </section>

  <section class="despre" id="despre">
    <div class="despre-img">${img(c.despre.foto, c.despre.alt, { sizes: '(max-width:800px) 100vw, 50vw' })}</div>
    <div><h2>${esc(c.despre.titlu)}</h2>${c.despre.text.map((t) => `<p>${esc(t)}</p>`).join('')}</div>
  </section>

  <section class="vizita" id="vizita">
    <div class="panou">
      <h2>${esc(c.vizita.titlu)}</h2><p>${esc(c.vizita.text)}</p>
      <form data-email="${esc(c.firma.email)}">
        <label>Nume complet<input id="camp-nume" name="nume" autocomplete="name" required></label>
        <label>Număr de telefon<input id="camp-telefon" name="telefon" type="tel" autocomplete="tel" required></label>
        <label>Tip vizită<select id="camp-tip" name="tip">${c.vizita.tipuri.map((t) => `<option>${esc(t)}</option>`).join('')}</select></label>
        <label>Mesaj<textarea id="camp-mesaj" name="mesaj" rows="3"></textarea></label>
        <button class="btn" type="submit">Scrie e-mailul</button>
        <p class="nota" role="status">Se deschide aplicația ta de e-mail, cu mesajul gata completat.</p>
      </form>
    </div>
    <div class="vizita-img">${img(c.vizita.foto, c.vizita.alt, { sizes: '(max-width:800px) 100vw, 50vw' })}</div>
  </section>
</main>
<footer>
  <address>
    <a href="tel:${c.firma.telefonLink}">${esc(c.firma.telefon)}</a>
    <a href="mailto:${esc(c.firma.email)}">${esc(c.firma.email)}</a>
    <a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent('Ada Prod Com ' + c.firma.adresa)}" target="_blank" rel="noopener">${esc(c.firma.adresa)}</a>
    <span>${esc(c.firma.program)}<br>${esc(c.firma.weekend)}</span>
  </address>
  <p class="wordmark" aria-hidden="true">${esc(c.firma.nume)}</p>
  <p class="legal">© ${esc(c.firma.nume)}. CUI ${c.firma.cui}, ${c.firma.registru}</p>
</footer>
<script src="app.js" defer></script>
</body>
</html>
`;
