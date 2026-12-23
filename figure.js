// Animated figure: a side-on jointed body. Poses give hip, torso lean, feet and hands; knees and elbows are solved.
const SEG = { leg: 34, torso: 44, arm: 22, neck: 15 }, rad = d => d * Math.PI / 180;
// Angles for a: [deg, reach] from the shoulder: 0 down, 90 forward, 180 up. h: [x,y] is an absolute hand position.
const stand = { hip: [95, 94], t: 0, fN: [95, 161], fF: [91, 161], aN: [6, 43], aF: [-6, 43] };
const P = (o, base = stand) => ({ ...base, ...o });
const plankLow = { hip: [99, 141], t: 80, fN: [32, 157], fF: [32, 157], ft: 60, aN: [45, 30], aF: [45, 30] };
const supine = { hip: [104, 157], t: -90, fN: [146, 161], fF: [143, 161], aN: [90, 43], aF: [90, 43] };
const allFours = { hip: [80, 127], t: 80, fN: [46, 161], fF: [46, 161], ft: 80, hN: [125, 162], hF: [121, 162] };
const standNoArm = { hip: [95, 94], t: 0, fN: [95, 161], fF: [91, 161] };
const hinge = { hip: [70, 106], t: 62 };
// k: list of [pose, share of the rep]. The share is time spent moving from this pose to the next.
const seq8 = f => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [f(i), .125]);
const MOVES = {
  swing: { bell: 'both', ms: 1500, k: [[P({ ...hinge, aN: [-52, 42], aF: [-50, 42], b: -62 }), .42], [P({ t: -4, hip: [97, 94], aN: [88, 43], aF: [86, 43], b: 84 }), .16], [P({ t: -3, hip: [97, 94], aN: [84, 43], aF: [82, 43], b: 78 }), .42]] },
  swing1: { bell: 'N', ms: 1500, k: [[P({ ...hinge, aN: [-52, 42], aF: [-70, 40], b: -62 }), .42], [P({ t: -4, hip: [97, 94], aN: [88, 43], aF: [40, 38], b: 84 }), .16], [P({ t: -3, hip: [97, 94], aN: [84, 43], aF: [36, 38], b: 78 }), .42]] },
  deadlift: { bell: 'both', ms: 3200, k: [[P({ hip: [72, 120], t: 55, hN: [101, 137], hF: [99, 137], b: 0 }, standNoArm), .4], [P({ hN: [100, 93], hF: [98, 93], b: 0 }, standNoArm), .15], [P({ hN: [100, 93], hF: [98, 93], b: 0 }, standNoArm), .45]] },
  sldl: { bell: 'N', ms: 3400, k: [[P({ hip: [94, 95], fF: [74, 157], fft: 40, aN: [4, 43], aF: [-10, 42], b: 0 }), .45], [P({ hip: [72, 107], t: 64, fF: [60, 157], fft: 40, aN: [-4, 43], aF: [-30, 40], b: 0 }), .1], [P({ hip: [72, 107], t: 64, fF: [60, 157], fft: 40, aN: [-4, 43], aF: [-30, 40], b: 0 }), .45]] },
  squat: { bell: 'both', ms: 3200, k: [[P({ aN: [62, 21], aF: [58, 21], b: 0 }), .5], [P({ hip: [72, 137], t: 26, aN: [52, 22], aF: [48, 22], b: 0 }), .1], [P({ hip: [72, 137], t: 26, aN: [52, 22], aF: [48, 22], b: 0 }), .4]] },
  lunge: { bell: 'both', ms: 3400, k: [[P({ hip: [102, 94], fN: [104, 161], fF: [99, 161], aN: [62, 21], aF: [58, 21], b: 0 }), .5], [P({ hip: [90, 121], t: 6, fN: [116, 161], fF: [48, 157], fft: 45, aN: [60, 21], aF: [56, 21], b: 0 }), .1], [P({ hip: [90, 121], t: 6, fN: [116, 161], fF: [48, 157], fft: 45, aN: [60, 21], aF: [56, 21], b: 0 }), .4]] },
  row: { bell: 'N', ms: 3000, k: [[P({ hip: [72, 105], t: 60, fN: [78, 161], fF: [104, 161], aN: [0, 43], hF: [101, 122], b: 0, aF: 0 }), .4], [P({ hip: [72, 105], t: 60, fN: [78, 161], fF: [104, 161], aN: [-58, 15], hF: [101, 122], b: 0, aF: 0 }), .18], [P({ hip: [72, 105], t: 60, fN: [78, 161], fF: [104, 161], aN: [-58, 15], hF: [101, 122], b: 0, aF: 0 }), .42]] },
  clean: { bell: 'N', ms: 2400, k: [[P({ hip: [76, 105], t: 50, aN: [-34, 42], aF: [-50, 38], b: -40 }), .4], [P({ t: -3, aN: [70, 13], aF: [20, 40], b: 38 }), .25], [P({ t: -3, aN: [70, 13], aF: [20, 40], b: 38 }), .35]] },
  floorpress: { bell: 'N', ms: 3000, k: [[P({ aN: [135, 28], aF: [88, 43], b: 215 }, supine), .4], [P({ aN: [180, 43], aF: [88, 43], b: 215 }, supine), .15], [P({ aN: [180, 43], aF: [88, 43], b: 215 }, supine), .45]] },
  pushup: { ms: 3000, k: [[P({ hip: [98, 134], t: 69, fN: [35, 157], fF: [35, 157], ft: 60, hN: [141, 161], hF: [139, 161] }, {}), .5], [P({ hip: [102, 151], t: 84, fN: [35, 157], fF: [35, 157], ft: 60, hN: [141, 161], hF: [139, 161] }, {}), .08], [P({ hip: [102, 151], t: 84, fN: [35, 157], fF: [35, 157], ft: 60, hN: [141, 161], hF: [139, 161] }, {}), .42]] },
  halo: { bell: 'both', lin: 1, ms: 4000, k: seq8(i => { const a = i * Math.PI / 4, x = 91 + 25 * Math.cos(a), y = 71 + 5 * Math.sin(a); return P({ hip: [90, 125], t: 0, fN: [56, 160], fF: [53, 160], ft: 80, hN: [x, y], hF: [x - 2, y], b: 180, z: Math.sin(a) }, {}); }) },
  dbpress: { bell: 'db', seat: 1, ms: 3000, k: [[P({ hip: [84, 126], fN: [120, 161], fF: [116, 161], aN: [122, 16], aF: [112, 16] }), .4], [P({ hip: [84, 126], fN: [120, 161], fF: [116, 161], aN: [176, 43], aF: [172, 43] }), .15], [P({ hip: [84, 126], fN: [120, 161], fF: [116, 161], aN: [176, 43], aF: [172, 43] }), .45]] },
  bridge: { bell: 'both', ms: 3000, k: [[P({ hN: [101, 146], hF: [99, 146], b: 165 }, supine), .4], [P({ hip: [100, 137], t: -117, hN: [96, 127], hF: [94, 127], b: 165 }, supine), .2], [P({ hip: [100, 137], t: -117, hN: [96, 127], hF: [94, 127], b: 165 }, supine), .4]] },
  march: { bell: 'N', ms: 2200, k: [[P({ fF: [91, 161], b: 0 }), .25], [P({ fF: [103, 131], b: 0 }), .25], [P({ b: 0 }), .25], [P({ fN: [107, 131], b: 0 }), .25]] },
  deadbug: { ms: 5600, k: [[P({ hip: [104, 157], t: -90, fN: [138, 125], fF: [136, 125], ft: -30, aN: [180, 43], aF: [176, 43] }, {}), .25], [P({ hip: [104, 157], t: -90, fN: [138, 125], fF: [169, 146], ft: -30, aN: [255, 43], aF: [176, 43] }, {}), .25], [P({ hip: [104, 157], t: -90, fN: [138, 125], fF: [136, 125], ft: -30, aN: [180, 43], aF: [176, 43] }, {}), .25], [P({ hip: [104, 157], t: -90, fN: [169, 146], fF: [136, 125], ft: -30, aN: [180, 43], aF: [255, 43] }, {}), .25]] },
  birddog: { ms: 5600, k: [[P({}, allFours), .25], [P({ fF: [16, 121], hN: [165, 112] }, allFours), .25], [P({}, allFours), .25], [P({ fN: [16, 121], hF: [165, 112] }, allFours), .25]] },
  plank: { ms: 4000, k: [[P({}, plankLow), .5], [P({ hip: [99, 139.5], t: 80 }, plankLow), .5]] },
  sideplank: { ms: 4000, k: [[P({ hip: [97, 142], t: 69, aN: [180, 42], aF: [40, 31], fN: [32, 157], fF: [32, 160], ft: 20 }, {}), .5], [P({ hip: [97, 140.5], t: 69, aN: [180, 42], aF: [40, 31], fN: [32, 157], fF: [32, 160], ft: 20 }, {}), .5]] },
  w_march: { ms: 1500, k: [[P({ aN: [30, 40], aF: [-30, 40], fF: [103, 131] }), .25], [P({}), .25], [P({ aN: [-30, 40], aF: [30, 40], fN: [107, 131] }), .25], [P({}), .25]] },
  w_hinge: { ms: 3000, k: [[P({ hN: [98, 88], hF: [94, 88] }, standNoArm), .5], [P({ ...hinge, hN: [76, 100], hF: [72, 100] }, standNoArm), .5]] },
  w_squat: { ms: 3000, k: [[P({ aN: [20, 42], aF: [16, 42] }), .5], [P({ hip: [70, 136], t: 28, aN: [90, 43], aF: [87, 43] }), .5]] },
  w_bridge: { ms: 2800, k: [[P({}, supine), .5], [P({ hip: [100, 137], t: -117, aN: [84, 43], aF: [84, 43] }, supine), .5]] },
  c_kneel: { ms: 5000, k: [[P({ hip: [84, 125], t: 0, fN: [122, 161], fF: [44, 159], fft: 80, hN: [112, 122], hF: [108, 122] }, {}), .5], [P({ hip: [93, 128], t: -4, fN: [122, 161], fF: [44, 159], fft: 80, hN: [118, 122], hF: [114, 122] }, {}), .5]] },
  c_fold: { ms: 5000, k: [[P({ hip: [84, 98], t: 138, hN: [112, 150], hF: [108, 150] }, standNoArm), .5], [P({ hip: [84, 98], t: 146, hN: [108, 156], hF: [104, 156] }, standNoArm), .5]] },
  c_child: { ms: 5000, k: [[P({ hip: [62, 138], t: 97, fN: [48, 159], fF: [48, 159], ft: 80, hN: [145, 161], hF: [142, 161] }, {}), .5], [P({ hip: [60, 139], t: 99, fN: [48, 159], fF: [48, 159], ft: 80, hN: [145, 161], hF: [142, 161] }, {}), .5]] },
};
const mix = (a, b, f) => typeof a === 'number' ? a + ((b ?? a) - a) * f : Array.isArray(a) ? a.map((v, i) => mix(v, b ? b[i] : v, f)) : a;
function joint(a, c, l, s) { // middle joint of a two-part limb
  const dx = c[0] - a[0], dy = c[1] - a[1], d = Math.max(.01, Math.hypot(dx, dy));
  const m = Math.min(d, 2 * l - .2), h = Math.sqrt(l * l - m * m / 4), ux = dx / d, uy = dy / d;
  return { mid: [a[0] + ux * m / 2 - s * uy * h, a[1] + uy * m / 2 + s * ux * h], end: [a[0] + ux * m, a[1] + uy * m] };
}
function poseAt(id, phase) {
  const M = MOVES[id]; let p = phase % 1, i = 0;
  while (i < M.k.length - 1 && p >= M.k[i][1]) p -= M.k[i++][1];
  const f0 = Math.min(1, p / M.k[i][1]), f = M.lin ? f0 : f0 * f0 * (3 - 2 * f0), a = M.k[i][0], b = M.k[(i + 1) % M.k.length][0], o = {};
  for (const k in a) o[k] = mix(a[k], b[k], f);
  const sh = [o.hip[0] + SEG.torso * Math.sin(rad(o.t)), o.hip[1] - SEG.torso * Math.cos(rad(o.t))];
  const hand = (h, a2) => h || [sh[0] + a2[1] * Math.sin(rad(a2[0])), sh[1] + a2[1] * Math.cos(rad(a2[0]))];
  const nt = o.t < -95 ? -90 : o.t > 45 && o.t < 120 ? o.t - 14 : o.t;
  return { ...o, sh, head: [sh[0] + SEG.neck * Math.sin(rad(nt)), sh[1] - SEG.neck * Math.cos(rad(nt))],
    AN: joint(sh, hand(o.hN, o.aN), SEG.arm, 1), AF: joint(sh, hand(o.hF, o.aF), SEG.arm, 1),
    LN: joint(o.hip, o.fN, SEG.leg, -1), LF: joint(o.hip, o.fF, SEG.leg, -1) };
}
const n1 = v => v.toFixed(1), pt = p => n1(p[0]) + ' ' + n1(p[1]);
function figureParts(id, phase) {
  const M = MOVES[id], p = poseAt(id, phase), limb = (a, j, c, w) => `<path class="${c}" stroke-width="${w}" d="M${pt(a)}L${pt(j.mid)}L${pt(j.end)}"/>`;
  const thigh = (j, c) => `<path class="${c}" stroke-width="14" d="M${pt(p.hip)}L${pt([p.hip[0] + (j.mid[0] - p.hip[0]) * .62, p.hip[1] + (j.mid[1] - p.hip[1]) * .62])}"/>`;
  const shoe = (j, a = 0) => `<path class="shoe" stroke-width="8" d="M${pt(j.end)}l${n1(10 * Math.cos(rad(a)))} ${n1(10 * Math.sin(rad(a)))}"/>`;
  const bell = at => `<g transform="translate(${pt(at)}) rotate(${n1(-(p.b || 0))})"><path class="handle" d="M-6 9C-9 -3 9 -3 6 9"/><circle class="ball" cy="16" r="10.5"/><path class="shine" d="M-6 13a7 7 0 0 1 5-4"/></g>`;
  const db = at => `<g transform="translate(${pt(at)})"><path class="handle" d="M-7 0H7"/><rect class="ball" x="-12" y="-6" width="6" height="12" rx="2"/><rect class="ball" x="6" y="-6" width="6" height="12" rx="2"/></g>`;
  const seat = M.seat ? '<path class="seat" d="M66 138H102M70 138V165M98 138V165"/>' : '';
  const mid = [(p.AN.end[0] + p.AF.end[0]) / 2, (p.AN.end[1] + p.AF.end[1]) / 2];
  const load = M.bell === 'both' ? bell(mid) : M.bell === 'N' ? bell(p.AN.end) : '';
  const back = (p.z ?? 1) < -.05, arm = load + limb(p.sh, p.AN, 'near', 9.5);   // a halo passes behind the head
  return `<ellipse class="shadow" cx="${n1((p.hip[0] + p.sh[0]) / 2)}" cy="167" rx="52" ry="3.5"/>${seat}` +
    limb(p.sh, p.AF, 'far', 9) + (M.bell === 'db' ? db(p.AF.end) : '') +
    limb(p.hip, p.LF, 'far', 11) + shoe(p.LF, p.fft ?? p.ft) + thigh(p.LF, 'shortsFar') +
    limb(p.hip, p.LN, 'near', 11.5) + shoe(p.LN, p.ft) + thigh(p.LN, 'shorts') +
    (back ? arm : '') + `<path class="top" stroke-width="19" d="M${pt([p.hip[0] + (p.sh[0] - p.hip[0]) * .1, p.hip[1] + (p.sh[1] - p.hip[1]) * .1])}L${pt([p.hip[0] + (p.sh[0] - p.hip[0]) * .88, p.hip[1] + (p.sh[1] - p.hip[1]) * .88])}"/>` +
    `<circle class="head" cx="${n1(p.head[0])}" cy="${n1(p.head[1])}" r="10"/>` + (back ? '' : arm) + (M.bell === 'db' ? db(p.AN.end) : '');
}
const stillPhase = id => MOVES[id].k[0][1] + .001;
const figureSvg = (id, label = '', live = true) => `<svg class="fig" viewBox="0 0 200 175" ${live ? `data-fig="${id}"` : ''} ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${figureParts(id, stillPhase(id))}</svg>`;
if (typeof module !== 'undefined') module.exports = { MOVES, figureParts, figureSvg };
