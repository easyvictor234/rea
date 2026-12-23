// Logo-ul „ada”: singurul desen, folosit de fișierele SVG și de deschiderea animată.
const inel = (x) => `M${x} 74a105 105 0 1 1 0 210a105 105 0 1 1 0-210ZM${x} 115.500a63.500 63.500 0 1 0 0 127a63.500 63.500 0 1 0 0-127Z`;
const bara = (x, y) => `M${x} ${y}h44V281h-44Z`;
export const a = inel(105) + bara(169, 75);
export const ada = `${a}${inel(338)}${bara(399, 0)}${inel(572)}${bara(633, 75)}`;
export const tm = 'M694 78h26v7h-9v23h-8V85h-9ZM724 78h9l6 17l6-17h9v30h-7V89l-6 17h-5l-6-17v19h-6Z';
export const marime = { w: 754, h: 284 };
export const picior = { x: 421, y: 140, w: 44 }; // piciorul literei d, prin care trece camera
export const svg = (culoare) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${marime.w} ${marime.h}"><path fill="${culoare}" d="${ada}${tm}"/></svg>\n`;
export const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22"/><path fill="#fff" transform="translate(20 -1.5) scale(.285)" d="${a}"/></svg>\n`;
