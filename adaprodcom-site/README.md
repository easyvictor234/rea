# Site Ada Prod Com (propunere de redesign)

Deschide `index.html` în browser. Nu are nevoie de server.

## Cum modifici
- **Texte, cifre, contact, ordinea culturilor:** `continut.json`, apoi `npm install` (o dată) și `npm run build`.
- **Poze:** `public/img/<nume>-1920.webp` și `<nume>-900.webp`. Păstrează numele.
- **Obiecte 3D:** `public/seq/<cereale|nutret|lapte>/<840|480>/00–59.webp`.
- **Teste:** `npm test` (o dată înainte: `npx playwright install chromium`).

## Obiectele 3D
Sunt randate în Blender Cycles (`render/scene.py`) și derulate după scroll, deci browserul nu calculează 3D.
Pentru re-randare: `pip install bpy numpy pillow opencv-python-headless`, apoi pune în `render/assets/` modelul Poly Haven `wooden_bucket_01`
(`bucket/b.gltf` și texturile 2k) și HDRI-ul `studio_small_08` (`studio.hdr`, 2k). `render/cadre.py` face cadrele WebP și le calculează din vecini pe cele lipsă.

## De confirmat cu firma înainte de publicare
Textele și cifrele sunt preluate de pe adaprodcom.ro (decembrie 2026). Site-ul actual are câteva nepotriviri:
- culturile listate însumează 1.425 ha, deși totalul anunțat este „peste 2.000 ha”;
- vechimea apare și ca „28+”, și ca „30+” ani;
- indicațiile rutiere spun „30 km spre est pe DN 1F”; par greșite și nu au fost preluate;
- secțiunea „2020: lideri în industria noastră” pare text de șablon și nu a fost preluată;
- „Politica de confidențialitate” și „Termeni și condiții” duc la pagina de contact, deci documentele lipsesc.

CUI-ul și numărul de registru vin din registre publice, nu de pe site.

## Limitări
Formularul deschide aplicația de e-mail; nu trimite singur. Pentru trimitere directă trebuie legat un serviciu.

## Surse
Poze și logo: adaprodcom.ro. Model și lumină: Poly Haven (CC0). GSAP (licență standard), Lenis (MIT), fonturi OFL.
Ghiduri: ui-ux-pro-max, frontend-design (Anthropic), gsap-skills (GreenSock). Reper de structură: kingriver.com.au, fără materiale copiate.
