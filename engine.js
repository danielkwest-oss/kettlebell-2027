// Training engine: exercises, the 52-week plan, progression. No DOM in here.
const START = '2027-01-04', WEEKS = 52;
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((day(b) - day(a)) / 864e5);
const weekOf = s => Math.floor(daysBetween(START, s) / 7) + 1;
const weekStart = w => addDays(START, (w - 1) * 7);

// type: reps | side (reps each side) | hold | holdside | swing
// bell: how much of the bell's weight counts towards kg lifted (0 for bodyweight, 'db' for the two 5 kg dumbbells)
const EX = {
  deadlift: { name: 'Deadlift', type: 'reps', bell: 1, group: 'Hinge', alt: ['bridge', 'squat'], since: 1,
    cues: ['Bell between your ankles, not in front of your toes', 'Push hips back, keep your back flat', 'Stand up by squeezing your glutes'], avoid: 'Rounding your lower back or squatting it up' },
  swing: { name: 'Two-hand swing', type: 'swing', bell: 1, group: 'Power', alt: ['deadlift', 'swing1'], since: 1,
    cues: ['Hike the bell high between your thighs', 'Snap your hips; your arms only guide it', 'Let it float to chest height, no higher'], avoid: 'Lifting with your shoulders, or letting it rise over your head' },
  swing1: { name: 'One-arm swing', type: 'swing', bell: 1, group: 'Power', alt: ['swing', 'deadlift'], since: 25,
    cues: ['Same hip snap as the two-hand swing', 'Keep your shoulders square to the front', 'Grip hard at the bottom, loosen at the float'], avoid: 'Letting the bell twist you round' },
  clean: { name: 'Clean to chest', type: 'side', bell: 1, group: 'Power', alt: ['deadlift', 'row'], since: 17,
    cues: ['Start like a small one-arm swing', 'Keep your elbow close to your ribs', 'Slide your hand through so the bell rolls onto your forearm'], avoid: 'Letting the bell flip over and bang your wrist' },
  squat: { name: 'Goblet squat', type: 'reps', bell: 1, group: 'Legs', alt: ['lunge', 'deadlift'], since: 1,
    cues: ['Hold the bell by its horns against your chest', 'Sit down between your knees', 'Drive up through your whole foot'], avoid: 'Heels lifting or knees falling in' },
  lunge: { name: 'Goblet reverse lunge', type: 'side', bell: 1, group: 'Legs', alt: ['squat', 'sldl'], since: 5,
    cues: ['Step back, not forward', 'Lower until your back knee nearly touches', 'Push up through your front heel'], avoid: 'A short step that pushes your front knee forward' },
  sldl: { name: 'Kickstand deadlift', type: 'side', bell: 1, group: 'Hinge', alt: ['deadlift', 'bridge'], since: 13,
    cues: ['Most of your weight on the front foot', 'Back toe rests on the floor for balance', 'Hips go straight back and stay level'], avoid: 'Opening your hips out to the side' },
  row: { name: 'One-arm row', type: 'side', bell: 1, group: 'Pull', alt: ['clean', 'birddog'], since: 1,
    cues: ['Hinge forward, free hand on your front thigh', 'Pull the bell to your hip, not your armpit', 'Pause, then lower it slowly'], avoid: 'Twisting to heave it up' },
  floorpress: { name: 'Floor press', type: 'side', bell: 1, group: 'Push', alt: ['pushup'], since: 1,
    cues: ['Roll to your side to pick up the bell with both hands', 'Forearm vertical, wrist straight', 'Press up, then lower until your upper arm rests on the floor'], avoid: 'Letting your elbow flare straight out to the side' },
  pushup: { name: 'Push-up', type: 'reps', bell: 0, group: 'Push', alt: ['floorpress'], since: 1,
    cues: ['Straight line from head to heels', 'Elbows angled back, not straight out', 'Too hard? Put your hands on a sofa or sturdy chair'], avoid: 'Hips sagging' },
  halo: { name: 'Kneeling halo', type: 'side', way: true, unit: 'circles', bell: 0, load: 1, group: 'Push', alt: ['march', 'birddog', 'plank'], since: 1,
    cues: ['Kneel tall and hold the bell upside down by its horns', 'Circle it slowly around your head, close to your ears', 'Squeeze your glutes and keep your ribs down'], avoid: 'Arching your back or ducking your head. If your shoulders pinch, stop and swap it' },
  dbpress: { name: 'Seated dumbbell press', type: 'reps', bell: 'db', group: 'Push', alt: ['floorpress', 'pushup'], since: 1,
    cues: ['Sit tall with both 5 kg dumbbells at your shoulders', 'Press up and slightly in', 'Check your ceiling clearance first'], avoid: 'Arching your lower back' },
  bridge: { name: 'Weighted glute bridge', type: 'reps', bell: 1, group: 'Hinge', alt: ['deadlift'], since: 1,
    cues: ['Rest the bell on your hips and hold it there', 'Push through your heels', 'Squeeze your glutes at the top'], avoid: 'Arching your lower back to get higher' },
  march: { name: 'Suitcase march', type: 'holdside', bell: 0, load: 1, group: 'Core', alt: ['sideplank', 'birddog'], since: 1,
    cues: ['Hold the bell in one hand at your side', 'March slowly on the spot', 'Stay tall, as if both hands were empty'], avoid: 'Leaning towards or away from the bell' },
  deadbug: { name: 'Dead bug', type: 'reps', bell: 0, group: 'Core', alt: ['birddog', 'plank'], since: 1,
    cues: ['Press your lower back into the floor', 'Lower the opposite arm and leg', 'Breathe out as they go down'], avoid: 'Your lower back lifting off the floor' },
  birddog: { name: 'Bird dog', type: 'reps', bell: 0, group: 'Core', alt: ['deadbug', 'plank'], since: 1,
    cues: ['Hands under shoulders, knees under hips', 'Reach the opposite arm and leg out long', 'Keep your hips level'], avoid: 'Rocking from side to side' },
  plank: { name: 'Plank', type: 'hold', bell: 0, group: 'Core', alt: ['deadbug', 'birddog'], since: 1,
    cues: ['Elbows under your shoulders', 'Squeeze your glutes and brace your stomach', 'Keep breathing'], avoid: 'Hips sagging or poking up' },
  sideplank: { name: 'Side plank', type: 'holdside', bell: 0, group: 'Core', alt: ['plank', 'march'], since: 1,
    cues: ['Elbow under your shoulder', 'Lift your hips into a straight line', 'Bend your knees to make it easier'], avoid: 'Rolling your top shoulder forward' },
};
const WARM = [
  ['w_march', 'March on the spot', 40, 'Swing your arms and lift your knees'],
  ['w_hinge', 'Hip hinges', 40, 'Hands on hips, push them back, flat back'],
  ['w_squat', 'Bodyweight squats', 40, 'Slow and easy, a little deeper each time'],
  ['w_bridge', 'Glute bridges', 40, 'On your back, squeeze at the top'],
];
const COOL = [
  ['c_kneel', 'Hip flexor stretch, left knee down', 30, 'Tuck your hips under and ease forward'],
  ['c_kneel', 'Hip flexor stretch, right knee down', 30, 'Same again on the other side'],
  ['c_fold', 'Hamstring fold', 25, 'Soft knees, let your head hang'],
  ['c_child', "Child's pose", 25, 'Sit back on your heels and breathe slowly'],
];

// --- Doses. Each move climbs a ladder of rungs; the bell never gets heavier, so reps, tempo and control do.
const seq = (a, b, s = 1) => { const r = []; for (let i = a; i <= b; i += s) r.push(i); return r; };
const LADDER = {
  reps: [...seq(8, 14).map(r => ({ reps: r, sec: 3, tempo: '' })), ...seq(8, 12).map(r => ({ reps: r, sec: 4.5, tempo: '3 seconds down' })), ...seq(7, 10).map(r => ({ reps: r, sec: 5.5, tempo: '3 seconds down, 1 second pause' }))],
  side: [...seq(6, 11).map(r => ({ reps: r, sec: 3, tempo: '' })), ...seq(5, 8).map(r => ({ reps: r, sec: 4.5, tempo: '3 seconds down' })), ...seq(4, 6).map(r => ({ reps: r, sec: 5.5, tempo: '3 seconds down, 1 second pause' }))],
  clean: seq(5, 12).map(r => ({ reps: r, sec: 2.8, tempo: '' })),
  halo: [...seq(3, 8).map(r => ({ reps: r, sec: 4, tempo: '' })), ...seq(5, 7).map(r => ({ reps: r, sec: 5, tempo: 'Slower, 5 seconds a circle' }))],
  hold: seq(20, 50, 3).map(s => ({ secs: s, tempo: '' })),
  holdside: seq(15, 33, 2).map(s => ({ secs: s, tempo: '' })),
  swing: [...seq(8, 20).map(r => ({ reps: r, sec: 1.5, every: 60, tempo: '' })), ...seq(13, 17).map(r => ({ reps: r, sec: 1.5, every: 45, tempo: '' }))],
};
const ladder = k => LADDER[k === 'clean' || k === 'halo' ? k : EX[k].type];
const topRung = k => ladder(k).length - 1;
const rung = lvl => Math.floor(lvl + 1e-6);
const dose = (k, lvl) => ladder(k)[Math.max(0, Math.min(topRung(k), rung(lvl)))];
const isSide = k => /side/.test(EX[k].type);
function doseText(k, d) {
  const n = d.secs ? d.secs + ' s' : d.reps + ' ' + (EX[k].unit || 'reps');
  return n + (isSide(k) ? EX[k].way ? ' each way' : ' each side' : '');
}

// --- The plan. 13 blocks of 4 weeks; every fourth week is lighter and ends with a check-in test.
const BLOCKS = [
  ['Groundwork', ['squat', 'row', 'floorpress', 'deadbug'], ['deadlift', 'halo', 'bridge', 'pushup'], ['squat', 'plank']],
  ['Add the lunge', ['squat', 'row', 'floorpress', 'plank'], ['deadlift', 'lunge', 'pushup', 'march'], ['bridge', 'birddog']],
  ['Steady build', ['squat', 'row', 'floorpress', 'sideplank'], ['deadlift', 'halo', 'lunge', 'pushup'], ['squat', 'plank']],
  ['One leg at a time', ['squat', 'row', 'floorpress', 'march'], ['sldl', 'lunge', 'pushup', 'plank'], ['bridge', 'deadbug']],
  ['Learn the clean', ['squat', 'row', 'floorpress', 'plank'], ['clean', 'halo', 'lunge', 'pushup'], ['deadlift', 'birddog']],
  ['Halfway strong', ['squat', 'row', 'floorpress', 'deadbug'], ['clean', 'sldl', 'pushup', 'march'], ['squat', 'plank']],
  ['One-arm power', ['squat', 'row', 'floorpress', 'sideplank'], ['clean', 'halo', 'lunge', 'pushup'], ['bridge', 'deadbug']],
  ['Summer engine', ['squat', 'row', 'floorpress', 'march'], ['clean', 'sldl', 'pushup', 'deadbug'], ['squat', 'plank']],
  ['Slow and strong', ['squat', 'row', 'floorpress', 'plank'], ['deadlift', 'halo', 'lunge', 'pushup'], ['bridge', 'birddog']],
  ['Back to routine', ['squat', 'row', 'floorpress', 'deadbug'], ['clean', 'sldl', 'pushup', 'march'], ['squat', 'plank']],
  ['Control', ['squat', 'row', 'floorpress', 'sideplank'], ['clean', 'halo', 'lunge', 'pushup'], ['bridge', 'deadbug']],
  ['Winter build', ['squat', 'row', 'floorpress', 'march'], ['clean', 'sldl', 'pushup', 'deadbug'], ['squat', 'plank']],
  ['Finish the year', ['squat', 'row', 'floorpress', 'plank'], ['clean', 'halo', 'lunge', 'pushup'], ['deadlift', 'birddog']],
];
const blockOf = w => Math.min(12, Math.floor((w - 1) / 4));
const isLight = w => w % 4 === 0;
const slotKind = (w, slot) => slot === 'C' && isLight(w) ? 'test' : slot;
const SLOT_NAME = { A: 'Strength', B: 'Swing intervals', C: 'Full body and core', test: 'Check-in test' };

const DEFAULTS = { kind: 'settings', days: [1, 3, 5], kg: 14, dbpress: false, avoid: [], off: [], voice: true, beeps: true, remind: true, time: '18:00', skin: 'coral' };

// Swap out anything on the avoid list, or that would repeat a move already in the session.
function resolve(k, st, used) {
  if (!st.avoid.includes(k) && !used.includes(k)) return k;
  const seen = [k], q = [...EX[k].alt];
  while (q.length) {
    const c = q.shift(); if (seen.includes(c)) continue; seen.push(c);
    if (!st.avoid.includes(c) && !used.includes(c)) return c;
    q.push(...EX[c].alt);
  }
  return null;
}

// Replay every counted session to work out today's level for each move. Deleting or editing a session just replays.
function levels(logs, st, today) {
  const L = {}; for (const k in EX) L[k] = 0;
  const cut = f => { for (const k in L) L[k] = f(L[k]); };
  const runs = logs.filter(l => l.kind === 'session' && !l.practice).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || 0) - (b.at || 0));
  let prev = null, kg = null;
  const gap = d => { if (prev) { const g = daysBetween(prev, d); if (g > 10) cut(v => Math.max(0, v - Math.min(4, Math.floor(g / 7)))); } };
  const heavier = n => { if (kg && n > kg) for (const k in L) if (EX[k].bell === 1 || EX[k].load) L[k] = Math.floor(L[k] / 2); kg = n; };
  for (const l of runs) {
    gap(l.date); heavier(l.kg);
    for (const k in l.ex || {}) {
      if (!EX[k] || !l.ex[k].sets) continue;
      const r = l.ex[k].rate || l.rate;
      const d = isLight(l.week) ? { easy: .5, right: 0, hard: -.5 }[r] : { easy: 1, right: .5, hard: -1 }[r];
      L[k] = Math.max(0, Math.min(topRung(k), L[k] + (d || 0)));
    }
    prev = l.date;
  }
  if (today) { gap(today); heavier(st.kg); }
  return L;
}

const TARGET = 1200;                       // 20 minutes
const sumSecs = a => a.reduce((n, s) => n + s.secs, 0);
function setSteps(k, d, extra) {
  const secs = d.secs || Math.round(d.reps * d.sec);
  const base = { type: 'work', ex: k, secs, reps: d.reps || 0, tempo: d.tempo, ...extra };
  return isSide(k) ? [{ ...base, side: 'left' }, { type: 'switch', secs: 5, ex: k }, { ...base, side: 'right' }] : [base];
}

// Build one session: the moves, and a flat list of timed steps for the player.
function buildSession(w, slot, L, st, swaps = {}) {
  const b = BLOCKS[blockOf(w)], light = isLight(w), kind = slotKind(w, slot), used = [], moves = [];
  const pick = k => {
    if (k === 'pushup' && st.dbpress && blockOf(w) % 2) k = 'dbpress';
    let r = resolve(k, st, used); if (!r) return null;
    if (swaps[r] && !used.includes(swaps[r])) r = swaps[r];
    used.push(r); const d = dose(r, L[r] || 0); moves.push({ ex: r, d, lvl: L[r] || 0 }); return r;
  };
  const warm = WARM.map(([fig, name, secs, cue]) => ({ type: 'warm', fig, name, secs, cue }));
  const cool = COOL.map(([fig, name, secs, cue]) => ({ type: 'cool', fig, name, secs, cue }));
  const main = [], budget = TARGET - sumSecs(warm) - sumSecs(cool) - 15;
  const ready = { type: 'rest', secs: 15, note: 'Get your bell ready' };
  // circuit: `rounds` laps of the moves, with the spare time shared out as rest
  const circuit = (ks, rounds, secs) => {
    const sets = [];
    for (let r = 1; r <= rounds; r++) for (const k of ks) sets.push(setSteps(k, dose(k, L[k] || 0), { round: r, rounds }));
    const work = sets.reduce((n, s) => n + sumSecs(s), 0);
    const rest = Math.max(15, Math.min(45, Math.floor((secs - work) / (sets.length - 1))));
    sets.forEach((s, i) => { if (i) main.push({ type: 'rest', secs: rest }); main.push(...s); });
    for (const m of moves) if (ks.includes(m.ex)) m.sets = rounds;
    return rest;
  };
  let rest = 0;
  if (kind === 'test') {
    const tests = [
      { type: 'test', test: 'swings', ex: 'swing', secs: 300, name: 'Swings in 5 minutes', cue: 'Rest whenever you need to. Count your swings.' },
      { type: 'test', test: 'pushups', ex: 'pushup', secs: 60, name: 'Push-ups in 1 minute', cue: 'Clean reps only. Stop with one or two left in you.' },
      { type: 'test', test: 'plank', ex: 'plank', secs: 180, name: 'Plank hold', cue: 'Tap Stop when your hips start to sag.', stop: true },
    ].filter(t => !st.avoid.includes(t.ex));
    tests.forEach((t, i) => { if (i) main.push({ type: 'rest', secs: 100 }); main.push(t); });
  } else if (slot === 'B') {
    const k = pick('swing');
    const oneArm = w >= EX.swing1.since && k === 'swing' && !st.avoid.includes('swing1');
    let d = dose(k || 'swing', L[k] || 0);
    let every = d.every || 60, rounds = light ? 7 : Math.round(600 / every), reps = d.reps, sec = d.sec;
    if (k && !d.every) { reps = Math.min(d.reps, Math.floor(40 / d.sec)); }
    const pair = k === 'swing1' || isSide(k || 'swing');
    let done1 = 0;
    for (let r = 1; k && r <= rounds; r++) {
      const one = oneArm && r % 2 === 0, e = one ? 'swing1' : k, n = one ? Math.max(6, Math.round(reps * .7)) : reps;
      const secs = Math.round(n * sec), side = one ? (r % 4 === 2 ? 'left' : 'right') : pair ? (r % 2 ? 'left' : 'right') : undefined;
      main.push({ type: 'work', ex: e, secs, reps: n, round: r, rounds, side, tempo: d.tempo });
      if (one) done1++;
      main.push({ type: 'rest', secs: every - secs });
    }
    if (k) { moves[0].sets = rounds - done1; moves[0].every = every; if (d.reps !== reps) moves[0].d = { ...d, reps }; }
    if (done1) { used.push('swing1'); moves.push({ ex: 'swing1', d: { reps: Math.max(6, Math.round(reps * .7)) }, lvl: L.swing, sets: done1, every, derived: true }); }
    if (main.length) main.pop(), main.push({ type: 'rest', secs: 40, note: 'Big rest. Two-move finisher next' });
    const ks = b[3].map(pick).filter(Boolean);
    rest = circuit(ks, light ? 1 : 2, budget - sumSecs(main));
  } else {
    const ks = b[slot === 'A' ? 1 : 2].map(pick).filter(Boolean);
    rest = circuit(ks, light ? 2 : 3, budget);
  }
  const steps = [...warm, ready, ...main, { type: 'rest', secs: 10, note: 'Put the bell down. Cool-down next' }, ...cool];
  // give each rest a preview of what follows
  steps.forEach((s, i) => { s.i = i; });
  return { week: w, slot, kind, light, title: SLOT_NAME[kind], block: b[0], moves, steps, rest, secs: sumSecs(steps) };
}

const kgFor = (k, kg) => EX[k].bell === 'db' ? 10 : EX[k].bell * kg;
// Turn the steps you completed into log numbers.
function tally(session, doneIdx, kg) {
  const ex = {}; let vol = 0, swings = 0;
  for (const i of doneIdx) {
    const s = session.steps[i]; if (!s || s.type !== 'work') continue;
    const e = ex[s.ex] ||= { sets: 0, reps: s.reps, secs: s.reps ? 0 : s.secs };
    e.sets += s.side && isSide(s.ex) ? .5 : 1;
    vol += s.reps * kgFor(s.ex, kg); if (EX[s.ex].type === 'swing') swings += s.reps;
  }
  return { ex, vol: Math.round(vol), swings };
}

// Weeks in a row with at least two sessions. A week off neither breaks nor adds; the current week only counts once earned.
function streak(logs, st, today) {
  const n = {}; for (const l of logs) if (l.kind === 'session' && !l.practice) { const w = weekOf(l.date); n[w] = (n[w] || 0) + 1; }
  const now = weekOf(today), ok = w => (n[w] || 0) >= 2;
  let cur = 0, best = 0, run = 0;
  for (let w = 1; w <= Math.max(now, 1); w++) {
    if (ok(w)) run++; else if (st.off.includes(w) || w === now) ; else run = 0;
    best = Math.max(best, run);
  }
  cur = run; return { cur, best };
}
// Badges: [id, family, mark on the medal, name, how, measure, target]. Everything is worked out from the saved sessions.
const BADGES = [
  ['w2', 'streak', '2', 'Off the mark', 'Two weeks in a row with two or more sessions.', 'best', 2],
  ['w4', 'streak', '4', 'Four-week streak', 'Keep it going for four weeks.', 'best', 4],
  ['w8', 'streak', '8', 'Eight-week streak', 'Keep it going for eight weeks.', 'best', 8],
  ['w12', 'streak', '12', 'Twelve-week streak', 'Keep it going for twelve weeks.', 'best', 12],
  ['w26', 'streak', '26', 'Half-year streak', 'Keep it going for 26 weeks.', 'best', 26],
  ['w52', 'streak', '52', 'All-year streak', 'Every week of 2027.', 'best', 52],
  ['s1', 'total', '1', 'First session', 'Finish your first session.', 'sessions', 1],
  ['s10', 'total', '10', 'Ten sessions', 'Finish 10 sessions.', 'sessions', 10],
  ['s50', 'total', '50', 'Fifty sessions', 'Finish 50 sessions.', 'sessions', 50],
  ['s100', 'total', '100', 'One hundred sessions', 'Finish 100 sessions.', 'sessions', 100],
  ['s156', 'total', '156', 'The full plan', 'Finish 156 sessions, a whole year of three a week.', 'sessions', 156],
  ['full1', 'extra', '3/3', 'Full week', 'Do all three sessions in one week.', 'full', 1],
  ['full10', 'extra', '×10', 'Ten full weeks', 'Do all three sessions in ten different weeks.', 'full', 10],
  ['kg10', 'total', '10t', 'Ten tonnes', 'Lift 10,000 kg in total.', 'kg', 10000],
  ['kg100', 'total', '100t', 'One hundred tonnes', 'Lift 100,000 kg in total.', 'kg', 100000],
  ['kg200', 'total', '200t', 'Two hundred tonnes', 'Lift 200,000 kg in total.', 'kg', 200000],
  ['sw1', 'total', '1k', 'One thousand swings', 'Do 1,000 swings in total.', 'swings', 1000],
  ['sw5', 'total', '5k', 'Five thousand swings', 'Do 5,000 swings in total.', 'swings', 5000],
  ['test1', 'extra', 'tick', 'First check-in', 'Finish your first check-in test.', 'tests', 1],
  ['pb', 'extra', 'up', 'Personal best', 'Beat your first result in any check-in test.', 'pb', 1],
  ['back', 'extra', 'back', 'Comeback', 'Train again after two weeks or more away.', 'back', 1],
];
// Walk through the sessions in date order, noting the day each badge was first earned.
function badges(logs, st) {
  const runs = logs.filter(l => l.kind === 'session').sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || 0) - (b.at || 0));
  const v = { best: 0, sessions: 0, full: 0, kg: 0, swings: 0, tests: 0, pb: 0, back: 0 }, got = {}, wk = {}, first = {}; let prev = null;
  runs.forEach((l, i) => {
    v.sessions++; v.kg += l.vol || 0; v.swings += l.swings || 0;
    if (!l.practice) {
      const w = weekOf(l.date); (wk[w] ||= new Set()).add(l.slot); v.full = Object.values(wk).filter(x => x.size === 3).length;
      v.best = streak(runs.slice(0, i + 1), st, l.date).best;
      if (prev && daysBetween(prev, l.date) >= 14) v.back = 1; prev = l.date;
    }
    if (l.bench && Object.keys(l.bench).length) { v.tests++; for (const k in l.bench) if (first[k] === undefined) first[k] = l.bench[k]; else if (l.bench[k] > first[k]) v.pb = 1; }
    for (const b of BADGES) if (!got[b[0]] && v[b[5]] >= b[6]) got[b[0]] = l.date;
  });
  return { v, got, all: BADGES.map(b => ({ id: b[0], fam: b[1], mark: b[2], name: b[3], how: b[4], now: Math.min(b[6], v[b[5]]), of: b[6], date: got[b[0]] || null })) };
}

// Planned sessions still to do from today, for reminders. Skips done sessions, weeks off, and today once you've trained.
function upcoming(logs, st, today, days = 60) {
  const out = [], did = logs.some(l => l.kind === 'session' && l.date === today && !l.practice);
  for (let n = 0; n <= days; n++) {
    const d = addDays(today, n), w = weekOf(d), i = st.days.indexOf(day(d).getDay());
    if (i < 0 || w < 1 || w > WEEKS || st.off.includes(w) || (n === 0 && did)) continue;
    const slot = 'ABC'[i]; if (logs.some(l => l.kind === 'session' && !l.practice && l.week === w && l.slot === slot && l.date >= weekStart(w))) continue;
    out.push({ d, t: SLOT_NAME[slotKind(w, slot)] });
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = { START, WEEKS, EX, BLOCKS, DEFAULTS, levels, buildSession, tally, streak, addDays, weekOf, weekStart, iso, day, dose, topRung, isLight, daysBetween, rung, doseText, slotKind, isSide, LADDER, badges, BADGES, upcoming };
