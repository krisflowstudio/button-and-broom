'use strict';
/* ============================================================
   BUTTON & BROOM — an original curling club game.
   Top-down sheet, real curling flow: aim, weight, handle (curl),
   sweeping, takeouts, guards, ends, hammer and scoring vs the AI.
   No libraries, no network: canvas + WebAudio synthesis only.
   ============================================================ */

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

/* ---------- sheet geometry (pixels, compressed real proportions) ---------- */
const SHEET = { x0: 64, x1: 1216, y0: 148, y1: 562 };
const CY = (SHEET.y0 + SHEET.y1) / 2;          // centre line
const HACK_X = 168;                            // delivery point
const TEE_X = 1006;                            // centre of the house
const HOUSE_R = 118;                           // 12-foot ring
const HOG_X = 798;                             // far hog line
const BACK_X = 1072;                           // back line
const STONE_R = 15;
const FRICTION = 40;                           // px/s^2, pebble drag
const ENDS = 4, STONES_PER_END = 6;

const TEAMS = [
  { name: 'YOU',  club: 'Crimson', main: '#c62f3b', dark: '#7e1a24', light: '#ff7a72', handle: '#e5484d' },
  { name: 'RIVAL', club: 'Amber',  main: '#e39a1d', dark: '#8f5c08', light: '#ffd166', handle: '#f5b83d' },
];

/* ---------- tiny helpers ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - ay) * (ay - by);
let seed = 1234567;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function gauss() { return (rnd() + rnd() + rnd() - 1.5) / 1.5; } // ~[-1,1]

/* ---------- audio: everything synthesised ---------- */
const AudioBox = {
  ac: null, muted: false, slideGain: null,
  ensure() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try {
      this.ac = new (window.AudioContext || window.webkitAudioContext)();
      const len = this.ac.sampleRate * 2;
      const buf = this.ac.createBuffer(1, len, this.ac.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2; }
      this.noiseBuf = buf;
      const src = this.ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = this.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
      this.slideGain = this.ac.createGain(); this.slideGain.gain.value = 0;
      src.connect(lp).connect(this.slideGain).connect(this.ac.destination);
      src.start();
    } catch (e) { /* silent club */ }
  },
  setSlide(level, sweeping) {
    if (!this.ac || !this.slideGain) return;
    const t = this.ac.currentTime;
    this.slideGain.gain.setTargetAtTime(this.muted ? 0 : clamp(level, 0, 0.16) * (sweeping ? 1.7 : 1), t, 0.08);
  },
  clack(vol) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(1900 + Math.random() * 500, t);
    o.frequency.exponentialRampToValueAtTime(640, t + 0.07);
    g.gain.setValueAtTime(clamp(vol, 0.02, 0.5), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + 0.12);
    const n = this.ac.createBufferSource(); n.buffer = this.noiseBuf;
    const hp = this.ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
    const ng = this.ac.createGain();
    ng.gain.setValueAtTime(clamp(vol, 0.02, 0.4) * 0.7, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(hp).connect(ng).connect(this.ac.destination); n.start(t); n.stop(t + 0.06);
  },
  tone(freq, dur, vol, type) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  chime(win) { [523, 659, 784, win ? 1047 : 392].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 0.12, 'triangle'), i * 130)); },
  click() { this.tone(880, 0.06, 0.06, 'square'); },
};

/* ---------- game state ---------- */
const G = {
  mode: 'title',            // title | aim | charge | slide | aiWait | endScore | matchEnd
  difficulty: 1,            // 0 club, 1 league, 2 championship
  end: 1, hammer: 1,        // team index holding last stone
  score: [0, 0], endScores: [[], []],
  stones: [],               // {x,y,vx,vy,team,spin,angle,state:'live'|'out',trail:[]}
  thrown: [0, 0], turn: 0,  // team to throw
  aimAngle: 0, spin: 1, power: 0, chargeDir: 1,
  active: null,             // stone currently sliding
  sweeping: false, touched: false,
  message: '', messageT: 0, banner: '', bannerT: 0,
  aiTimer: 0, aiPlan: null, time: 0, shake: 0,
  particles: [], brushMarks: [], help: false, shotScene: null,
  lastEndText: '', winner: -1,
};
const DIFF = [
  { name: 'CLUB NIGHT', err: 26, takeout: 0.35 },
  { name: 'LEAGUE', err: 15, takeout: 0.6 },
  { name: 'CHAMPIONSHIP', err: 8, takeout: 0.85 },
];

function resetMatch() {
  G.end = 1; G.hammer = 1; G.score = [0, 0]; G.endScores = [[], []];
  G.winner = -1; startEnd();
}
function startEnd() {
  G.stones = []; G.thrown = [0, 0]; G.active = null;
  G.brushMarks = []; G.particles = [];
  G.turn = 1 - G.hammer;                       // non-hammer throws first
  placeDeliveryStone();
  G.mode = G.turn === 0 ? 'aim' : 'aiWait';
  G.aiTimer = 1.1; G.aiPlan = null;
  banner('END ' + G.end + '  ·  ' + TEAMS[G.hammer].name + ' HAS THE HAMMER');
}
function placeDeliveryStone() {
  G.delivery = { x: HACK_X, y: CY, team: G.turn, angle: 0 };
  G.aimAngle = Math.atan2(CY - CY, TEE_X - HACK_X);
  G.spin = 1; G.power = 0;
}
function banner(t) { G.banner = t; G.bannerT = 2.6; }
function say(t) { G.message = t; G.messageT = 3.4; }
function stonesLeft(team) { return STONES_PER_END - G.thrown[team]; }
function liveStones() { return G.stones.filter(s => s.state === 'live'); }

/* ---------- physics ---------- */
function throwStone(team, angle, speed, spin) {
  const s = {
    x: HACK_X, y: CY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    team, spin, angle: 0, state: 'live', trail: [], born: G.time, hit: false,
  };
  G.stones.push(s); G.thrown[team]++; G.active = s; G.touched = false;
  G.mode = 'slide';
  AudioBox.ensure();
  return s;
}
function stepPhysics(dt) {
  const moving = liveStones().filter(s => Math.hypot(s.vx, s.vy) > 0.01);
  for (const s of moving) {
    const sp = Math.hypot(s.vx, s.vy);
    const isActive = s === G.active;
    const sweeping = isActive && G.sweeping && s.team === 0;
    const fr = FRICTION * (sweeping ? 0.52 : 1);
    // handle curl: lateral bend grows as the stone slows, like real ice
    const curl = s.spin * clamp(620 / (sp + 55), 0, 9.5) * (sweeping ? 0.45 : 1);
    const px = -s.vy / sp, py = s.vx / sp;     // left of travel
    s.vx += px * curl * dt; s.vy += py * curl * dt;
    const nsp = Math.max(0, sp - fr * dt);
    if (nsp === 0) { s.vx = 0; s.vy = 0; }
    else { const k = nsp / sp; s.vx *= k; s.vy *= k; }
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.angle += s.spin * dt * clamp(sp / 90, 0.15, 1.6);
    if (isActive && sp > 30) {
      s.trail.push({ x: s.x, y: s.y, a: 0.35 });
      if (s.trail.length > 90) s.trail.shift();
      if (sweeping) {
        G.brushMarks.push({ x: s.x + 26, y: s.y, a: 0.55, w: 30 + rnd() * 14 });
        if (G.brushMarks.length > 240) G.brushMarks.shift();
        spawnIce(s.x + 18, s.y, 2, 26);
      }
    }
    // boards: a stone touching the sideline is out of play
    if (s.y < SHEET.y0 + 4 || s.y > SHEET.y1 - 4 || s.x - STONE_R > BACK_X + 66) retire(s);
  }
  // stone-on-stone: equal mass, near-elastic granite
  const live = liveStones();
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], b = live[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = STONE_R * 2;
    if (d2 >= min * min || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
    a.x -= nx * overlap; a.y -= ny * overlap;
    b.x += nx * overlap; b.y += ny * overlap;
    const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
    const rel = rvx * nx + rvy * ny;
    if (rel >= 0) continue;
    const imp = -(1 + 0.93) * rel / 2;
    a.vx -= imp * nx; a.vy -= imp * ny;
    b.vx += imp * nx; b.vy += imp * ny;
    a.hit = b.hit = true; G.touched = true;
    const vol = clamp(-rel / 260, 0.03, 0.5);
    AudioBox.clack(vol);
    if (-rel > 120) { G.shake = Math.min(5, -rel / 60); spawnIce((a.x + b.x) / 2, (a.y + b.y) / 2, 14, 90); }
  }
  for (const s of liveStones()) {
    if (Math.hypot(s.vx, s.vy) < 2.2) { s.vx = 0; s.vy = 0; }
  }
}
function retire(s) {
  if (s.state !== 'live') return;
  s.state = 'out'; s.vx = 0; s.vy = 0; spawnIce(s.x, s.y, 8, 40);
}
function spawnIce(x, y, n, spread) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, v = 12 + rnd() * spread;
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, life: 0.5 + rnd() * 0.5, r: 1 + rnd() * 2.2 });
  }
}
function allStopped() { return liveStones().every(s => s.vx === 0 && s.vy === 0); }

/* hog-line rule: a stone that stops short of the hog line without
   touching another stone is removed, as is one fully past the back line */
function applyHouseRules() {
  for (const s of liveStones()) {
    if (s.x + STONE_R < HOG_X && !s.hit) retire(s);
    if (s.x - STONE_R > BACK_X) retire(s);
  }
}
function shotStone() {  // closest to the button, or null
  let best = null, bd = 1e9;
  for (const s of liveStones()) {
    const d = Math.hypot(s.x - TEE_X, s.y - CY);
    if (d - STONE_R <= HOUSE_R && d < bd) { bd = d; best = s; }
  }
  return best;
}
function scoreEnd() {
  const inHouse = liveStones()
    .map(s => ({ s, d: Math.hypot(s.x - TEE_X, s.y - CY) }))
    .filter(o => o.d - STONE_R <= HOUSE_R)
    .sort((a, b) => a.d - b.d);
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  const team = inHouse[0].s.team;
  const oppBest = (inHouse.find(o => o.s.team !== team) || { d: 1e9 }).d;
  const counting = inHouse.filter(o => o.s.team === team && o.d < oppBest);
  return { team, points: counting.length, counting: counting.map(o => o.s) };
}

/* ---------- the rival skip: reads the house, calls the shot ---------- */
function speedForDistance(d) { return Math.sqrt(2 * FRICTION * Math.max(40, d)); }
function planAIShot() {
  const diff = DIFF[G.difficulty];
  const shot = shotStone();
  const myLeft = stonesLeft(1), oppLeft = stonesLeft(0);
  const lastStone = myLeft === 1 && oppLeft === 0;
  let kind = 'draw', tx = TEE_X, ty = CY, extra = 0;
  const guards = liveStones().filter(s => s.team === 0 && s.x > HOG_X - 60 && s.x < TEE_X - HOUSE_R && Math.abs(s.y - CY) < 70);
  if (shot && shot.team === 0) {
    const dShot = Math.hypot(shot.x - TEE_X, shot.y - CY);
    if ((dShot < 78 || lastStone) && rnd() < diff.takeout + 0.25) {
      kind = 'takeout'; tx = shot.x; ty = shot.y; extra = 150 + rnd() * 70;   // hit weight
    } else if (guards.length && rnd() < 0.5) {
      kind = 'draw'; tx = TEE_X + 18; ty = CY + (shot.y < CY ? 46 : -46);    // draw around
    }
  } else if (shot && shot.team === 1) {
    const dShot = Math.hypot(shot.x - TEE_X, shot.y - CY);
    if (dShot < 60 && G.thrown[1] < 4 && rnd() < 0.65) {
      kind = 'guard'; tx = HOG_X + 66; ty = CY + (rnd() - 0.5) * 36;          // protect the shot stone
    } else { kind = 'draw'; tx = TEE_X - 6; ty = CY + (rnd() - 0.5) * 70; }
  } else if (G.thrown[1] === 0 && G.hammer === 1 && rnd() < 0.4) {
    kind = 'guard'; tx = HOG_X + 80; ty = CY;                                  // centre guard, hammer end
  }
  // aim off for the handle: the stone curls back toward the target line
  const spin = tx >= TEE_X - 40 && ty > CY ? -1 : 1;
  const curlAllowance = kind === 'takeout' ? 14 : 34;
  const aimY = ty - spin * curlAllowance;
  const angle = Math.atan2(aimY - CY, tx - HACK_X) + gauss() * diff.err / 2600;
  const distTo = Math.hypot(tx - HACK_X, ty - CY);
  const speed = speedForDistance(distTo + extra) * (1 + gauss() * diff.err / 900);
  const calls = {
    draw: 'Rival calls the draw to the button…',
    guard: 'Rival puts up a guard…',
    takeout: 'Rival calls the takeout — hit weight!',
  };
  return { kind, angle, speed, spin, call: calls[kind] };
}

function nextTurn() {
  applyHouseRules();
  G.active = null; G.sweeping = false;
  AudioBox.setSlide(0, false);
  if (stonesLeft(0) === 0 && stonesLeft(1) === 0) { finishEnd(); return; }
  G.turn = 1 - G.turn;
  if (stonesLeft(G.turn) === 0) G.turn = 1 - G.turn;
  placeDeliveryStone();
  if (G.turn === 0) { G.mode = 'aim'; say('Your stone. Aim with the mouse, hold to charge, release to throw.'); }
  else { G.mode = 'aiWait'; G.aiTimer = 1.15; G.aiPlan = planAIShot(); say(G.aiPlan.call); }
}
function finishEnd() {
  const r = scoreEnd();
  G.counting = r.counting;
  if (r.team === -1) {
    G.endScores[0].push(0); G.endScores[1].push(0);
    G.lastEndText = 'Blank end — no score. ' + TEAMS[G.hammer].name + ' keep the hammer.';
  } else {
    G.score[r.team] += r.points;
    G.endScores[r.team].push(r.points);
    G.endScores[1 - r.team].push(0);
    G.lastEndText = TEAMS[r.team].name + ' score ' + r.points + (r.points > 1 ? ' points' : ' point') +
      (r.team !== G.hammer ? ' — a steal!' : '.');
    G.hammer = 1 - r.team;                       // scorer gives up last stone
  }
  AudioBox.chime(r.team === 0);
  if (G.end >= ENDS) {
    G.winner = G.score[0] === G.score[1] ? -1 : (G.score[0] > G.score[1] ? 0 : 1);
    G.mode = 'matchEnd';
  } else G.mode = 'endScore';
}

/* ---------- input ---------- */
const mouse = { x: TEE_X, y: CY, down: false };
let chargeHeld = false;
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('mousemove', e => { const p = toGame(e); mouse.x = p.x; mouse.y = p.y; });
canvas.addEventListener('mousedown', e => {
  AudioBox.ensure();
  const p = toGame(e); mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  if (handleClick(p.x, p.y)) return;
  if (G.mode === 'aim') { G.mode = 'charge'; G.power = 0; G.chargeDir = 1; chargeHeld = true; }
});
window.addEventListener('mouseup', () => {
  mouse.down = false;
  if (G.mode === 'charge' && chargeHeld) releaseThrow();
  chargeHeld = false;
});
canvas.addEventListener('touchstart', e => { e.preventDefault(); const t = e.touches[0]; const p = toGame(t); mouse.x = p.x; mouse.y = p.y; mouse.down = true; AudioBox.ensure(); if (!handleClick(p.x, p.y) && G.mode === 'aim') { G.mode = 'charge'; G.power = 0; G.chargeDir = 1; chargeHeld = true; } }, { passive: false });
canvas.addEventListener('touchmove', e => { e.preventDefault(); const p = toGame(e.touches[0]); mouse.x = p.x; mouse.y = p.y; }, { passive: false });
canvas.addEventListener('touchend', e => { e.preventDefault(); mouse.down = false; if (G.mode === 'charge' && chargeHeld) releaseThrow(); chargeHeld = false; }, { passive: false });

const keys = {};
window.addEventListener('keydown', e => {
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (keys[e.code]) return; keys[e.code] = true;
  AudioBox.ensure();
  if (e.code === 'KeyM') { AudioBox.muted = !AudioBox.muted; say(AudioBox.muted ? 'Sound off' : 'Sound on'); }
  if (e.code === 'KeyH') G.help = !G.help;
  if (e.code === 'KeyR' && G.mode !== 'title') { resetMatch(); say('New match. Good curling!'); }
  if (G.mode === 'title' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    G.difficulty = Number(e.code.slice(-1)) - 1; resetMatch();
  } else if (G.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) resetMatch();
  else if ((G.mode === 'endScore' || G.mode === 'matchEnd') && (e.code === 'Enter' || e.code === 'Space')) advanceAfterEnd();
  else if (G.mode === 'aim' && e.code === 'Space') { G.mode = 'charge'; G.power = 0; G.chargeDir = 1; chargeHeld = true; }
  if (G.mode === 'aim' || G.mode === 'charge') {
    if (e.code === 'KeyQ' || e.code === 'ArrowLeft') G.spin = -1;
    if (e.code === 'KeyE' || e.code === 'ArrowRight') G.spin = 1;
  }
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'Space' && G.mode === 'charge' && chargeHeld) { releaseThrow(); chargeHeld = false; }
});
function releaseThrow() {
  const speed = 150 + G.power * 300;            // guard … draw … takeout weight
  throwStone(0, G.aimAngle, speed, G.spin);
  say('Away! Hold mouse / Space to sweep — sweeping carries it farther and straighter.');
}
function advanceAfterEnd() {
  if (G.mode === 'matchEnd') { G.mode = 'title'; return; }
  G.end++; startEnd();
}
const buttons = [];
function handleClick(x, y) {
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { AudioBox.click(); b.fn(); return true; }
  }
  return false;
}

/* ---------- rendering ---------- */
const iceLayer = document.createElement('canvas'); iceLayer.width = W; iceLayer.height = H;
(function paintIce() {
  const c = iceLayer.getContext('2d');
  // arena surround: dark stands with a crowd of soft dots
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#101f36'); bg.addColorStop(0.5, '#0b1729'); bg.addColorStop(1, '#081120');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  let s = 987654;
  const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const crowdCols = ['#33507a', '#46648f', '#5b7ba6', '#7d5a4a', '#8a6d4f', '#4a6b5d', '#6b4a63'];
  for (let i = 0; i < 2600; i++) {
    const y = r() < 0.62 ? r() * 118 : 592 + r() * 118;
    c.fillStyle = crowdCols[(r() * crowdCols.length) | 0];
    c.globalAlpha = 0.35 + r() * 0.5;
    c.beginPath(); c.arc(r() * W, y, 2.4 + r() * 2.4, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  // sponsor boards along the sheet
  const boards = ['BUTTON & BROOM', 'GRANITE CO.', 'PEBBLE ICE', 'HURRY HARD!', 'SWEEP!', 'EST. 2026'];
  c.font = '700 17px "Avenir Next","Segoe UI",sans-serif'; c.textAlign = 'center';
  boards.forEach((t, i) => {
    const x = 150 + i * 196;
    c.fillStyle = i % 2 ? '#14304f' : '#1a3d63';
    roundRect(c, x - 92, 116, 184, 26, 5); c.fill();
    c.fillStyle = 'rgba(210,232,255,.92)'; c.fillText(t, x, 134);
  });
  // the sheet: pebbled ice with a cool gradient and skate scratches
  const ice = c.createLinearGradient(0, SHEET.y0, 0, SHEET.y1);
  ice.addColorStop(0, '#dceefb'); ice.addColorStop(0.45, '#f4faff'); ice.addColorStop(1, '#d3e7f7');
  c.fillStyle = ice; c.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  for (let i = 0; i < 9000; i++) {
    const x = SHEET.x0 + r() * (SHEET.x1 - SHEET.x0), y = SHEET.y0 + r() * (SHEET.y1 - SHEET.y0);
    c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.55)' : 'rgba(150,190,225,.35)';
    c.fillRect(x, y, 1.6, 1.6);
  }
  c.strokeStyle = 'rgba(140,180,220,.20)'; c.lineWidth = 1;
  for (let i = 0; i < 130; i++) {
    const x = SHEET.x0 + r() * (SHEET.x1 - SHEET.x0), y = SHEET.y0 + r() * (SHEET.y1 - SHEET.y0);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 24 + r() * 90, y + (r() - 0.5) * 16); c.stroke();
  }
  // house rings
  const ring = (rad, col) => { c.fillStyle = col; c.beginPath(); c.arc(TEE_X, CY, rad, 0, 7); c.fill(); };
  ring(HOUSE_R, '#1d5fa8'); ring(79, '#f7fbff'); ring(40, '#c62f3b'); ring(15, '#f7fbff');
  c.strokeStyle = 'rgba(20,60,110,.35)'; c.lineWidth = 1.5;
  [HOUSE_R, 79, 40].forEach(rad => { c.beginPath(); c.arc(TEE_X, CY, rad, 0, 7); c.stroke(); });
  // lines: centre, tee, hog (red), back, hack
  c.lineWidth = 2; c.strokeStyle = 'rgba(30,80,140,.45)';
  c.beginPath(); c.moveTo(SHEET.x0, CY); c.lineTo(SHEET.x1, CY); c.stroke();
  c.beginPath(); c.moveTo(TEE_X, SHEET.y0); c.lineTo(TEE_X, SHEET.y1); c.stroke();
  c.strokeStyle = 'rgba(198,47,59,.75)'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(HOG_X, SHEET.y0); c.lineTo(HOG_X, SHEET.y1); c.stroke();
  c.strokeStyle = 'rgba(30,80,140,.6)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(BACK_X, SHEET.y0); c.lineTo(BACK_X, SHEET.y1); c.stroke();
  c.fillStyle = '#274b73';
  c.fillRect(HACK_X - 16, CY - 26, 7, 52);                       // the hack
  c.fillStyle = 'rgba(39,75,115,.85)'; c.font = '700 13px "Avenir Next",sans-serif';
  c.fillText('HOG LINE', HOG_X, SHEET.y0 + 18);
  c.fillText('BACK LINE', BACK_X, SHEET.y0 + 18);
  c.fillText('TEE', TEE_X, SHEET.y1 - 10);
  // wooden side boards with a soft shadow onto the ice
  const wood = c.createLinearGradient(0, SHEET.y0 - 12, 0, SHEET.y0);
  wood.addColorStop(0, '#6b4a2f'); wood.addColorStop(1, '#4c331f');
  c.fillStyle = wood;
  c.fillRect(SHEET.x0 - 10, SHEET.y0 - 12, SHEET.x1 - SHEET.x0 + 20, 12);
  c.fillRect(SHEET.x0 - 10, SHEET.y1, SHEET.x1 - SHEET.x0 + 20, 12);
  c.fillRect(SHEET.x0 - 12, SHEET.y0 - 12, 12, SHEET.y1 - SHEET.y0 + 24);
  c.fillRect(SHEET.x1, SHEET.y0 - 12, 12, SHEET.y1 - SHEET.y0 + 24);
  const sh = c.createLinearGradient(0, SHEET.y0, 0, SHEET.y0 + 26);
  sh.addColorStop(0, 'rgba(20,50,90,.28)'); sh.addColorStop(1, 'rgba(20,50,90,0)');
  c.fillStyle = sh; c.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, 26);
})();
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function panel(x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(8,20,38,' + (alpha ?? 0.93) + ')';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(150,200,245,.35)'; ctx.lineWidth = 1; ctx.stroke();
}
function text(t, x, y, size, col, align, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px "Avenir Next","Segoe UI",system-ui,sans-serif';
  ctx.fillStyle = col || '#eaf4ff'; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(t, x, y);
}

function drawStone(x, y, team, angle, opts) {
  opts = opts || {};
  const T = TEAMS[team];
  ctx.save(); ctx.translate(x, y);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  ctx.fillStyle = 'rgba(15,40,75,.30)';                          // contact shadow
  ctx.beginPath(); ctx.ellipse(3, 6, STONE_R * 1.02, STONE_R * 0.82, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(-5, -6, 3, 0, 0, STONE_R + 2);
  g.addColorStop(0, '#f2f5f7'); g.addColorStop(0.55, '#c9d2d9'); g.addColorStop(1, '#7e8b96');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(60,75,90,.55)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = T.main;                                        // coloured band
  ctx.beginPath(); ctx.arc(0, 0, STONE_R - 3.5, 0, 7); ctx.fill();
  const g2 = ctx.createRadialGradient(-4, -5, 2, 0, 0, STONE_R - 3);
  g2.addColorStop(0, T.light); g2.addColorStop(0.6, T.main); g2.addColorStop(1, T.dark);
  ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, STONE_R - 3.5, 0, 7); ctx.fill();
  ctx.rotate(angle || 0);                                        // handle, shows the turn
  ctx.strokeStyle = '#e8edf1'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
  ctx.fillStyle = T.handle;
  roundRect(ctx, -3.4, -3.4, 6.8, 6.8, 2); ctx.fill();
  ctx.restore();
  if (opts.ring) {
    ctx.strokeStyle = opts.ring; ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(x, y, STONE_R + 6, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
}
function drawSweepers(s) {
  // two club sweepers skating ahead of the stone, brooms working the ice
  const sp = Math.hypot(s.vx, s.vy); if (sp < 8) return;
  const ux = s.vx / sp, uy = s.vy / sp, px = -uy, py = ux;
  for (const side of [-1, 1]) {
    const bx = s.x + ux * 40 + px * side * 27, by = s.y + uy * 40 + py * side * 27;
    const wob = Math.sin(G.time * 22 + side * 2) * 7;
    ctx.strokeStyle = TEAMS[s.team].dark; ctx.lineWidth = 6.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - ux * 19, by - uy * 19 + 6); ctx.stroke();  // body lean
    ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(bx + 3, by - 4, 7.4, 0, 7); ctx.fill();      // head
    ctx.fillStyle = TEAMS[s.team].main; ctx.beginPath(); ctx.arc(bx + 3, by - 7, 7.6, Math.PI, 7); ctx.fill(); // cap
    const hx = bx + ux * 23 + px * wob * 0.4, hy = by + uy * 16 + py * wob * 0.4;
    ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx, by + 2); ctx.lineTo(hx, hy); ctx.stroke();                      // broom shaft
    ctx.fillStyle = '#d8b25c';
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    roundRect(ctx, -15, -4, 30, 8, 4); ctx.fill(); ctx.restore();                                   // brush head
  }
}

function drawHUD() {
  buttons.length = 0;
  /* scoreboard */
  panel(18, 14, 560, 92);
  text('BUTTON & BROOM', 36, 36, 19, '#ffffff', 'left', 800);
  text('END ' + Math.min(G.end, ENDS) + ' / ' + ENDS + '   ·   ' + DIFF[G.difficulty].name, 36, 60, 13, '#9fc6ee', 'left', 700);
  const colX = i => 300 + i * 34;
  for (let i = 0; i < ENDS; i++) text(String(i + 1), colX(i), 32, 12, '#7fa8cf', 'center', 700);
  text('TOT', colX(ENDS) + 8, 32, 12, '#ffd166', 'center', 800);
  for (let t = 0; t < 2; t++) {
    const y = 56 + t * 26;
    ctx.fillStyle = TEAMS[t].main; ctx.beginPath(); ctx.arc(196, y, 8, 0, 7); ctx.fill();
    text(TEAMS[t].name, 212, y, 14, '#eaf4ff', 'left', 800);
    if (G.hammer === t) {  // hammer marker
      ctx.save(); ctx.translate(272, y); ctx.rotate(-0.6);
      ctx.fillStyle = '#d8b25c'; ctx.fillRect(-2, -2, 14, 4);
      ctx.fillStyle = '#c9d2d9'; ctx.fillRect(9, -6, 7, 12); ctx.restore();
    }
    for (let i = 0; i < ENDS; i++) {
      const v = G.endScores[t][i];
      text(v === undefined ? '·' : String(v), colX(i), y, 15, v ? '#ffffff' : '#5f7f9f', 'center', 700);
    }
    text(String(G.score[t]), colX(ENDS) + 8, y, 19, '#ffd166', 'center', 800);
  }
  /* stones remaining + turn */
  panel(596, 14, 300, 92);
  for (let t = 0; t < 2; t++) {
    const y = 40 + t * 34;
    text(TEAMS[t].club.toUpperCase(), 614, y, 12, '#9fc6ee', 'left', 800);
    for (let i = 0; i < STONES_PER_END; i++) {
      const x = 700 + i * 30;
      if (i < stonesLeft(t)) drawStone(x, y, t, i * 0.7, {});
      else { ctx.strokeStyle = 'rgba(150,190,230,.35)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.stroke(); }
    }
  }
  const turnTxt = G.mode === 'title' ? 'WELCOME TO THE CLUB'
    : G.mode === 'matchEnd' ? 'MATCH COMPLETE'
    : G.mode === 'endScore' ? 'END ' + G.end + ' SCORED'
    : (G.turn === 0 ? 'YOUR STONE' : 'RIVAL TO THROW') + (G.hammer === G.turn && stonesLeft(G.turn) === 1 ? ' · HAMMER STONE' : '');
  panel(914, 14, 348, 92);
  text(turnTxt, 1088, 42, 17, G.turn === 0 && G.mode !== 'title' ? '#ff9d94' : '#ffd166', 'center', 800);
  const shot = shotStone();
  text(shot ? 'Shot stone: ' + TEAMS[shot.team].club + ' (' + Math.round(Math.hypot(shot.x - TEE_X, shot.y - CY)) + ' from button)'
            : 'House is open — draw to the button', 1088, 70, 13.5, '#cfe6ff', 'center', 600);
  /* bottom bar: message + controls */
  panel(18, 640, 1244, 64);
  text(G.messageT > 0 ? G.message : defaultHint(), 38, 672, 16, '#eaf4ff', 'left', 600);
  text('Q/E handle · hold = weight · sweep = hold · H help · M sound · R restart', 1242, 672, 12.5, '#7fa8cf', 'right', 600);
  if (G.bannerT > 0 && G.mode !== 'title') {
    ctx.globalAlpha = clamp(G.bannerT, 0, 1);
    panel(390, 574, 500, 44, 0.78);
    text(G.banner, 640, 597, 17, '#ffd166', 'center', 800);
    ctx.globalAlpha = 1;
  }
}
function defaultHint() {
  if (G.mode === 'aim') return 'Aim with the mouse. Q/E sets the handle — the stone curls that way as it slows.';
  if (G.mode === 'charge') return 'Release to throw. Watch the weight zones: guard, draw, takeout.';
  if (G.mode === 'slide') return G.active && G.active.team === 0 ? 'Hold mouse / Space to sweep: farther and straighter. Let go to let it curl.' : 'Rival stone running…';
  if (G.mode === 'aiWait') return 'The rival skip is reading the house…';
  return 'Button & Broom curling club.';
}
function drawAimAndPower() {
  if (G.mode !== 'aim' && G.mode !== 'charge') return;
  if (G.shotScene === 'house' || G.shotScene === 'score') return;
  const d = G.delivery;
  // predicted curl path (ghost simulation, no collisions)
  let x = d.x, y = d.y;
  const speed = G.mode === 'charge' ? 150 + G.power * 300 : 259;
  let vx = Math.cos(G.aimAngle) * speed, vy = Math.sin(G.aimAngle) * speed;
  ctx.fillStyle = '#14509c';
  for (let i = 0; i < 220; i++) {
    const sp = Math.hypot(vx, vy); if (sp < 3) break;
    const curl = G.spin * clamp(620 / (sp + 55), 0, 9.5);
    vx += (-vy / sp) * curl * 0.05; vy += (vx / sp) * curl * 0.05;
    const nsp = Math.max(0, sp - FRICTION * 0.05); vx *= nsp / sp; vy *= nsp / sp;
    x += vx * 0.05; y += vy * 0.05;
    if (i % 4 === 0) { ctx.globalAlpha = 0.75 - i / 320; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
  ctx.beginPath(); ctx.arc(x, y, STONE_R + 3, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  text('ghost finish', x, y - 30, 11.5, '#ffe1a1', 'center', 700);
  drawStone(d.x, d.y, 0, G.spin * 0.5, { ring: 'rgba(255,209,102,.95)' });
  // handle indicator
  panel(430, 574, 210, 52);
  text('HANDLE', 448, 600, 12, '#9fc6ee', 'left', 800);
  text(G.spin < 0 ? '◀ in-turn' : 'out-turn ▶', 622, 600, 16, '#ffd166', 'right', 800);
  // weight meter with zones
  const mx = 660, my = 574, mw = 430, mh = 52;
  panel(mx, my, mw, mh);
  text('WEIGHT', mx + 18, my + 26, 12, '#9fc6ee', 'left', 800);
  const bx = mx + 92, bw = mw - 112;
  const zones = [[0, 0.30, '#3d7ab8', 'GUARD'], [0.30, 0.58, '#3fae6a', 'DRAW'], [0.58, 0.82, '#e39a1d', 'HIT'], [0.82, 1, '#c62f3b', 'PEEL']];
  for (const [a, b, col, lab] of zones) {
    ctx.fillStyle = col; ctx.globalAlpha = 0.55;
    ctx.fillRect(bx + a * bw, my + 12, (b - a) * bw, 16); ctx.globalAlpha = 1;
    text(lab, bx + (a + b) / 2 * bw, my + 40, 10.5, '#cfe6ff', 'center', 800);
  }
  if (G.mode === 'charge') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, my + 12, G.power * bw, 16);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(bx + G.power * bw - 2, my + 8, 4, 24);
  }
}
function bigButton(x, y, w, h, label, sub, fn, hot) {
  ctx.fillStyle = hot ? '#c62f3b' : 'rgba(20,48,79,.92)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = hot ? '#ff9d94' : 'rgba(150,200,245,.5)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(label, x + w / 2, y + h / 2 - (sub ? 11 : 0), 19, '#ffffff', 'center', 800);
  if (sub) text(sub, x + w / 2, y + h / 2 + 15, 12.5, '#cfe6ff', 'center', 600);
  buttons.push({ x, y, w, h, fn });
}
function drawOverlays() {
  if (G.help) {
    panel(300, 120, 680, 440, 0.94);
    text('HOW TO CURL', 640, 162, 28, '#ffd166', 'center', 800);
    const lines = [
      'A match is ' + ENDS + ' ends. Each end, both skips throw ' + STONES_PER_END + ' stones, alternating.',
      'Only one team scores per end: one point for every stone of theirs',
      'closer to the button than the rival’s best. Closest stone wins the end.',
      '',
      'MOUSE aim · Q / E choose the handle (curl direction)',
      'HOLD mouse or Space to charge the weight, RELEASE to throw.',
      'While your stone slides, HOLD to sweep: it runs farther and straighter.',
      'Release the sweep and the handle takes it — curl grows as it slows.',
      '',
      'House rules: a stone stopping short of the hog line (untouched)',
      'or fully past the back line is removed. The scoring team gives up',
      'the hammer (last stone); a blank end keeps it where it is.',
      '',
      'Draw to the button, guard your shot stone, or call the takeout.',
      'Press H to close.',
    ];
    lines.forEach((l, i) => text(l, 640, 206 + i * 24, 16, '#eaf4ff', 'center', 600));
    return;
  }
  if (G.mode === 'title') {
    ctx.fillStyle = 'rgba(5,13,26,.45)'; ctx.fillRect(0, 0, W, H);
    panel(290, 128, 700, 452, 0.92);
    text('BUTTON & BROOM', 640, 196, 52, '#ffffff', 'center', 800);
    text('C U R L I N G   C L U B', 640, 238, 17, '#ffd166', 'center', 800);
    text('Four ends against the Amber skip. Draw, guard, take out —', 640, 282, 17, '#cfe6ff', 'center', 600);
    text('and mind the handle: every stone curls as it slows.', 640, 308, 17, '#cfe6ff', 'center', 600);
    DIFF.forEach((d, i) => {
      bigButton(360 + i * 196, 344, 180, 74, d.name, 'press ' + (i + 1),
        () => { G.difficulty = i; resetMatch(); }, i === 1);
    });
    text('Mouse aim · Q/E handle · hold & release to throw · hold to sweep · H for rules', 640, 462, 14.5, '#9fc6ee', 'center', 600);
    drawStone(452, 516, 0, 0.6, {}); drawStone(828, 516, 1, -0.6, {});
    text('Crimson (you)', 452, 548, 13, '#ff9d94', 'center', 700);
    text('Amber (rival)', 828, 548, 13, '#ffd166', 'center', 700);
  }
  if (G.mode === 'endScore' || G.mode === 'matchEnd') {
    ctx.fillStyle = 'rgba(5,13,26,.38)'; ctx.fillRect(0, 0, W, H);
    panel(150, 196, 560, 300, 0.94);
    if (G.mode === 'endScore') {
      text('END ' + G.end + ' COMPLETE', 430, 248, 30, '#ffd166', 'center', 800);
      text(G.lastEndText, 430, 296, 19, '#ffffff', 'center', 700);
      text('Crimson ' + G.score[0] + '  —  ' + G.score[1] + ' Amber', 430, 342, 24, '#eaf4ff', 'center', 800);
      text(TEAMS[G.hammer].name + ' will have the hammer in end ' + (G.end + 1) + '.', 430, 380, 15, '#9fc6ee', 'center', 600);
      bigButton(310, 408, 240, 58, 'NEXT END', 'Enter', advanceAfterEnd, true);
    } else {
      const title = G.winner === -1 ? 'A DRAWN MATCH' : G.winner === 0 ? 'YOU WIN THE MATCH!' : 'AMBER TAKES IT';
      text(title, 430, 252, 34, G.winner === 0 ? '#7ee2a0' : '#ffd166', 'center', 800);
      text(G.lastEndText, 430, 298, 16, '#cfe6ff', 'center', 600);
      text('Crimson ' + G.score[0] + '  —  ' + G.score[1] + ' Amber', 430, 346, 30, '#ffffff', 'center', 800);
      bigButton(290, 396, 280, 58, 'BACK TO CLUBHOUSE', 'Enter', advanceAfterEnd, true);
    }
  }
}
function render() {
  ctx.save();
  if (G.shake > 0.2) ctx.translate((rnd() - 0.5) * G.shake, (rnd() - 0.5) * G.shake);
  if (G.shotScene === 'house') {           // close-up camera for the house screenshot
    ctx.translate(640, 372); ctx.scale(1.72, 1.72); ctx.translate(-TEE_X + 30, -CY);
  }
  ctx.drawImage(iceLayer, 0, 0);
  // brush trail: polished streaks where the sweepers worked
  for (const m of G.brushMarks) {
    ctx.fillStyle = 'rgba(255,255,255,' + (m.a * 0.5) + ')';
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.w, 13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(170,215,250,' + (m.a * 0.35) + ')';
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.w * 0.7, 8, 0, 0, 7); ctx.fill();
  }
  for (const s of G.stones) {              // stone trails
    for (const p of s.trail) {
      ctx.fillStyle = 'rgba(120,170,220,' + p.a * 0.35 + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 7); ctx.fill();
    }
  }
  const counting = new Set(G.counting || []);
  for (const s of G.stones) {
    if (s.state === 'out') { drawStone(s.x, s.y, s.team, s.angle, { alpha: 0.35 }); continue; }
    drawStone(s.x, s.y, s.team, s.angle,
      counting.has(s) && (G.mode === 'endScore' || G.mode === 'matchEnd') ? { ring: '#7ee2a0' } : {});
  }
  if (G.mode === 'aiWait' || (G.mode === 'slide' && G.active && G.active.team === 1)) {
    if (G.mode === 'aiWait') drawStone(HACK_X, CY, 1, -0.5, { ring: 'rgba(255,209,102,.9)' });
  }
  if (G.active && G.sweeping && G.active.team === 0) drawSweepers(G.active);
  if (G.shotScene === 'slide' && G.active) drawSweepers(G.active);
  for (const p of G.particles) {
    ctx.fillStyle = 'rgba(255,255,255,' + clamp(p.life, 0, 0.9) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  drawAimAndPower();
  ctx.restore();
  drawHUD();
  drawOverlays();
}

/* ---------- update ---------- */
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.033, (now - lastT) / 1000); lastT = now;
  G.time += dt;
  if (G.messageT > 0) G.messageT -= dt;
  if (G.bannerT > 0) G.bannerT -= dt;
  G.shake *= Math.pow(0.001, dt);
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }
  G.particles = G.particles.filter(p => p.life > 0);
  for (const m of G.brushMarks) m.a = Math.max(0.16, m.a - dt * 0.05);
  for (const s of G.stones) for (const p of s.trail) p.a = Math.max(0, p.a - dt * 0.25);

  if (!G.shotScene) {
    if (G.mode === 'aim' || G.mode === 'charge') {
      const dx = mouse.x - HACK_X, dy = mouse.y - CY;
      if (dx > 30) G.aimAngle = clamp(Math.atan2(dy, dx), -0.32, 0.32);
      if (keys.ArrowUp) G.aimAngle -= dt * 0.12;
      if (keys.ArrowDown) G.aimAngle += dt * 0.12;
      G.aimAngle = clamp(G.aimAngle, -0.32, 0.32);
    }
    if (G.mode === 'charge') {
      G.power += G.chargeDir * dt * 0.85;
      if (G.power >= 1) { G.power = 1; G.chargeDir = -1; }
      if (G.power <= 0) { G.power = 0; G.chargeDir = 1; }
    }
    if (G.mode === 'aiWait') {
      G.aiTimer -= dt;
      if (G.aiTimer <= 0 && G.aiPlan) throwStone(1, G.aiPlan.angle, G.aiPlan.speed, G.aiPlan.spin);
    }
    if (G.mode === 'slide') {
      G.sweeping = !!(mouse.down || keys.Space) && G.active && G.active.team === 0;
      const sub = 4;
      for (let i = 0; i < sub; i++) stepPhysics(dt / sub);
      const sp = G.active ? Math.hypot(G.active.vx, G.active.vy) : 0;
      AudioBox.setSlide(sp / 1400, G.sweeping);
      if (allStopped()) { AudioBox.setSlide(0, false); setTimeout(() => { if (G.mode === 'settle') nextTurn(); }, 650); G.mode = 'settle'; }
    }
  }
  render();
}

/* ---------- screenshot scenes (?shot=aim|slide|house|score) ----------
   Real game states, posed so the maker can capture honest screenshots. */
function poseStone(x, y, team, angle) {
  const s = { x, y, vx: 0, vy: 0, team, spin: 1, angle: angle || 0, state: 'live', trail: [], hit: true };
  G.stones.push(s); return s;
}
function setupShot(name) {
  G.shotScene = name; G.difficulty = 1;
  G.end = 2; G.hammer = 0; G.score = [2, 1]; G.endScores = [[2], [1]];
  G.bannerT = 0; G.messageT = 99;
  if (name === 'aim') {
    poseStone(TEE_X - 26, CY - 30, 1, 0.8); poseStone(TEE_X + 44, CY + 38, 0, -0.4);
    poseStone(TEE_X - 88, CY + 52, 0, 1.9); poseStone(HOG_X + 74, CY - 8, 1, 0.2);
    poseStone(TEE_X + 8, CY - 84, 1, 2.6);
    G.thrown = [2, 3]; G.turn = 0; placeDeliveryStone();
    G.mode = 'charge'; G.power = 0.36; G.spin = 1;
    G.aimAngle = Math.atan2(CY - 58 - CY, TEE_X - HACK_X);
    G.message = 'Draw weight, out-turn handle: curling around the guard to the button.';
  } else if (name === 'slide') {
    poseStone(TEE_X - 20, CY + 24, 1, 0.5); poseStone(TEE_X + 52, CY - 34, 0, 1.2);
    poseStone(HOG_X + 70, CY + 6, 1, -0.8);
    const s = poseStone(612, CY - 34, 0, 0.9);
    s.vx = 168; s.vy = 9; G.active = s; G.sweeping = true;
    for (let i = 0; i < 46; i++) {
      const t = i / 46, x = 300 + t * 300, y = CY - 58 + t * 24 + Math.sin(t * 5) * 3;
      s.trail.push({ x, y, a: 0.1 + t * 0.3 });
      G.brushMarks.push({ x: x + 26, y, a: 0.18 + t * 0.4, w: 26 + (i % 5) * 4 });
    }
    G.thrown = [3, 3]; G.turn = 0; G.mode = 'slide';
    G.message = 'Hurry hard! Sweeping carries the stone farther and holds it straighter.';
  } else if (name === 'house') {
    poseStone(TEE_X - 12, CY - 16, 0, 0.7); poseStone(TEE_X + 30, CY + 26, 0, 2.1);
    poseStone(TEE_X - 48, CY + 40, 1, -0.5); poseStone(TEE_X + 66, CY - 52, 1, 1.4);
    poseStone(TEE_X - 96, CY - 30, 0, 0.1); poseStone(TEE_X + 12, CY + 88, 1, 2.9);
    poseStone(HOG_X + 88, CY - 4, 1, 0.9);
    G.thrown = [5, 5]; G.turn = 0; G.mode = 'aim'; placeDeliveryStone();
    G.message = 'Crimson lying two. One stone each to come — hammer still to play.';
  } else if (name === 'score') {
    const a = poseStone(TEE_X - 14, CY - 18, 0, 0.7), b = poseStone(TEE_X + 34, CY + 30, 0, 2.0);
    poseStone(TEE_X - 58, CY + 52, 1, -0.6); poseStone(TEE_X + 78, CY - 44, 1, 1.1);
    poseStone(HOG_X + 80, CY + 2, 1, 0.3); poseStone(TEE_X - 104, CY - 66, 0, 1.8);
    G.counting = [a, b];
    G.end = 2; G.score = [4, 1]; G.endScores = [[2, 2], [1, 0]]; G.hammer = 1;
    G.thrown = [6, 6]; G.turn = 1; G.mode = 'endScore';
    G.lastEndText = 'YOU score 2 points.';
    G.message = 'Two Crimson stones closer than Amber’s best — that is the end.';
  }
}
(function init() {
  const q = new URLSearchParams(location.search);
  const shot = q.get('shot');
  if (shot && ['aim', 'slide', 'house', 'score'].includes(shot)) setupShot(shot);
  else { G.mode = 'title'; G.hammer = 1; G.turn = 0; G.message = 'Pick a level to start the match. H shows the rules.'; G.messageT = 99; }
  window.__buttonBroom = G;   // handy for automated play-testing
  requestAnimationFrame(frame);
})();
