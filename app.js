{
const $ = id => document.getElementById(id), view = $('view'), sheet = $('sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const now = () => iso(new Date()), fmt = (s, o = { weekday: 'short', day: 'numeric', month: 'short' }) => day(s).toLocaleDateString('en-GB', o);
const num = n => Math.round(n).toLocaleString('en-GB'), DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const mmss = s => Math.floor(s / 60) + ':' + pad(Math.max(0, s) % 60), pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const ic = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const hosted = !window.claude && /^http/.test(location.protocol);   // true on GitHub Pages, false inside Claude
let deferred = null, waiting = null;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- Saved data: a copy on this phone, synced to a private store in the Claude account ---------- */
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const DB = Object.assign({ docs: {}, pend: {}, patch: {} }, ls.get('kb27'));
let col = null, ready = false, sync = 'wait', pushing = false;
const keep = () => ls.set('kb27', DB);
const logs = () => Object.values(DB.docs).filter(d => d.kind === 'session');
const bodies = () => Object.values(DB.docs).filter(d => d.kind === 'body').sort((a, b) => a.date < b.date ? -1 : 1);
const st = () => ({ ...DEFAULTS, ...DB.docs.settings });
function put(id, doc) { DB.docs[id] = doc; DB.pend[id] = 'set'; keep(); push(); }
function drop(id) { delete DB.docs[id]; DB.pend[id] = 'del'; keep(); push(); }
function setSt(p) { Object.assign(DB.patch, p); put('settings', { ...st(), ...p }); }
async function push() {
  if (!ready || pushing) return; pushing = true;
  let fails = 0;
  for (let ids; (ids = Object.keys(DB.pend)).length && fails < 2;) {
    const id = ids[0], op = DB.pend[id], body = DB.docs[id];
    try {
      if (op === 'del') await col.doc(id).delete(); else await col.doc(id).set(JSON.parse(JSON.stringify(body)));
      if (DB.pend[id] === op && DB.docs[id] === body) { delete DB.pend[id]; if (id === 'settings') DB.patch = {}; }
      sync = 'ok'; fails = 0;
    } catch { fails++; sync = 'error'; await new Promise(r => setTimeout(r, 1500)); }
    keep();
  }
  pushing = false;
  if (sync === 'error') setTimeout(push, 60000);
}
async function connect() {
  const c = window.claude; if (!c?.use) { sync = 'local'; return; }
  try {
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]), id = await user?.id?.();
    if (!db || !id) { sync = 'local'; return; }
    col = db.collection('data/users/' + id);
    const late = setTimeout(() => { if (!ready) sync = 'error'; }, 10000);
    col.limit(1000).onSnapshot(snap => {
      const got = {}; snap.docs.forEach(d => { got[d.id] = d.data(); });
      if (!snap.metadata.fromCache) {
        clearTimeout(late); if (sync !== 'ok') sync = 'ok';
        for (const k in DB.docs) if (!got[k] && !DB.pend[k]) delete DB.docs[k];
      }
      for (const k in got) if (!DB.pend[k]) DB.docs[k] = { ...got[k] };
        else if (k === 'settings' && !ready) DB.docs[k] = { ...got[k], ...DB.patch };
      keep();
      if (!snap.metadata.fromCache && !ready) { ready = true; push(); }
      refresh();
    }, () => { clearTimeout(late); ready = false; sync = 'error'; });
  } catch { sync = 'error'; }
}
const syncText = () => ({ ok: 'Saved to your Claude account and on this phone.', wait: 'Connecting to your Claude account…', error: 'Saved on this phone. It will sync to your Claude account when the connection is back.', local: hosted ? 'Saved on this phone only. Clearing your browser data would remove it, so save a backup now and then.' : 'Saved on this phone only. Sign in to Claude to keep it in your account, or save a backup.' })[sync];

/* ---------- Sound and voice ---------- */
let sayT = 0, ac = null, tts = null, lock = null, lockBad = false;
function beep(f = 880, ms = 130, v = .5, wait = 0) {
  if (!st().beeps) return;
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + wait; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + ms / 1000); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + ms / 1000); } catch {}
}
// Time's up: three quick high bleeps, unlike the low countdown pips and the long start tone.
const timeUp = () => { [0, .2, .4].forEach(w => beep(1568, 150, .9, w)); buzz([120, 80, 120, 80, 120]); };
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
function hush() { clearTimeout(sayT); try { window.speechSynthesis?.cancel(); } catch {} try { tts?.stop(); } catch {} }
function say(text) {
  if (!st().voice) return;
  const sy = window.speechSynthesis, vs = sy?.getVoices?.() || [];
  if (vs.length) { try { sy.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = vs.find(v => /en.GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || vs[0]; u.lang = 'en-GB'; sy.speak(u); return; } catch {} }
  if (tts) Promise.resolve(tts.speak(text, { language: 'en' })).catch(() => {});
}
try { window.speechSynthesis?.getVoices(); } catch {}
async function awake(on) {
  try { if (on) { lock = await navigator.wakeLock.request('screen'); lockBad = false; } else { await lock?.release(); lock = null; } } catch { if (on) lockBad = true; }
}

/* ---------- Working out today ---------- */
let tab = 'today', pick = null, swaps = {}, draft = {};
const planWeek = () => Math.max(1, Math.min(WEEKS, weekOf(now())));
const slotDay = (w, i) => addDays(weekStart(w), (st().days[i] + 6) % 7);
const doneIn = w => { const m = {}; logs().forEach(l => { if (!l.practice && l.week === w && l.date >= weekStart(w)) m[l.slot] = l; }); return m; };
function nextSlot(w) {
  const d = doneIn(w), left = ['A', 'B', 'C'].filter(s => !d[s]);
  return left.find(s => slotDay(w, 'ABC'.indexOf(s)) === now()) || left[0] || null;
}
const cur = (w = planWeek(), slot = pick || nextSlot(w) || 'A') => buildSession(w, slot, levels(logs(), st(), now()), st(), swaps);
const doseLine = m => `${m.sets} × ${doseText(m.ex, m.d)}${m.every ? `, every ${m.every} s` : ''}${m.d.tempo ? '. ' + m.d.tempo : ''}`;

/* ---------- Badges: kettlebell-shaped medals ---------- */
const MARK = { tick: 'M38 63l9 9 16-18', up: 'M50 76V52M39 62l11-11 11 11', back: 'M63 73a15 15 0 1 0-24-6M36 56l3 12 12-3' };
function medal(b) {
  const g = !!b.date, C = { streak: ['var(--main)', 'var(--on)'], total: ['var(--deep)', '#fff'], extra: ['#ffc24b', '#2b1238'] }[b.fam], n = b.mark.length;
  return `<svg class="medal" viewBox="0 0 100 104" aria-hidden="true"${g ? '' : ' style="opacity:.55"'}><path d="M33 40C16-4 84-4 67 40" fill="none" stroke="${g ? '#e39a1c' : 'var(--mute)'}" stroke-width="${g ? 10 : 5}" stroke-linecap="round"/><circle cx="50" cy="64" r="36" fill="${g ? C[0] : 'var(--soft)'}" stroke="${g ? '#e39a1c' : 'var(--mute)'}" stroke-width="4"/>` +
    (g ? '<path d="M24 60a27 27 0 0 1 17-21" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/>' : '') +
    (MARK[b.mark] ? `<path d="${MARK[b.mark]}" fill="none" stroke="${g ? C[1] : 'var(--ink)'}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` : `<text x="50" y="${n > 3 ? 73 : 76}" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="${[0, 38, 38, 30, 25][n]}" fill="${g ? C[1] : 'var(--ink)'}">${b.mark}</text>`) + '</svg>';
}
const byClose = a => a.filter(b => !b.date).sort((x, y) => y.now / y.of - x.now / x.of);
const closest = b => `<span class="meter" style="display:block"><i style="width:${b.now / b.of * 100}%"></i></span><span class="mute" style="font-size:14px">${num(b.now)} of ${num(b.of)}</span>`;
function cabinet() {
  const B = badges(logs(), st()).all, got = B.filter(b => b.date).sort((a, b) => a.date < b.date ? 1 : -1), card = b => `<li>${medal(b)}<b>${b.name}</b><span class="mute">${b.how}</span>${b.date ? `<b class="earned">Earned ${fmt(b.date, { day: 'numeric', month: 'short' })}</b>` : closest(b)}</li>`;
  openSheet(`${shead('Badge cabinet')}${got.length ? `<h3 style="margin-top:10px">Earned, ${got.length} of ${B.length}</h3><ul class="cab">${got.map(card).join('')}</ul>` : ''}<h3 style="margin-top:18px">${got.length ? 'Still to earn' : 'Badges to earn'}, closest first</h3><ul class="cab">${byClose(B).map(card).join('')}</ul>`);
}

/* ---------- Reminders ---------- */
const installed = matchMedia('(display-mode: standalone)').matches;
let remCap = !hosted ? 'claude' : !installed ? 'browser' : 'none';
const perm = () => window.Notification ? Notification.permission : 'denied';
function remText() {
  if (remCap !== 'ok') return { claude: "Notifications can't come from inside Claude. They work in the installed GitHub version. The calendar button works here too.", browser: 'Notifications work once the app is installed on your phone.', none: "This device doesn't let the app send notifications by itself. Use the calendar button instead." }[remCap];
  return !st().remind ? 'Reminders are off.' : perm() === 'granted' ? 'Reminders are on.' : perm() === 'denied' ? "Your phone is blocking notifications for this app. Turn them on in the phone's settings." : 'Your phone needs to give permission first.';
}
const canAsk = () => remCap === 'ok' && st().remind && perm() === 'default';
async function remSync() {   // leave the offline worker a note of what is planned; it decides when to remind
  if (!hosted || !('serviceWorker' in navigator)) return;
  try {
    const g = await navigator.serviceWorker.ready;
    if (installed && window.Notification && g.periodicSync) remCap = 'ok';
    if (remCap !== 'ok') return;
    const c = await caches.open('kb27remind'), old = await c.match('./remind-state').then(x => x?.json()).catch(() => null), last = logs().filter(l => !l.practice).map(l => l.date).sort().at(-1) || null;
    await c.put('./remind-state', new Response(JSON.stringify({ on: st().remind, plan: upcoming(logs(), st(), now()), last, sent: old?.sent || null, nudged: old?.nudged || null })));
    if (st().remind && perm() === 'granted') await g.periodicSync.register('kb27-remind', { minInterval: 6 * 36e5 }); else await g.periodicSync.unregister('kb27-remind');
    if (!document.hidden) (await g.getNotifications({ tag: 'kb27-remind' })).forEach(n => n.close());
  } catch {}
}
function calLink() {
  const S = st(), t = S.time.replace(':', ''), base = now() > START ? now() : START; let d = base; while (!S.days.includes(day(d).getDay())) d = addDays(d, 1);
  const [h, m] = S.time.split(':').map(Number), e = h * 60 + m + 25, ed = e >= 1440 ? addDays(d, 1) : d, z = x => x.replace(/-/g, '');
  const q = { action: 'TEMPLATE', text: 'Kettlebell session', details: 'About 20 minutes. Open Kettlebell 2027 for today\'s moves.', dates: `${z(d)}T${t}00/${z(ed)}T${pad(Math.floor(e / 60) % 24)}${pad(e % 60)}00`, ctz: 'Europe/London', recur: `RRULE:FREQ=WEEKLY;BYDAY=${S.days.map(x => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][x]).join(',')};UNTIL=20280102T235959Z` };
  return 'https://calendar.google.com/calendar/render?' + Object.entries(q).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
}

/* ---------- Screens ---------- */
const TABS = [['today', 'Today', 'M4 11l8-7 8 7v9H4z'], ['year', 'Year', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'], ['progress', 'Progress', 'M4 20V11M10 20V5M16 20v-7M21 20H3'], ['moves', 'Moves', 'M8 9C5 3 19 3 16 9M12 8a6.5 6.5 0 1 0 .01 0']];
const gear = `<button class="icon" data-act="settings" aria-label="Settings">${ic('M4 7h9M19 7h1M4 17h1M11 17h9M16 7m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M8 17m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0')}</button>`;
const drawTabs = () => { $('tabs').innerHTML = TABS.map(([k, n, p]) => `<button data-act="tab" data-k="${k}" ${k === tab ? 'aria-current="page"' : ''}>${ic(p)}${n}</button>`).join(''); };

function today() {
  const t = now(), w = planWeek(), before = t < START, done = doneIn(w), S = st(), off = !before && S.off.includes(w), s = cur(w), over = weekOf(t) > WEEKS;
  const all = !before && Object.keys(done).length === 3, i = 'ABC'.indexOf(s.slot), d = slotDay(w, i), togo = daysBetween(t, START);
  const res = ls.get('kb27run'), canRes = res && Date.now() - res.at < 4 * 36e5;
  const when = before ? `Your year starts ${fmt(START, { weekday: 'long', day: 'numeric', month: 'long' })}, ${togo === 1 ? 'tomorrow' : 'in ' + togo + ' days'}` : over ? '2027 is done. Keep going as long as you like' :
    off ? 'Week off. Rest up, your streak is safe' : done[s.slot] ? 'Already done this week' : d === t ? "Today's session" : all ? 'Week complete' : d < t ? `Planned for ${fmt(d, { weekday: 'long' })}. Still time to do it` : `Next session: ${fmt(d, { weekday: 'long' })}`;
  const sk = streak(logs(), S, t).cur;
  const label = canRes ? '' : before ? 'Do a practice session' : done[s.slot] ? 'Do it again' : 'Start session';
  const moves = s.kind === 'test' ? s.steps.filter(x => x.type === 'test').map(x => ({ ex: x.ex, line: x.cue, name: x.name })) : s.moves.map(m => ({ ex: m.ex, line: doseLine(m), name: EX[m.ex].name, swap: !m.derived }));
  const lvNow = levels(logs(), S, t), top = ['swing', 'squat', 'deadlift', 'row'].filter(k => lvNow[k] >= topRung(k) - .01);
  view.innerHTML = `<div class="hero"><div class="wrap"><div class="bar"><span>${before ? 'Kettlebell 2027' : `Week ${w} of 52`}</span>${sk ? `<button class="flame" data-act="cabinet">${ic('M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 2-5 0 2 1 3 2 3 1-3 0-6 2-9')}${sk}-week streak</button>` : ''}${gear}</div>${figureSvg(moves[0].ex, EX[moves[0].ex].name)}</div></div>
  <div class="floor"><div class="wrap"><p class="mute">${when}</p><h1>${s.title}</h1><p>About ${Math.round(s.secs / 60)} minutes. ${s.light ? 'Lighter week, so fewer sets' : esc(s.block)}.</p>
  ${canRes ? `<button class="go" data-act="continue">Continue where you left off</button><button class="link" style="color:inherit;width:100%;margin:6px 0 0" data-act="forget">Start again instead</button>` : `<button class="go" data-act="start">${label}</button>`}</div></div>
  <div class="wrap"><section><h2>${before ? 'Your first week' : 'This week'}</h2><div class="days">${['A', 'B', 'C'].map((x, j) => `<button class="day" data-act="pick" data-k="${x}" aria-pressed="${x === s.slot}"><small>${fmt(slotDay(w, j), { weekday: 'short', day: 'numeric', month: 'short' })}</small><b>${SLOT_NAME[slotKind(w, x)]}</b><small>${!before && done[x] ? 'Done' : slotDay(w, j) < t && !before ? 'To do' : 'Planned'}</small></button>`).join('')}</div><p class="mute" style="margin-top:8px">Any order, any day. Tap one to see it.</p></section>
  <section><h2>${s.kind === 'test' ? "What you'll measure" : 'In this session'}</h2><ul class="list">${moves.map(m => `<li><button class="mv" data-act="move" data-k="${m.ex}"><span class="tile">${figureSvg(m.ex, '', false)}</span><span class="grow"><b>${m.name}</b><span class="mute">${m.line}</span></span></button>${m.swap ? `<button class="link" data-act="swap" data-k="${m.ex}" aria-label="Swap ${m.name}">Swap</button>` : ''}</li>`).join('')}</ul>
  <p class="mute" style="margin-top:10px">Plus a short warm-up and cool-down.${s.rest ? ` ${s.slot === 'B' ? `Then ${s.rest} s rests in the finisher.` : `Rests are ${s.rest} s.`}` : ''}</p></section>
  ${canAsk() ? `<section class="note"><h3>Want a nudge on training days?</h3><p>One notification on the day if you haven't trained yet. Your phone will ask if that's OK.</p><div class="btns" style="margin-top:10px"><button class="btn fill" data-act="remask">Allow reminders</button><button class="btn" data-act="remno">No thanks</button></div></section>` : ''}
  ${deferred ? `<section class="note"><h3>Install the app</h3><p>Puts it on your home screen, full screen and ready to use without signal.</p><button class="btn fill" style="margin-top:10px" data-act="install">Install</button></section>` : ''}
  ${top.length ? `<section class="note"><h3>You may be outgrowing ${S.kg} kg</h3><p>You've reached the top of the plan for ${top.map(k => EX[k].name.toLowerCase()).join(' and ')}. A 16 or 18 kg bell for those moves is a sensible next step. If you change bell, update it in Settings and the reps will ease back.</p></section>` : ''}</div>`;
}

function year() {
  const t = now(), nw = weekOf(t), S = st(), k = streak(logs(), S, t);
  view.innerHTML = `<div class="wrap head"><div class="top2"><h1>Your 2027</h1>${gear}</div><p class="mute" style="margin:8px 0 14px">${k.cur ? `${pl(k.cur, 'week')} in a row. Two sessions keep a week alive.` : 'Three sessions a week. Two are enough to keep your streak.'}</p>
  <div class="key mute"><span class="dots"><i class="d"></i>Done</span><span class="dots"><i></i>To do</span><span class="dots"><i class="m"></i>Missed</span></div>
  ${BLOCKS.map((b, i) => `<div class="blk"><div><b>${b[0]}</b><span class="mute" style="font-size:14px">${fmt(weekStart(i * 4 + 1), { day: 'numeric', month: 'short' })} to ${fmt(addDays(weekStart(i * 4 + 4), 6), { day: 'numeric', month: 'short' })}</span></div><div class="wks">${[1, 2, 3, 4].map(j => { const w = i * 4 + j, d = doneIn(w); return `<button class="wk ${w === nw ? 'now' : ''} ${S.off.includes(w) ? 'off' : ''}" data-act="week" data-k="${w}" aria-label="Week ${w}, ${Object.keys(d).length} of 3 done${S.off.includes(w) ? ', week off' : ''}">${S.off.includes(w) ? 'Off' : w}<span class="dots">${['A', 'B', 'C'].map(s => `<i class="${d[s] ? 'd' : w < nw ? 'm' : ''}"></i>`).join('')}</span></button>`; }).join('')}</div></div>`).join('')}
  <p class="mute" style="margin-top:14px">Every fourth week is lighter and ends with a check-in test.</p></div>`;
}
function weekSheet(w) {
  const S = st(), d = doneIn(w), L = levels(logs(), S, now()), off = S.off.includes(w), future = w > planWeek();
  openSheet(`${shead(`Week ${w}`)}<p class="mute">${fmt(weekStart(w), { day: 'numeric', month: 'long' })} to ${fmt(addDays(weekStart(w), 6), { day: 'numeric', month: 'long' })}. ${isLight(w) ? 'Lighter week.' : ''}</p>
  <ul class="list">${['A', 'B', 'C'].map((s, i) => { const b = buildSession(w, s, L, S); return `<li><div class="grow"><h3>${b.title}</h3><p class="mute">${d[s] ? `Done ${fmt(d[s].date)}` : fmt(slotDay(w, i))}</p><p>${b.kind === 'test' ? 'Swings, push-ups and plank' : b.moves.map(m => EX[m.ex].name).join(', ')}</p></div></li>`; }).join('')}</ul>
  ${future ? '<p class="mute" style="margin:10px 0">Reps are set nearer the time, from how your sessions go.</p>' : ''}
  ${w >= weekOf(now()) || off ? `<button class="btn" style="margin-top:12px" data-act="off" data-k="${w}">${off ? 'Put this week back' : 'Take this week off'}</button><p class="mute" style="margin-top:8px">For holidays or illness. A week off doesn't break your streak.</p>` : ''}`);
}

const line = (v, unit) => { if (v.length < 2) return `<p class="mute">${v.length ? 'The line appears after your second entry.' : ''}</p>`; const a = Math.min(...v), b = Math.max(...v), r = b - a || 1; return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="From ${v[0]} to ${v.at(-1)} ${unit}"><polyline points="${v.map((y, i) => `${(i / (v.length - 1) * 100).toFixed(1)},${(36 - (y - a) / r * 32).toFixed(1)}`).join(' ')}"/></svg>`; };
const change = v => { const d = Math.round((v.at(-1) - v[0]) * 10) / 10; return v.length > 1 ? (d ? `${d > 0 ? '+' : '−'}${Math.abs(d)} since first` : 'Same as first') : 'First result'; };
function progress() {
  const S = st(), t = now(), all = logs().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at), k = streak(all, S, t), nw = Math.max(1, Math.min(52, weekOf(t))), span = Math.max(12, nw);
  const wk = Array(span + 1).fill(0); all.forEach(l => { const w = weekOf(l.date); if (w > 0 && w <= span) wk[w] += l.vol || 0; }); const mx = Math.max(...wk, 1);
  const tests = all.filter(l => l.bench).reverse(), bs = bodies(), L = levels(all, S, t);
  const T = [['swings', 'Swings in 5 min', 'swings'], ['pushups', 'Push-ups in 1 min', 'push-ups'], ['plank', 'Plank hold', 'seconds']];
  view.innerHTML = `<div class="wrap head"><div class="top2"><h1>Progress</h1>${gear}</div></div>
  <div class="stats"><div><span class="num">${k.cur}</span>week streak${k.best > k.cur ? `, best ${k.best}` : ''}</div><div><span class="num">${all.length}</span>session${all.length === 1 ? '' : 's'} done</div><div><span class="num">${num(all.reduce((n, l) => n + (l.vol || 0), 0))}</span>kg lifted</div><div><span class="num">${num(all.reduce((n, l) => n + (l.swings || 0), 0))}</span>swings</div></div>
  <div class="wrap"><p class="mute" style="margin-top:8px;font-size:14px">Estimate: planned reps × bell weight for every set you finish. Push-ups, planks, marches and halos don't count towards kg.</p>
  <section><h2>Badges</h2>${(() => { const B = badges(all, S).all, got = B.filter(b => b.date).sort((a, b) => a.date < b.date ? 1 : -1), nx = byClose(B)[0]; return `${got.length ? `<div class="shelf">${got.slice(0, 4).map(b => `<span>${medal(b)}<span>${b.name}</span></span>`).join('')}</div>` : ''}${nx ? `<div class="next">${medal(nx)}<div class="grow"><b>Next: ${nx.name}</b>${closest(nx)}</div></div>` : ''}<button class="btn" style="margin-top:12px" data-act="cabinet">Badge cabinet, ${got.length} of ${B.length}</button>`; })()}</section>
  <section><h2>Kilograms lifted each week</h2>${wk.some(v => v > 0) ? `<div class="bars" role="img" aria-label="Kilograms lifted by week, most ${num(mx)} kg">${wk.slice(1).map(v => `<i class="${v ? '' : 'z'}" style="height:${v / mx * 100}%"></i>`).join('')}</div><div class="axis"><span>Week 1</span><span>Best week ${num(mx)} kg</span><span>Week ${span}</span></div>` : '<p class="note">Your first session of 2027 puts the first bar here.</p>'}</section>
  <section><h2>Check-in tests</h2>${tests.length ? T.map(([f, n, u]) => { const v = tests.map(l => l.bench[f]).filter(x => x > 0); return v.length ? `<div class="mini"><div><span class="num">${v.at(-1)}</span><br><span class="mute">${change(v)}</span></div><div><b>${n}</b>${line(v, u)}</div></div>` : ''; }).join('') : `<p class="note">The first one is in week 4, on ${fmt(slotDay(4, 2), { day: 'numeric', month: 'long' })}. After that you repeat it every four weeks.</p>`}</section>
  <section><h2>Weight and waist</h2><p class="mute" style="margin-bottom:10px">Optional. Once a week, at the same time of day, is plenty.</p>
  ${[['kg', 'Weight, kg'], ['cm', 'Waist, cm']].map(([f, n]) => { const v = bs.map(b => b[f]).filter(Boolean); return v.length ? `<div class="mini"><div><span class="num">${v.at(-1)}</span><br><span class="mute">${change(v)}</span></div><div><b>${n}</b>${line(v, '')}</div></div>` : ''; }).join('')}
  <div class="form" style="margin-top:12px"><label>Weight, kg<input id="bkg" type="number" inputmode="decimal" step="0.1" min="30" max="300" value="${esc(draft.bkg)}"></label><label>Waist, cm<input id="bcm" type="number" inputmode="decimal" step="0.5" min="40" max="250" value="${esc(draft.bcm)}"></label></div><p id="berr" role="alert" style="color:var(--acc)"></p><div class="btns" style="margin-top:12px"><button class="btn fill" data-act="body">Save for today</button>${bs.length ? '<button class="btn" data-act="bodylog">Past entries</button>' : ''}</div></section>
  <section><h2>Where each move is now</h2><ul class="list">${Object.keys(EX).filter(m => all.some(l => l.ex?.[m]?.sets) && m !== 'swing1').map(m => `<li><div class="grow"><b>${EX[m].name}</b><span class="mute" style="float:right">${doseText(m, dose(m, L[m]))}</span><div class="meter"><i style="width:${(L[m] / topRung(m) * 100).toFixed(0)}%"></i></div>${dose(m, L[m]).tempo ? `<span class="mute" style="font-size:14px">${dose(m, L[m]).tempo}</span>` : ''}</div></li>`).join('') || '<li class="mute">Each move you train appears here with its current reps.</li>'}</ul></section>
  <section><h2>Past sessions</h2><ul class="list">${all.slice(0, draft.more ? 999 : 8).map(l => `<li><button class="mv" data-act="log" data-k="${esc(l.id)}"><span class="grow"><b>${esc(l.title)}</b><span class="mute">${fmt(l.date)}${l.practice ? ', practice' : ''}${l.vol ? `, ${num(l.vol)} kg` : ''}</span></span><span class="link">Open</span></button></li>`).join('') || '<li class="mute">Nothing yet.</li>'}</ul>${all.length > 8 && !draft.more ? '<button class="btn" style="margin-top:12px" data-act="more">Show all</button>' : ''}</section></div>`;
}

function movesTab() {
  const g = {}; for (const k in EX) (g[EX[k].group] ||= []).push(k);
  view.innerHTML = `<div class="wrap head"><div class="top2"><h1>Moves</h1>${gear}</div><p class="mute" style="margin-top:6px">Tap a move to watch it and read the key points. None of them press the 14 kg bell overhead.</p>${Object.entries(g).map(([n, ks]) => `<section><h2>${n}</h2><div class="lib">${ks.map(k => `<button data-act="move" data-k="${k}"><span class="tile" style="display:block">${figureSvg(k, '', false)}</span><b>${EX[k].name}</b>${EX[k].since > 1 ? `<span class="mute" style="font-size:14px">Joins in week ${EX[k].since}</span>` : ''}</button>`).join('')}</div></section>`).join('')}</div>`;
}
function moveSheet(k) {
  const e = EX[k], a = st().avoid.includes(k);
  openSheet(`${shead(e.name)}<div class="tile">${figureSvg(k, e.name + ' demo')}</div><h3>How to do it</h3><ul>${e.cues.map(c => `<li>${c}</li>`).join('')}</ul><h3>Watch out for</h3><p>${e.avoid}.</p><h3 style="margin-top:12px">Instead of this</h3><p>${e.alt.map(x => EX[x].name).join(' or ')}.</p><button class="btn" style="margin-top:16px" data-act="avoid" data-k="${k}">${a ? 'Allow this move again' : "Don't give me this move"}</button>`);
}

const SKINS = [['sky', 'Sky', '#9dbfe0', '#14263d'], ['sage', 'Sage', '#b1cba8', '#1b3127'], ['sand', 'Sand', '#e6d2ad', '#3a2a20'], ['lilac', 'Lilac', '#c8b8e6', '#2a1f47'], ['stone', 'Stone', '#cdd2d8', '#20262d'], ['midnight', 'Midnight', '#34507d', '#0e1727'], ['coral', 'Coral', '#ff5c39', '#2b1238']];
function paintSkin() {
  const k = SKINS.find(x => x[0] === st().skin) || SKINS.at(-1), e = document.documentElement;
  if (k[0] === 'coral') delete e.dataset.skin; else e.dataset.skin = k[0];
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', k[2]);
}

/* ---------- Sheets ---------- */
let sheetFn = null;
const shead = t => `<div class="top2"><h2>${t}</h2><button class="icon" data-act="close" aria-label="Close">${ic('M6 6l12 12M18 6L6 18')}</button></div>`;
function openSheet(html) { $('sheetBody').innerHTML = html; if (!sheet.open) { sheet.showModal(); sheet.scrollTop = 0; } }
const sw = (k, on, l) => `<button class="sw" role="switch" aria-checked="${on}" aria-label="${l}" data-act="toggle" data-k="${k}"></button>`;
function settings() {
  const S = st();
  openSheet(`${shead('Settings')}
  <section style="margin-top:14px"><h3>Colours</h3><div class="skins" role="radiogroup" aria-label="Colours">${SKINS.map(([k, n, a, b]) => `<button class="skin" role="radio" data-act="skin" data-k="${k}" aria-checked="${S.skin === k}"><i style="background:${a}"></i><i style="background:${b}"></i><span>${n}</span></button>`).join('')}</div></section>
  <section><h3>Training days</h3><p class="mute" id="dayMsg">Pick three.</p><div class="chips" style="margin-top:8px">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="chip" data-act="day" data-k="${d}" aria-pressed="${(draft.days || S.days).includes(d)}">${DAYS[d]}</button>`).join('')}</div></section>
  <section><label>Bell weight, kg<input id="kg" type="number" inputmode="decimal" min="4" max="48" step="0.5" value="${S.kg}"></label></section>
  <div class="row" style="margin-top:12px"><div><b>Seated dumbbell press</b><p class="mute">Swaps some push-ups for your two 5 kg dumbbells. Only if your ceiling allows it.</p></div>${sw('dbpress', S.dbpress, 'Seated dumbbell press')}</div>
  <div class="row"><div><b>Voice cues</b><p class="mute">Uses your phone's voice, or Claude's if it has none.</p><button class="link" style="padding:0" data-act="voicetest">Test the voice</button></div>${sw('voice', S.voice, 'Voice cues')}</div>
  <div class="row"><div><b>Beeps</b><p class="mute">A three-second countdown, a long tone to start and three quick bleeps when time is up.</p><button class="link" style="padding:0" data-act="beeptest">Hear the time's-up bleep</button></div>${sw('beeps', S.beeps, 'Beeps')}</div>
  <section><h3>Reminders</h3><div class="row"><div><b>Training-day nudge</b><p class="mute">On a training day, one notification between 8 am and 9 pm if you haven't trained yet. If you go more than four days without a session, one more, and then it waits until you're back. Android picks the exact moment, so it can be late or skip a day.</p><p id="remst" style="margin-top:4px">${remText()}</p>${canAsk() ? '<button class="btn" style="margin-top:8px" data-act="remask">Allow reminders</button>' : ''}</div>${remCap === 'ok' ? sw('remind', S.remind, 'Training-day nudge') : ''}</div>
  <div style="padding-top:12px"><b>At an exact time</b><p class="mute">Adds a repeating entry to Google Calendar on your three training days until the end of the plan. Tap Save there to finish.</p><label style="display:block;margin-top:8px">Time<input id="rtime" type="time" value="${esc(S.time)}"></label><a class="btn callink" id="cal" href="${esc(calLink())}" target="_blank" rel="noopener">Add to Google Calendar</a></div></section>
  <section><h3>Moves to leave out</h3><p class="mute">Each one is replaced with something similar.</p><div class="chips" style="margin-top:8px">${Object.keys(EX).map(k => `<button class="chip" data-act="avoid2" data-k="${k}" aria-pressed="${S.avoid.includes(k)}">${EX[k].name}</button>`).join('')}</div></section>
  <section><h3>Your data</h3><p class="mute">${syncText()}</p><div class="btns" style="margin-top:10px"><button class="btn" data-act="backup">Save a backup</button><button class="btn" data-act="copy">Copy backup</button><button class="btn" data-act="restore">Restore</button></div><input type="file" id="file" accept=".json,application/json" hidden><div id="pasteBox"></div><div style="margin-top:12px"><claude-share></claude-share></div></section>
  <section><h3>How it adjusts</h3><p>You rate each session. "Easy" moves you up a step, "About right" moves you up every second time, and "Hard" steps you back. A step means a rep or two more, then slower lowering, then a pause. If you miss more than ten days, it eases you back in. The starting reps and step sizes are my estimates, not a tested protocol.</p></section>
  <section class="note"><h3>Train safely</h3><p>This is general fitness guidance, not medical advice. Check with your GP first if you have an injury, a heart condition or another health concern. Stop if you feel chest pain, dizziness or sharp pain. Swings need clear space in front of and behind you.</p></section>`);
}
function logSheet(id) {
  const l = DB.docs[id]; if (!l) return;
  openSheet(`${shead(esc(l.title))}<p class="mute">${fmt(l.date, { weekday: 'long', day: 'numeric', month: 'long' })}${l.practice ? '. Practice, so it doesn\'t change your plan.' : `. Week ${l.week}.`}</p>
  <ul class="list">${Object.entries(l.ex || {}).filter(([k]) => EX[k]).map(([k, e]) => `<li><b class="grow">${EX[k].name}</b><span class="mute">${+e.sets} × ${doseText(k, e)}</span></li>`).join('')}${l.bench ? Object.entries({ swings: 'Swings in 5 minutes', pushups: 'Push-ups in 1 minute', plank: 'Plank, seconds' }).filter(([k]) => l.bench[k]).map(([k, n]) => `<li><b class="grow">${n}</b><span>${+l.bench[k]}</span></li>`).join('') : ''}</ul>
  ${l.note ? `<p style="margin-top:12px">${esc(l.note)}</p>` : ''}${l.rate ? `<h3 style="margin:16px 0 8px">How it felt</h3><div class="chips" role="radiogroup">${RATES.map(([k, n]) => `<button class="chip" role="radio" aria-checked="${l.rate === k}" data-act="rerate" data-k="${k}" data-id="${esc(id)}">${n}</button>`).join('')}</div>` : ''}
  <button class="btn" style="margin-top:20px" data-act="del" data-k="${esc(id)}">Delete session</button>`);
}
function bodySheet() { openSheet(`${shead('Past entries')}<ul class="list">${bodies().reverse().map(b => `<li><span class="grow"><b>${fmt(b.date, { day: 'numeric', month: 'long' })}</b><br><span class="mute">${[b.kg && b.kg + ' kg', b.cm && b.cm + ' cm'].filter(Boolean).join(', ')}</span></span><button class="link" data-act="delbody" data-k="${esc(b.id)}">Delete</button></li>`).join('')}</ul>`); }
let toastT; function toast(msg, act, fn) { const t = $('toast'); t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button>${act}</button>` : '<span style="width:8px;height:40px"></span>'}`; t.hidden = false; if (act) t.querySelector('button').onclick = () => { t.hidden = true; fn(); }; (sheet.open ? sheet : document.body).append(t); clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 7000); }

/* ---------- Player ---------- */
let R = null, timer = null;       // R: the running session
const RATES = [['easy', 'Easy'], ['right', 'About right'], ['hard', 'Hard']];
const saveRun = () => ls.set('kb27run', R && { w: R.S.week, slot: R.S.slot, L: R.L, st: R.st, swaps: R.swaps, i: R.i, done: R.done, practice: R.practice, secs: R.secs, at: Date.now(), stage: R.stage, bench: R.bench, form: R.form });
function begin(saved) {
  const sS = saved?.st || st(), L = saved?.L || levels(logs(), sS, now()), w = saved?.w || planWeek(), slot = saved?.slot || cur().slot, sp = saved?.swaps || { ...swaps };
  R = { S: buildSession(w, slot, L, sS, sp), L, st: sS, swaps: sp, i: saved?.i || 0, done: saved?.done || [], practice: saved ? saved.practice : now() < START, secs: saved?.secs || 0, bench: saved?.bench || {}, form: saved?.form || {}, el: 0, run: true, stage: 'go' };
  if (saved?.stage === 'finish') return finish();
  $('toast').hidden = true;   $('player').hidden = false; view.inert = true; document.querySelector('nav').inert = true; awake(true); beep(660, 80, .05);
  R.last = Date.now(); clearInterval(timer); timer = setInterval(tick, 100); show(true);
}
const sayAfter = t => { clearTimeout(sayT); if (R.rang) sayT = setTimeout(() => R?.run && say(t), 650); else say(t); };
const step = () => R.S.steps[R.i], after = () => R.S.steps.slice(R.i + 1).find(s => s.type === 'work' || s.type === 'test' || s.type === 'cool');
const sideName = s => EX[s.ex].way ? 'to the ' + s.side : s.side + ' side';
const what = s => s.type === 'work' ? `${EX[s.ex].name}, ${s.reps ? s.reps + ' ' + (EX[s.ex].unit || 'reps') : s.secs + ' seconds'}${s.side ? ', ' + sideName(s) : ''}` : s.name;
function show(first) {
  const s = step(), n = after(), p = $('player'), isW = s.type === 'work' || s.type === 'test';
  R.el = 0; R.beeped = 0;
  p.className = isW ? 'work' : s.type === 'warm' ? 'warm' : s.type === 'cool' ? 'cool' : 'rest onplum';
  const tgt = s.type === 'rest' || s.type === 'switch' ? (s.type === 'switch' ? R.S.steps[R.i + 1] : n) : s, fig = tgt?.fig || tgt?.ex || 'swing';
  $('pfig').innerHTML = figureSvg(fig, '');
  $('pname').textContent = s.type === 'rest' ? 'Rest' : s.type === 'switch' ? EX[s.ex].way ? 'Switch direction' : 'Switch sides' : s.type === 'work' ? EX[s.ex].name : s.name;
  $('psub').textContent = s.type === 'rest' ? (n ? `Next: ${what(n)}` : '') : s.type === 'switch' ? EX[s.ex].way ? 'To the right next' : 'Right side next' : [s.side && sideName(s).replace(/^./, c => c.toUpperCase()), s.tempo].filter(Boolean).join('. ');
  $('pround').textContent = s.round ? `Round ${s.round} of ${s.rounds}` : { warm: 'Warm-up', cool: 'Cool-down', test: 'Check-in' }[s.type] || '';
  const cueOf = x => x?.cue || (x?.ex ? EX[x.ex].cues[((x.round || 1) - 1) % EX[x.ex].cues.length] : '');
  $('pcue').textContent = lockBad && R.i === 0 ? "Your phone may dim its screen. If it does, set a longer screen timeout." : s.note || cueOf(tgt);
  $('pmain').textContent = s.stop ? 'Stop' : 'Pause'; $('pmain').dataset.act = s.stop ? 'stop' : 'pause';
  $('pskip').textContent = isW ? 'Done' : 'Skip';
  const side = s.side ? ', ' + sideName(s) : '';
  if (first) say(`${R.i ? 'Carrying on' : "Let's go"}. ${s.type === 'rest' ? 'Rest' : s.name || what(s)}.`);
  else if (s.type === 'warm' || s.type === 'cool') sayAfter(`${s.name}. ${s.cue}`);
  else if (s.type === 'rest') { if (s.secs >= 12 && n) sayAfter(`${s.note || 'Rest'}. Next, ${what(n)}.${(n.round || 1) === 1 && s.secs > 14 && n.type === 'work' ? ' ' + EX[n.ex].cues[0] + '.' : ''}`); }
  else if (s.type === 'switch') sayAfter(EX[s.ex].way ? 'Switch direction' : 'Switch sides');
  else { beep(1175, 350, .5); buzz(200); if (s.type === 'test') say(`${s.name}. Go!`); else if (R.S.steps[R.i - 1]?.type !== 'rest' || R.S.steps[R.i - 1].secs < 12) say(EX[s.ex].name + side); else say('Go'); }
  R.rang = false; saveRun(); paint();
}
function paint() {
  const s = step(), left = Math.max(0, Math.ceil(s.secs - R.el)), S = R.S.steps;
  $('pclock').textContent = s.stop ? Math.floor(R.el) : left > 99 ? mmss(left) : left;
  $('preps').textContent = s.type === 'work' && s.reps ? `${EX[s.ex].unit ? 'Circle' : 'Rep'} ${Math.min(s.reps, Math.floor(R.el / s.secs * s.reps) + 1)} of ${s.reps}` : s.type === 'work' ? 'Hold steady' : '';
  let tot = 0, gone = 0; S.forEach((x, i) => { tot += x.secs; if (i < R.i) gone += x.secs; }); gone += Math.min(R.el, s.secs);
  $('pbar').style.width = gone / tot * 100 + '%'; $('pleft').textContent = mmss(Math.round(tot - gone));
}
function tick() {
  if (!R || R.stage !== 'go') return; const t = Date.now(), dt = Math.min(1, (t - R.last) / 1000); R.last = t; if (!R.run) return;
  R.el += dt; R.secs += dt; const s = step(), left = s.secs - R.el;
  for (const n of [3, 2, 1]) if (left <= n && !(R.beeped & 1 << n) && s.secs > 6) { R.beeped |= 1 << n; if (!s.stop) beep(660, 110); }
  if (left <= 0) { const n = R.S.steps[R.i + 1]; if (n && n.type !== 'work' && n.type !== 'test') { timeUp(); R.rang = true; } move(1); } else paint();
}
function move(d) {
  const s = step(); hush();
  if (d > 0 && (s.type === 'work') && !R.done.includes(R.i)) R.done.push(R.i);
  if (d > 0 && s.type === 'test') { R.bench[s.test] ??= s.stop ? Math.floor(Math.min(R.el, s.secs)) : ''; if (!R.done.includes(R.i)) R.done.push(R.i); }
  if (d < 0) { if (R.el < 3 && R.i) R.i--; const x = step(); R.done = R.done.filter(n => n !== R.i); if (x.test) delete R.bench[x.test]; return show(); }
  if (R.i >= R.S.steps.length - 1) return finish();
  R.i++; show();
}
function pause(on) {
  if (!R || R.stage !== 'go') return; R.run = !on; R.last = Date.now(); $('paused').hidden = !on; $('player').inert = on;
  if (on) { hush(); $('pmsg').textContent = `${mmss(Math.round(R.S.steps.slice(R.i).reduce((n, s) => n + s.secs, 0) - R.el))} left`; $('paused').querySelector('button').focus(); saveRun(); } else { awake(true); }
}
function closePlayer() { clearInterval(timer); hush(); awake(false); $('player').hidden = $('paused').hidden = true; $('player').inert = false; view.inert = false; document.querySelector('nav').inert = false; }
document.addEventListener('visibilitychange', () => { if (document.hidden && R?.stage === 'go' && R.run) pause(true); });

function finish() {
  closePlayer(); const T = tally(R.S, R.done, R.st.kg), any = R.done.length;
  if (!any) { R = null; ls.set('kb27run', null); toast('Nothing to save: no sets finished.'); return render(); }
  R.stage = 'finish'; R.form.rate ||= 'right'; saveRun(); beep(880, 200); setTimeout(() => beep(1320, 350), 180);
  if (R.i >= R.S.steps.length - 1) say('Session complete. Well done.');
  const B = R.S.kind === 'test', names = { swings: 'Swings in 5 minutes', pushups: 'Push-ups in 1 minute', plank: 'Plank, seconds' };
  view.innerHTML = `<div class="hero"><div class="wrap"><div class="bar" style="min-height:44px"><span>${R.S.title}</span></div>${figureSvg('swing', '')}</div></div><div class="floor"><div class="wrap"><h1>${R.i >= R.S.steps.length - 1 ? 'Session done' : 'Good work today'}</h1><p>${Math.max(1, Math.round(R.secs / 60))} min${T.vol ? `, ${num(T.vol)} kg lifted` : ''}${T.swings ? `, ${T.swings} swings` : ''}.</p></div></div>
  <div class="wrap">${B ? `<section><h2>Your results</h2><div class="form">${Object.keys(names).filter(k => k in R.bench).map(k => `<label>${names[k]}<input type="number" inputmode="numeric" min="0" max="999" id="t_${k}" value="${esc(R.bench[k])}"></label>`).join('')}</div></section>` :
    `<section><h2>How did it feel?</h2><div class="chips" role="radiogroup" id="rates">${RATES.map(([k, n]) => `<button class="chip" role="radio" data-act="rate" data-k="${k}" aria-checked="${R.form.rate === k}">${n}</button>`).join('')}</div></section>
    <section><h3>Any move different from the rest?</h3><p class="mute">Leave these alone if not.</p><ul class="list">${Object.keys(T.ex).map(k => `<li style="flex-wrap:wrap"><b class="grow">${EX[k].name}</b><span class="chips">${[['easy', 'Easy'], ['hard', 'Hard']].map(([r, n]) => `<button class="chip" data-act="rate1" data-k="${k}" data-r="${r}" aria-pressed="${R.form[k] === r}">${n}</button>`).join('')}</span></li>`).join('')}</ul></section>`}
  <section><label>Note to yourself, optional<textarea id="note" rows="2" maxlength="400">${esc(R.form.note)}</textarea></label></section><button class="go" data-act="save">Save session</button></div>`;
  scrollTo(0, 0);
}
function saveSession() {
  const had = badges(logs(), st()).got, T = tally(R.S, R.done, R.st.kg), S = R.S, at = Date.now(), id = 's-' + now() + '-' + at.toString(36), before = levels(logs(), st(), now());
  for (const k in T.ex) if (R.form[k]) T.ex[k].rate = R.form[k];
  const doc = { kind: 'session', id, at, date: now(), week: S.week, slot: S.slot, title: S.title, kg: R.st.kg, ex: T.ex, vol: T.vol, swings: T.swings, secs: Math.round(R.secs), note: R.form.note || '', practice: !!R.practice };
  if (S.kind === 'test') { const b = {}; for (const k in R.bench) { const v = Math.round(Number(R.bench[k])); if (v > 0 && v < 1000) b[k] = v; } doc.bench = b; if (b.swings) { doc.swings += b.swings; doc.vol += Math.round(b.swings * R.st.kg); } } else doc.rate = R.form.rate;
  put(id, doc); R = null; ls.set('kb27run', null); pick = null; swaps = {}; tab = 'today';
  const L = levels(logs(), st(), now()), ch = Object.keys(T.ex).filter(k => k !== 'swing1' && rung(L[k]) !== rung(before[k])).map(k => [k, dose(k, before[k]), dose(k, L[k])]);
  render(); const sk = streak(logs(), st(), now()), n = Object.keys(doneIn(S.week)).length, won = badges(logs(), st()).all.filter(b => b.date && !had[b.id]);
  openSheet(`${shead('Saved')}<p>${doc.practice ? 'Practice sessions count towards your totals but don\'t change the plan.' : `${n} of 3 done this week.${sk.cur ? ` Streak: ${pl(sk.cur, 'week')}.` : ''}`}</p>${won.length ? `<div class="won"><h3>${won.length > 1 ? 'Badges unlocked' : 'Badge unlocked'}</h3><div class="shelf">${won.map(b => `<span>${medal(b)}<span>${b.name}</span></span>`).join('')}</div></div>` : ''}${ch.length ? `<h3 style="margin-top:16px">Next time</h3><ul class="list">${ch.map(([k, a, b]) => `<li><b class="grow">${EX[k].name}</b><span style="text-align:right">${a.secs || a.reps} to <b>${doseText(k, b)}</b>${b.tempo && b.tempo !== a.tempo ? `<br><span class="mute">${b.tempo}</span>` : ''}</span></li>`).join('')}</ul>` : doc.practice || S.kind === 'test' ? '' : '<p style="margin-top:12px">Same reps next time. Two "About right" sessions move you up.</p>'}<button class="btn fill" style="margin-top:18px;width:100%" data-act="close">Done</button>`);
}

/* ---------- Backup ---------- */
const backup = () => JSON.stringify({ app: 'kettlebell-2027', saved: now(), docs: DB.docs }, null, 1);
function restore(text) {
  try {
    const j = JSON.parse(text); if (j.app !== 'kettlebell-2027' || typeof j.docs !== 'object') throw 0; let n = 0;
    for (const [id, d] of Object.entries(j.docs)) {
      if (!/^[\w.-]{1,80}$/.test(id) || !d || !['session', 'body', 'settings'].includes(d.kind)) continue;
      if (d.kind !== 'settings' && (d.id !== id || !/^\d{4}-\d\d-\d\d$/.test(d.date))) continue;
      DB.docs[id] = d; DB.pend[id] = 'set'; n++;
    }
    keep(); push(); sheet.close(); render(); toast(`Restored ${pl(n, 'item')}.`);
  } catch { toast("That isn't a Kettlebell 2027 backup."); }
}

/* ---------- Actions ---------- */
const toggleIn = (a, v) => a.includes(v) ? a.filter(x => x !== v) : [...a, v];
const ACT = {
  tab(k) { tab = k; draft.more = false; render(); scrollTo(0, 0); }, pick(k) { pick = k; swaps = {}; render(); },
  start() { begin(); }, continue() { begin(ls.get('kb27run')); }, forget() { ls.set('kb27run', null); render(); },
  swap(k) {
    const orig = Object.keys(swaps).find(o => swaps[o] === k) || k, inUse = cur().moves.map(m => m.ex), opts = [orig, ...EX[orig].alt].filter(x => !st().avoid.includes(x) && (x === k || !inUse.includes(x)));
    const n = opts[(opts.indexOf(k) + 1) % opts.length]; if (n === k) return toast('No free alternative for this one today.');
    if (n === orig) delete swaps[orig]; else swaps[orig] = n; render(); toast(`${EX[k].name} swapped for ${EX[n].name.toLowerCase()}, this session only.`);
  },
  move: moveSheet, week: k => weekSheet(+k), settings, log: logSheet, bodylog: bodySheet, close() { sheet.close(); }, more() { draft.more = true; render(); },
  off(k) { setSt({ off: toggleIn(st().off, +k) }); render(); weekSheet(+k); },
  avoid(k) { setSt({ avoid: toggleIn(st().avoid, k) }); sheet.close(); render(); toast(st().avoid.includes(k) ? `${EX[k].name} left out from now on.` : `${EX[k].name} is back in.`); },
  avoid2(k, b) { setSt({ avoid: toggleIn(st().avoid, k) }); b.setAttribute('aria-pressed', st().avoid.includes(k)); render(); },
  day(k, b) { draft.days = toggleIn(draft.days || st().days, +k); b.setAttribute('aria-pressed', draft.days.includes(+k)); const n = draft.days.length; if (n === 3) { setSt({ days: draft.days.sort((a, c) => (a + 6) % 7 - (c + 6) % 7) }); draft.days = null; render(); $('cal').href = calLink(); } $('dayMsg').textContent = n === 3 ? 'Saved.' : n < 3 ? `Pick ${3 - n} more.` : `Take ${n - 3} off to leave three.`; },
  toggle(k, b) { const v = !st()[k]; setSt({ [k]: v }); b.setAttribute('aria-checked', v); if (k === 'remind') { if (canAsk()) ACT.remask(); else $('remst').textContent = remText(); } render(); },
  voicetest() { say('Goblet squat. Ten reps. Sit down between your knees.'); beep(); if (!st().voice) toast('Voice cues are off.'); else if (!tts && !window.speechSynthesis?.getVoices?.().length) toast("No voice available here. You'll still get beeps and on-screen cues."); },
  cabinet, skin(k) { setSt({ skin: k }); render(); document.querySelectorAll('.skin').forEach(x => x.setAttribute('aria-checked', x.dataset.k === k)); },
  async remask() { try { await Notification.requestPermission(); } catch {} await remSync(); render(); if (sheet.open) settings(); else toast(remText()); }, remno() { setSt({ remind: false }); render(); },
  beeptest() { if (!st().beeps) toast('Beeps are off.'); timeUp(); },
  async install() { if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; render(); },
  update() { waiting?.postMessage({ t: 'skipWaiting' }); },
  pause() { pause(true); }, resume() { pause(false); }, stop() { move(1); }, skip() { step().type === 'work' || step().type === 'test' ? move(1) : (hush(), R.i >= R.S.steps.length - 1 ? finish() : (R.i++, show())); }, back() { move(-1); },
  endearly() { finish(); }, quit() { const keepR = ls.get('kb27run'); closePlayer(); R = null; ls.set('kb27run', null); render(); toast('Session not saved.', 'Undo', () => { ls.set('kb27run', keepR); render(); }); },
  rate(k) { R.form.rate = k; saveRun(); document.querySelectorAll('#rates .chip').forEach(c => c.setAttribute('aria-checked', c.dataset.k === k)); },
  rate1(k, b) { const r = b.dataset.r; R.form[k] = R.form[k] === r ? undefined : r; saveRun(); b.parentElement.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.r === R.form[k])); },
  save: saveSession,
  body() { const kg = parseFloat(draft.bkg), cm = parseFloat(draft.bcm), ok = (v, a, b) => isNaN(v) || v >= a && v <= b; if (isNaN(kg) && isNaN(cm) || !ok(kg, 30, 300) || !ok(cm, 40, 250)) { $('berr').textContent = 'Enter a weight from 30 to 300 kg, a waist from 40 to 250 cm, or both.'; return; } const id = 'm-' + now(), o = DB.docs[id] || {}; put(id, { kind: 'body', id, date: now(), at: Date.now(), kg: kg || o.kg || null, cm: cm || o.cm || null }); draft.bkg = draft.bcm = ''; render(); toast('Saved.'); },
  delbody(k) { const d = DB.docs[k]; drop(k); sheet.close(); render(); toast('Entry deleted.', 'Undo', () => { put(k, d); render(); }); },
  del(k) { const d = DB.docs[k]; drop(k); sheet.close(); render(); toast('Session deleted.', 'Undo', () => { put(k, d); render(); }); },
  rerate(k, b) { put(b.dataset.id, { ...DB.docs[b.dataset.id], rate: k }); logSheet(b.dataset.id); render(); },
  async backup() { if (hosted) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([backup()], { type: 'application/json' })); a.download = `kettlebell-2027-backup-${now()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); return toast('Backup saved to your downloads.'); } try { const d = await window.claude?.use?.('downloads'); if (!d) throw 0; await d.save({ filename: `kettlebell-2027-backup-${now()}.json`, data: backup() }); toast('Backup saved.'); } catch { toast('The file was not saved. You can use Copy backup instead.'); } },
  async copy() { try { await navigator.clipboard.writeText(backup()); toast('Backup copied. Paste it somewhere safe.'); } catch { $('pasteBox').innerHTML = '<label>Select and copy this<textarea rows="5" id="out" readonly></textarea></label>'; $('out').value = backup(); $('out').select(); } },
  restore() { $('pasteBox').innerHTML = '<div style="margin-top:12px"><p class="mute">This adds the backup to what you have. Matching entries are replaced.</p><div class="btns" style="margin-block:10px"><button class="btn" data-act="choosefile">Choose file</button></div><label>Or paste the backup<textarea id="paste" rows="4"></textarea></label><button class="btn fill" style="margin-top:10px" data-act="dopaste">Restore from text</button></div>'; },
  choosefile() { $('file').click(); }, dopaste() { restore($('paste').value); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act]?.(b.dataset.k, b); else if (e.target === sheet) sheet.close(); });
document.addEventListener('input', e => { const i = e.target.id; if (i === 'bkg' || i === 'bcm') draft[i] = e.target.value; if (R && i === 'note') { R.form.note = e.target.value; saveRun(); } if (R && i.startsWith('t_')) { R.bench[i.slice(2)] = e.target.value; saveRun(); } });
document.addEventListener('change', e => { if (e.target.id === 'kg') { const v = parseFloat(e.target.value); if (v >= 4 && v <= 48) { setSt({ kg: v }); render(); toast(`Bell set to ${v} kg.`); } else { e.target.value = st().kg; toast('Enter a weight from 4 to 48 kg.'); } } if (e.target.id === 'rtime' && /^\d\d:\d\d$/.test(e.target.value)) { setSt({ time: e.target.value }); $('cal').href = calLink(); } if (e.target.id === 'file') e.target.files[0]?.text().then(restore); });
sheet.addEventListener('close', () => { document.body.append($('toast')); draft.days = null; });

/* ---------- Drawing loop and start-up ---------- */
let remT; function render() { clearTimeout(remT); remT = setTimeout(remSync, 800); paintSkin(); if (R?.stage === 'finish') return; drawTabs(); ({ today, year, progress, moves: movesTab })[tab](); }
function refresh() { if (R || sheet.open || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; const y = scrollY; render(); scrollTo(0, y); }
let lastDraw = 0, today0 = now();
function draw(t) {
  requestAnimationFrame(draw); if (t - lastDraw < 30) return; lastDraw = t;
  const go = R?.stage === 'go';
  document.querySelectorAll(go ? '#pfig [data-fig]' : sheet.open ? '#sheet [data-fig]' : '#view [data-fig]').forEach(s => {
    if (calm && !go && !sheet.open || go && !R.run) return; const id = s.dataset.fig; let ph = t / MOVES[id].ms;
    if (go && step().type === 'work' && step().reps && !['deadbug', 'birddog'].includes(id)) ph = R.el / (step().secs / step().reps);
    if (go && EX[id]?.way && step().side === 'right') ph = 1 - ph % 1;
    if (s.getBoundingClientRect().bottom > 0) s.innerHTML = figureParts(id, ph % 1);
  });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && now() !== today0) { today0 = now(); refresh(); } });
render(); requestAnimationFrame(draw); connect(); remSync().then(() => { if (canAsk()) refresh(); });
window.claude?.use?.('tts').then(t => { tts = t; }).catch(() => {});
if (hosted) {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; refresh(); });
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) {
    let had = !!navigator.serviceWorker.controller;
    const offer = w => { waiting = w; if (!R) toast('A new version is ready.', 'Update', () => ACT.update()); };
    navigator.serviceWorker.register('sw.js').then(g => {
      if (g.waiting && had) offer(g.waiting);
      g.addEventListener('updatefound', () => { const w = g.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && had) offer(w); }); });
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !R) location.reload(); had = true; });
  }
}
window.__kb = { get R() { return R; }, tick, DB };
}
