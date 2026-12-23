# Site Ada Prod Com (propunere de redesign)

Deschide `index.html` în browser. Nu are nevoie de server.

## Cum modifici
- **Texte, cifre, contact, ordinea culturilor:** `continut.json`, apoi `npm install` (o dată) și `npm run build`.
- **Poze:** `public/img/<nume>-1600.webp` și `<nume>-800.webp`. Păstrează numele.
- **Obiecte 3D:** `public/seq/<cereale|nutret|lapte>/<lat|mobil>/00–59.webp`. `lat` are 800×800, `mobil` 560×560, iar `plan.webp` e fundalul de 1920×1080.
- **Culori:** cele două tonuri (negru, smarald) sunt primele variabile din `styles.css`.
- **Artifact:** `npm run artifact` pune în `dist-artifact/` varianta de publicat ca artifact.
- **Logo:** desenat o singură dată în `src/logo.mjs`; `npm run build` scrie de acolo `public/logo/` (alb, negru, pictogramă).
- **Teste:** `npm test` (o dată înainte: `npx playwright install chromium`).

## Obiectele 3D
Sunt randate în Blender Cycles (`render/scene.py`) și derulate după scroll, deci browserul nu calculează 3D.
Pentru re-randare: `pip install bpy numpy pillow opencv-python-headless`, apoi `python render/scene.py <obiect> <folder> 1920 22 60`; cu `0 plan` la final face fundalul. Scena e complet procedurală, fără fișiere externe.
`render/cadre.py <folder>` face cadrele WebP.

## De confirmat cu firma înainte de publicare
Textele și cifrele sunt preluate de pe adaprodcom.ro (decembrie 2026). Site-ul actual are câteva nepotriviri:
- culturile listate însumează 1.425 ha, deși totalul anunțat este „peste 2.000 ha”;
- pagina de culturi anunță „4 culturi principale”, dar listează 6;
- vechimea apare și ca „28+”, și ca „30+” ani;
- indicațiile rutiere spun „30 km spre est pe DN 1F”; drumul pare greșit, așa că am păstrat doar distanța;
- secțiunea „2020: lideri în industria noastră” pare text de șablon; e preluată, dar merită confirmată;
- „Politica de confidențialitate” și „Termeni și condiții” duc la pagina de contact, deci documentele lipsesc.

CUI-ul și numărul de registru vin din registre publice, nu de pe site.

## Limitări
Formularul deschide aplicația de e-mail; nu trimite singur. Pentru trimitere directă trebuie legat un serviciu.

## Surse
Poze și logo: adaprodcom.ro. GSAP (licență standard), Lenis (MIT), fonturi OFL.
Ghiduri: ui-ux-pro-max, frontend-design (Anthropic), gsap-skills (GreenSock), impeccable, taste-skill. Reper de structură: kingriver.com.au, fără materiale copiate.
