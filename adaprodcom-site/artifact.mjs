// node artifact.mjs [pagini]: construiește dist-artifact/ (o pagină) sau dist-pagini/ (mai multe pagini), cu cadrele 3D grupate câte un JSON pe obiect și mărime.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import './build.mjs';
const pagini = process.argv[2] === 'pagini';
const out = pagini ? 'dist-pagini' : 'dist-artifact';
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/seq`, { recursive: true });
for (const f of ['app.js', 'styles.css']) cpSync(f, `${out}/${f}`);
for (const d of ['img', 'fonts', 'logo']) cpSync(`public/${d}`, `${out}/public/${d}`, { recursive: true });
for (const k of ['cereale', 'nutret', 'lapte']) cpSync(`public/seq/${k}/plan.webp`, `${out}/public/seq/${k}/plan.webp`);
for (const k of ['cereale', 'nutret', 'lapte']) for (const s of ['mobil', 'lat']) {
  const dir = `public/seq/${k}/${s}`;
  writeFileSync(`${out}/seq/${k}-${s}.json`, JSON.stringify(readdirSync(dir).sort().map((f) => readFileSync(`${dir}/${f}`, 'base64'))));
}
const loader = `<script>{
const packs = {};
window.__asset = async (path) => {
  const [, name, size, i] = path.match(/seq\\/(\\w+)\\/(\\w+)\\/(\\d+)/);
  const url = 'seq/' + name + '-' + size + '.json';
  const frames = await (packs[url] ??= fetch(url).then((r) => r.json()));
  return URL.createObjectURL(new Blob([Uint8Array.from(atob(frames[Number(i)]), (c) => c.charCodeAt(0))], { type: 'image/webp' }));
};
}</script>`;
const search = '<meta name="claude:search" content="Site de prezentare pentru ferma Ada Prod Com din Viișoara, Cluj, în negru și smarald. Se deschide prin literele ADA decupate peste apusul de la fermă, continuă cu trei obiecte 3D animate (grâu, balot de fân, sticlă de lapte), un câmp în care fiecare punct e un hectar și ceasul unei zile la fermă. Conține culturile, silozurile, creșterea vacilor, istoricul fermei, galerii foto și formularul de vizită. Stil cinematic, ca paginile de produs Apple.">';
const html = readFileSync(pagini ? 'pagini.html' : 'index.html', 'utf8').replace(/<noscript>.*?<\/noscript>/gs, '').replace('</title>', `</title>\n${pagini ? search.replace('Site de prezentare', 'Site de prezentare cu mai multe pagini') : search}`).replace('<script src="app.js"', `${loader}\n<script src="app.js"`);
writeFileSync(`${out}/index.html`, html);
