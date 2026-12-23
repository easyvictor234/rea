import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { build } from 'esbuild';
import * as logo from './src/logo.mjs';
import pagina, { cuPagini } from './src/pagina.mjs';

const continut = JSON.parse(readFileSync('continut.json', 'utf8'));
continut.cadre = readdirSync('public/seq/lapte/lat').length;
continut.logo = logo.marime;
writeFileSync('public/logo/ada-alb.svg', logo.svg('#fff'));
writeFileSync('public/logo/ada-negru.svg', logo.svg('#000'));
writeFileSync('public/logo/icon.svg', logo.icon);
writeFileSync('index.html', pagina(continut));       // tot pe o singură pagină
writeFileSync('pagini.html', cuPagini(continut));    // aceleași secțiuni, împărțite pe pagini
await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', legalComments: 'eof', outfile: 'app.js', define: { CADRE: String(continut.cadre) } });
