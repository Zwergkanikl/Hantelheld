// Eigene, vereinfachte Körperfigur als SVG. Jede Muskelfläche trägt data-muskel.
const NS = 'http://www.w3.org/2000/svg';
const B = 200; // Breite der Zeichenfläche, Mitte bei 100

// Flächen für die linke Körperhälfte (vom Betrachter aus), werden gespiegelt.
const VORNE = [
  ['trapez_oben', [[92, 54], [74, 64], [92, 63]]],
  ['schulter_vorne', [[74, 66], [80, 76], [74, 96], [66, 92], [64, 76]]],
  ['schulter_seite', [[64, 72], [56, 80], [54, 100], [64, 96], [62, 82]]],
  ['brust', [[82, 68], [98, 67], [98, 100], [84, 103], [76, 97], [79, 80]]],
  ['bizeps', [[56, 104], [68, 100], [70, 134], [58, 138]]],
  ['unterarme', [[57, 143], [70, 139], [66, 190], [55, 192]]],
  ['bauch_schraeg', [[86, 108], [77, 104], [76, 150], [86, 166]]],
  ['bauch', [[98.5, 106], [89, 107], [89, 166], [98.5, 172]]],
  ['hueftbeuger', [[82, 172], [90, 174], [97, 194], [88, 196]]],
  ['quadrizeps', [[76, 176], [86, 198], [94, 202], [92, 266], [80, 270], [72, 226]]],
  ['adduktoren', [[96, 200], [99, 202], [98, 240], [94, 250]]],
  ['schienbein', [[78, 290], [88, 290], [87, 350], [81, 350]]],
];
const HINTEN = [
  ['trapez_oben', [[99, 52], [80, 61], [99, 66]]],
  ['ruecken_mitte', [[99, 68], [87, 66], [86, 98], [99, 110]]],
  ['rotatoren', [[84, 67], [74, 72], [74, 88], [84, 92]]],
  ['schulter_hinten', [[73, 66], [62, 74], [62, 92], [72, 88]]],
  ['schulter_seite', [[60, 72], [54, 80], [53, 100], [60, 95]]],
  ['latissimus', [[74, 92], [85, 100], [98, 116], [96, 140], [84, 150], [74, 122]]],
  ['rueckenstrecker', [[98.5, 114], [92, 118], [92, 166], [98.5, 168]]],
  ['trizeps', [[56, 102], [69, 97], [70, 134], [58, 138]]],
  ['unterarme', [[57, 143], [70, 139], [66, 190], [55, 192]]],
  ['gesaess_seite', [[77, 158], [90, 162], [84, 180], [72, 178]]],
  ['gesaess', [[90, 166], [98.5, 172], [98.5, 206], [84, 210], [74, 198], [78, 182]]],
  ['beinbeuger', [[75, 213], [97, 214], [94, 272], [79, 272]]],
  ['waden', [[77, 284], [92, 284], [90, 340], [81, 340]]],
];

// Grundsilhouette (linke Hälfte), dunkel hinterlegt.
const SILHOUETTE = [
  [[100, 50], [70, 60], [56, 72], [50, 102], [52, 140], [50, 196], [58, 204], [70, 196], [74, 150], [74, 170],
   [70, 200], [70, 272], [74, 290], [76, 352], [70, 366], [96, 366], [92, 350], [96, 290], [98, 270], [100, 214]],
];

const punkte = (pts, spiegel) => pts.map(([x, y]) => `${spiegel ? B - x : x},${y}`).join(' ');

export function figur(seite) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 200 375');
  svg.setAttribute('width', '200'); svg.setAttribute('height', '375');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('class', 'figur');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', seite === 'vorne' ? 'Körper von vorne' : 'Körper von hinten');
  const g = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); svg.append(e); return e; };
  g('circle', { cx: 100, cy: 30, r: 18, class: 'silhouette' });
  g('rect', { x: 92, y: 44, width: 16, height: 12, class: 'silhouette' });
  for (const s of SILHOUETTE) for (const sp of [false, true]) g('polygon', { points: punkte(s, sp), class: 'silhouette' });
  for (const [muskel, pts] of seite === 'vorne' ? VORNE : HINTEN) {
    for (const sp of [false, true]) {
      const p = g('polygon', { points: punkte(pts, sp), class: 'muskel', 'data-muskel': muskel });
      p.setAttribute('tabindex', '-1');
    }
  }
  return svg;
}
