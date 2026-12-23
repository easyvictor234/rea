import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { build } from 'esbuild';
import pagina, { cuPagini } from './src/pagina.mjs';

const continut = JSON.parse(readFileSync('continut.json', 'utf8'));
continut.cadre = readdirSync('public/seq/lapte/lat').length;
continut.logo = { w: 537, h: 100 };
writeFileSync('index.html', pagina(continut));       // tot pe o singură pagină
writeFileSync('pagini.html', cuPagini(continut));    // aceleași secțiuni, împărțite pe pagini
await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', legalComments: 'eof', outfile: 'app.js', define: { CADRE: String(continut.cadre) } });
