'use strict';
/* ============================================================
   BUTTON & BROOM — an original curling club game.
   core.js: sheet geometry, teams, match state, shot calling.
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
let seed = 1234567;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function gauss() { return (rnd() + rnd() + rnd() - 1.5) / 1.5; } // ~[-1,1]

/* ---------- game state ---------- */
const G = {
  mode: 'title',            // title | aim | charge | slide | settle | aiWait | endScore | matchEnd
  difficulty: 1,            // 0 club, 1 league, 2 championship
  end: 1, hammer: 1,        // team index holding last stone
  score: [0, 0], endScores: [[], []],
  stones: [],               // {x,y,vx,vy,team,spin,angle,state:'live'|'out',trail:[]}
  thrown: [0, 0], turn: 0,  // team to throw
  aimAngle: 0, spin: 1, power: 0, chargeDir: 1, powerHint: -1,
  active: null,             // stone currently sliding
  sweeping: false, touched: false,
  message: '', messageT: 0, banner: '', bannerT: 0,
  aiTimer: 0, aiPlan: null, time: 0, shake: 0,
  particles: [], brushMarks: [], help: false, shotScene: null,
  lastEndText: '', winner: -1, counting: [],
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
  G.stones = []; G.thrown = [0, 0]; G.active = null; G.counting = [];
  G.brushMarks = []; G.particles = [];
  G.turn = 1 - G.hammer;                       // non-hammer throws first
  placeDeliveryStone();
  G.mode = G.turn === 0 ? 'aim' : 'aiWait';
  G.aiTimer = 1.1; G.aiPlan = null;
  banner('END ' + G.end + '  ·  ' + TEAMS[G.hammer].name + ' HAS THE HAMMER');
}
function placeDeliveryStone() {
  G.delivery = { x: HACK_X, y: CY, team: G.turn, angle: 0 };
  G.aimAngle = 0;
  G.spin = 1; G.power = 0; G.powerHint = -1;
}
function banner(t) { G.banner = t; G.bannerT = 2.6; }
function say(t) { G.message = t; G.messageT = 3.6; }
function stonesLeft(team) { return STONES_PER_END - G.thrown[team]; }
function liveStones() { return G.stones.filter(s => s.state === 'live'); }

/* Who is lying what right now: the provisional score of the end. */
function lyingSituation() {
  const r = scoreEnd();
  if (r.team === -1) return 'House open — nobody lying.';
  return TEAMS[r.team].club + ' lying ' + r.points +
    (r.team === G.hammer ? ' with hammer' : ' — stealing') + '.';
}

/* The skip's suggested call for the player's stone: draw, guard or
   takeout, with a target on the ice. Press T to take the call. */
function suggestedShot() {
  const shot = shotStone();
  if (shot && shot.team === 1) {
    const d = Math.hypot(shot.x - TEE_X, shot.y - CY);
    if (d < 92) return { kind: 'TAKEOUT', tx: shot.x, ty: shot.y, power: 0.72,
      label: 'Skip calls: take out the Amber shot stone' };
    return { kind: 'DRAW', tx: TEE_X - 10, ty: CY + (shot.y < CY ? 44 : -44), power: 0.44,
      label: 'Skip calls: draw around it to the button' };
  }
  if (shot && shot.team === 0 && stonesLeft(0) > 1) {
    return { kind: 'GUARD', tx: HOG_X + 72, ty: CY + (shot.y - CY) * 0.4, power: 0.22,
      label: 'Skip calls: guard your shot stone' };
  }
  return { kind: 'DRAW', tx: TEE_X, ty: CY, power: 0.44,
    label: 'Skip calls: draw to the button' };
}
function takeSuggestedCall() {
  const s = suggestedShot();
  const spin = s.ty > CY + 6 ? -1 : 1;
  G.spin = spin;
  const aimY = s.ty - spin * (s.kind === 'TAKEOUT' ? 12 : 32);
  G.aimAngle = clamp(Math.atan2(aimY - CY, s.tx - HACK_X), -0.32, 0.32);
  G.powerHint = s.power;
  say(s.label + ' — hold to charge to the marker, release to throw.');
}
