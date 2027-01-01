'use strict';
/* main.js: the frame loop (aim, charge, AI wait, sliding physics,
   sweep stamina), posed screenshot scenes of real game states, boot.
   Round 3: cover is the takeout impact moment, sweepers at full size. */

let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.033, (now - lastT) / 1000); lastT = now;
  G.time += dt;
  if (G.messageT > 0) G.messageT -= dt;
  if (G.gradeT > 0) G.gradeT -= dt;
  G.stamina = clamp(G.stamina + (G.sweeping ? -dt * 0.34 : dt * 0.16), 0, 1);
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
      if (!G.aiPlan) G.aiPlan = planAIShot();
      if (G.aiTimer <= 0) throwStone(1, G.aiPlan.angle, G.aiPlan.speed, G.aiPlan.spin);
    }
    if (G.mode === 'slide') {
      G.sweeping = !!(mouse.down || keys.Space) && G.active && G.active.team === 0;
      const sub = 4;
      for (let i = 0; i < sub; i++) stepPhysics(dt / sub);
      const sp = G.active ? Math.hypot(G.active.vx, G.active.vy) : 0;
      AudioBox.setSlide(sp / 1400, G.sweeping);
      if (allStopped()) {
        AudioBox.setSlide(0, false);
        G.mode = 'settle';
        setTimeout(() => { if (G.mode === 'settle') nextTurn(); }, 650);
      }
    }
  }
  render();
}

/* ---------- screenshot scenes (?shot=cover|aim|house|score) ----------
   Real game states, posed so the maker can capture honest screenshots.
   The cover shows the whole game at a glance: sheet from above, house
   with both teams' stones, sweepers and brush trail, end/hammer/score. */
function poseStone(x, y, team, angle) {
  const s = { x, y, vx: 0, vy: 0, team, spin: 1, angle: angle || 0, state: 'live', trail: [], hit: true };
  G.stones.push(s); return s;
}
function poseBrushTrail(s, x0, y0, x1, y1) {
  for (let i = 0; i < 52; i++) {
    const t = i / 52, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * 5) * 3;
    s.trail.push({ x, y, a: 0.1 + t * 0.3 });
    G.brushMarks.push({ x: x + 26, y, a: 0.2 + t * 0.42, w: 26 + (i % 5) * 4 });
  }
}
function setupShot(name) {
  G.shotScene = name; G.difficulty = 1;
  G.end = 2; G.hammer = 0; G.score = [2, 1]; G.endScores = [[2], [1]];
  G.iceName = ICE_CONDITIONS[1].name; G.iceFriction = ICE_CONDITIONS[1].friction;
  G.bannerT = 0; G.messageT = 99;
  if (name === 'cover') {
    // The takeout impact: Crimson stone cracking into the Amber shot
    // stone, ice spray flying, sweepers at full stretch, house loaded.
    poseStone(TEE_X + 42, CY + 36, 0, -0.4); poseStone(TEE_X - 16, CY + 52, 0, 1.1);
    poseStone(TEE_X - 86, CY + 54, 0, 1.9); poseStone(HOG_X + 76, CY + 86, 1, 0.2);
    poseStone(TEE_X + 10, CY - 86, 1, 2.6); poseStone(TEE_X - 72, CY - 68, 1, 0.8);
    const victim = poseStone(TEE_X - 84, CY - 26, 1, 0.8);
    victim.vx = 120; victim.vy = -46;
    const s = poseStone(TEE_X - 120, CY - 18, 0, 0.9);
    s.vx = 210; s.vy = 8; G.active = s; G.sweeping = true; G.stamina = 0.72;
    poseBrushTrail(s, 330, CY - 58, TEE_X - 138, CY - 20);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2, v = 30 + rnd() * 150;
      G.particles.push({ x: TEE_X - 100, y: CY - 22, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.4 + rnd() * 0.7, r: 1.2 + rnd() * 2.6 });
    }
    G.shake = 2.4; G.lastGrade = 'A · clean takeout'; G.gradeT = 99;
    G.thrown = [4, 3]; G.turn = 0; G.mode = 'slide';
    G.message = 'CRACK! The takeout lands — Crimson lying two, hammer still in hand.';
  } else if (name === 'aim') {
    poseStone(TEE_X - 26, CY - 30, 1, 0.8); poseStone(TEE_X + 44, CY + 38, 0, -0.4);
    poseStone(TEE_X - 88, CY + 52, 0, 1.9); poseStone(HOG_X + 74, CY - 8, 1, 0.2);
    poseStone(TEE_X + 8, CY - 84, 1, 2.6);
    G.thrown = [2, 3]; G.turn = 0; placeDeliveryStone();
    G.mode = 'charge'; G.power = 0.66; G.spin = 1; G.powerHint = 0.72;
    G.aimAngle = Math.atan2(-44, TEE_X - HACK_X);
    G.message = 'Skip calls the takeout: hit weight, ghost line onto the Amber shot stone.';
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
  if (shot && ['cover', 'aim', 'house', 'score'].includes(shot)) setupShot(shot);
  else { G.mode = 'title'; G.hammer = 1; G.turn = 0; G.message = 'Pick a level to start the match. H shows the rules.'; G.messageT = 99; }
  window.__buttonBroom = G;   // handy for automated play-testing
  requestAnimationFrame(frame);
})();
