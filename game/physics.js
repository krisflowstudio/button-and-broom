'use strict';
/* physics.js: stone motion — pebble friction, handle curl that grows
   as the stone slows, sweeping that carries it farther and straighter,
   near-elastic granite collisions, hog/back-line house rules, scoring. */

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
    const sweepPower = sweeping ? clamp(G.stamina * 1.6, 0.15, 1) : 0;
    const fr = G.iceFriction * (sweeping ? 1 - 0.48 * sweepPower : 1);
    // handle curl: lateral bend grows as the stone slows, like real ice
    const curl = s.spin * clamp(620 / (sp + 55), 0, 9.5) * (sweeping ? 1 - 0.55 * sweepPower : 1);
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
  collideStones();
  for (const s of liveStones()) {
    if (Math.hypot(s.vx, s.vy) < 2.2) { s.vx = 0; s.vy = 0; }
  }
}

/* Stone-on-stone: equal mass, near-elastic granite. Takeouts, raises
   and freezes all fall out of this one impulse. */
function collideStones() {
  const live = liveStones();
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], b = live[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = STONE_R * 2;
    if (d2 >= min * min || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
    const aProt = isProtectedGuard(a), bProt = isProtectedGuard(b);
    if (aProt && !bProt) { b.x += nx * overlap * 2; b.y += ny * overlap * 2; }
    else if (bProt && !aProt) { a.x -= nx * overlap * 2; a.y -= ny * overlap * 2; }
    else { a.x -= nx * overlap; a.y -= ny * overlap; b.x += nx * overlap; b.y += ny * overlap; }
    const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
    const rel = rvx * nx + rvy * ny;
    if (rel >= 0) continue;
    if (aProt !== bProt) {           // protected guard holds its ground
      const mover = aProt ? b : a, sgn = aProt ? 1 : -1;
      const vn = (mover.vx * nx + mover.vy * ny) * sgn;
      if (vn < 0) { mover.vx -= 1.85 * vn * sgn * nx; mover.vy -= 1.85 * vn * sgn * ny; }
      if (G.messageT <= 0) say('Free Guard Zone — that guard cannot be removed yet.');
    } else {
      const imp = -(1 + 0.93) * rel / 2;
      a.vx -= imp * nx; a.vy -= imp * ny;
      b.vx += imp * nx; b.vy += imp * ny;
    }
    a.hit = b.hit = true; G.touched = true;
    const vol = clamp(-rel / 260, 0.03, 0.5);
    AudioBox.clack(vol);
    if (-rel > 120) { G.shake = Math.min(5, -rel / 60); spawnIce((a.x + b.x) / 2, (a.y + b.y) / 2, 14, 90); }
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

/* Hog-line rule: a stone that stops short of the hog line without
   touching another stone is removed, as is one fully past the back line. */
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
/* Only one team scores: one point per stone closer than the rival's best. */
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
function speedForDistance(d) { return Math.sqrt(2 * G.iceFriction * Math.max(40, d)); }
