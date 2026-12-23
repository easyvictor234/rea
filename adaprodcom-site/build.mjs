import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { build } from 'esbuild';
import pagina from './src/pagina.mjs';

const continut = JSON.parse(readFileSync('continut.json', 'utf8'));
continut.cadre = readdirSync('public/seq/lapte/lat').length;
continut.logo = { w: Number(process.env.LOGO_W ?? 451), h: 132 };
writeFileSync('index.html', pagina(continut));
await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', legalComments: 'eof', outfile: 'app.js', define: { CADRE: String(continut.cadre) } });
