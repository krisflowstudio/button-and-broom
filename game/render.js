'use strict';
/* render.js: the rink from above — pebbled ice, house rings, crowd and
   sponsor boards painted once; stones with granite shading and handles,
   skating sweepers with a polished brush trail, scoreboard with end,
   hammer and score, weight meter, title / help / end overlays. */

const iceLayer = document.createElement('canvas'); iceLayer.width = W; iceLayer.height = H;
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
(function paintIce() {
  const c = iceLayer.getContext('2d');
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
  const boards = ['BUTTON & BROOM', 'GRANITE CO.', 'PEBBLE ICE', 'HURRY HARD!', 'SWEEP!', 'EST. 2026'];
  c.font = '700 17px "Avenir Next","Segoe UI",sans-serif'; c.textAlign = 'center';
  boards.forEach((t, i) => {
    const x = 150 + i * 196;
    c.fillStyle = i % 2 ? '#14304f' : '#1a3d63';
    roundRect(c, x - 92, 116, 184, 26, 5); c.fill();
    c.fillStyle = 'rgba(210,232,255,.92)'; c.fillText(t, x, 134);
  });
  const ice = c.createLinearGradient(0, SHEET.y0, 0, SHEET.y1);
  ice.addColorStop(0, '#dceefb'); ice.addColorStop(0.45, '#f4faff'); ice.addColorStop(1, '#d3e7f7');
  c.fillStyle = ice; c.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  // diagonal arena-light sheen across the sheet
  const sheen = c.createLinearGradient(SHEET.x0, SHEET.y0, SHEET.x1, SHEET.y1);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,.20)');
  sheen.addColorStop(0.58, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.82, 'rgba(190,220,250,.16)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sheen; c.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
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
  const ring = (rad, col) => { c.fillStyle = col; c.beginPath(); c.arc(TEE_X, CY, rad, 0, 7); c.fill(); };
  ring(HOUSE_R, '#1d5fa8'); ring(79, '#f7fbff'); ring(40, '#c62f3b'); ring(15, '#f7fbff');
  c.strokeStyle = 'rgba(20,60,110,.35)'; c.lineWidth = 1.5;
  [HOUSE_R, 79, 40].forEach(rad => { c.beginPath(); c.arc(TEE_X, CY, rad, 0, 7); c.stroke(); });
  c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '800 12px "Avenir Next",sans-serif';
  c.fillText('12', TEE_X, CY - HOUSE_R + 16);
  c.fillStyle = 'rgba(30,80,140,.8)';
  c.fillText('8', TEE_X, CY - 79 + 15);
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.fillText('4', TEE_X, CY - 40 + 14);
  c.lineWidth = 2; c.strokeStyle = 'rgba(30,80,140,.45)';
  c.beginPath(); c.moveTo(SHEET.x0, CY); c.lineTo(SHEET.x1, CY); c.stroke();
  c.beginPath(); c.moveTo(TEE_X, SHEET.y0); c.lineTo(TEE_X, SHEET.y1); c.stroke();
  c.strokeStyle = 'rgba(198,47,59,.75)'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(HOG_X, SHEET.y0); c.lineTo(HOG_X, SHEET.y1); c.stroke();
  c.strokeStyle = 'rgba(30,80,140,.6)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(BACK_X, SHEET.y0); c.lineTo(BACK_X, SHEET.y1); c.stroke();
  c.fillStyle = '#274b73';
  c.fillRect(HACK_X - 16, CY - 26, 7, 52);
  c.fillStyle = 'rgba(39,75,115,.85)'; c.font = '700 13px "Avenir Next",sans-serif';
  c.fillText('HOG LINE', HOG_X, SHEET.y0 + 18);
  c.fillText('BACK LINE', BACK_X, SHEET.y0 + 18);
  c.fillText('TEE', TEE_X, SHEET.y1 - 10);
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
  ctx.fillStyle = 'rgba(15,40,75,.30)';
  ctx.beginPath(); ctx.ellipse(3, 6, STONE_R * 1.02, STONE_R * 0.82, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(-5, -6, 3, 0, 0, STONE_R + 2);
  g.addColorStop(0, '#f2f5f7'); g.addColorStop(0.55, '#c9d2d9'); g.addColorStop(1, '#7e8b96');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(60,75,90,.55)'; ctx.lineWidth = 1; ctx.stroke();
  const g2 = ctx.createRadialGradient(-4, -5, 2, 0, 0, STONE_R - 3);
  g2.addColorStop(0, T.light); g2.addColorStop(0.6, T.main); g2.addColorStop(1, T.dark);
  ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, STONE_R - 3.5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(-5, -7, 4.6, 2.6, -0.6, 0, 7); ctx.fill();   // ice-light glint
  ctx.rotate(angle || 0);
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

/* Two sweepers skating ahead of the stone: legs driving, jackets in team
   colours, brooms scrubbing the ice in front of the running band. */
function drawSweepers(s) {
  const sp = Math.hypot(s.vx, s.vy); if (sp < 8) return;
  const ux = s.vx / sp, uy = s.vy / sp, px = -uy, py = ux;
  const T = TEAMS[s.team];
  for (const side of [-1, 1]) {
    const bx = s.x + ux * 42 + px * side * 28, by = s.y + uy * 42 + py * side * 28;
    const stride = Math.sin(G.time * 13 + side * 2.4) * 9;
    const scrub = Math.sin(G.time * 24 + side * 2) * 8;
    ctx.lineCap = 'round';
    // skating legs
    ctx.strokeStyle = '#22344d'; ctx.lineWidth = 5.4;
    ctx.beginPath(); ctx.moveTo(bx, by + 4);
    ctx.lineTo(bx - ux * 16 + px * stride * 0.5, by - uy * 16 + 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, by + 4);
    ctx.lineTo(bx - ux * 8 - px * stride * 0.5, by - uy * 8 + 15); ctx.stroke();
    // jacket torso leaning into the sweep
    ctx.strokeStyle = T.main; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(bx, by + 5); ctx.lineTo(bx + ux * 9, by + uy * 9 - 9); ctx.stroke();
    ctx.strokeStyle = T.dark; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(bx, by + 5); ctx.lineTo(bx + ux * 3, by + uy * 3 - 1); ctx.stroke();
    // head and cap
    const hx = bx + ux * 12, hy = by + uy * 12 - 15;
    ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(hx, hy, 7.2, 0, 7); ctx.fill();
    ctx.fillStyle = T.main; ctx.beginPath(); ctx.arc(hx, hy - 2.4, 7.4, Math.PI, 7); ctx.fill();
    ctx.fillRect(hx - 1, hy - 4.4, 11, 3);
    // arms down the broom shaft to the scrubbing brush head
    const gx = bx + ux * 30 + px * scrub * 0.45, gy = by + uy * 22 + py * scrub * 0.45 + 8;
    ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx + ux * 6, by - 4); ctx.lineTo(gx, gy); ctx.stroke();
    ctx.strokeStyle = T.dark; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(bx + ux * 8, by - 7); ctx.lineTo(bx + ux * 19, by + uy * 12); ctx.stroke();
    ctx.fillStyle = '#d8b25c';
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    roundRect(ctx, -16, -4.4, 32, 8.8, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    roundRect(ctx, -16, 2.6, 32, 2.4, 1.2); ctx.fill();
    ctx.restore();
  }
}

function drawHammerBadge(x, y, team) {
  ctx.fillStyle = team === 0 ? '#c62f3b' : '#e39a1d';
  roundRect(ctx, x, y - 11, 86, 22, 11); ctx.fill();
  ctx.save(); ctx.translate(x + 13, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#5b3a1a'; ctx.fillRect(-2, -2, 13, 4);
  ctx.fillStyle = '#eef3f7'; ctx.fillRect(8, -6, 7, 12); ctx.restore();
  text('HAMMER', x + 52, y + 0.5, 11, '#ffffff', 'center', 800);
}

function drawHUD() {
  buttons.length = 0;
  panel(18, 14, 560, 92);
  text('BUTTON & BROOM', 36, 36, 19, '#ffffff', 'left', 800);
  text('END ' + Math.min(G.end, ENDS) + ' / ' + ENDS + '   ·   ' + DIFF[G.difficulty].name, 36, 60, 13, '#9fc6ee', 'left', 700);
  drawHammerBadge(36, 86, G.hammer);
  text(TEAMS[G.hammer].name + ' throws last', 130, 86, 12, '#9fc6ee', 'left', 700);
  const colX = i => 408 + i * 32;
  for (let i = 0; i < ENDS; i++) text(String(i + 1), colX(i), 32, 12, '#7fa8cf', 'center', 700);
  text('TOT', colX(ENDS) + 8, 32, 12, '#ffd166', 'center', 800);
  for (let t = 0; t < 2; t++) {
    const y = 56 + t * 26;
    ctx.fillStyle = TEAMS[t].main; ctx.beginPath(); ctx.arc(302, y, 8, 0, 7); ctx.fill();
    text(TEAMS[t].name, 318, y, 14, '#eaf4ff', 'left', 800);
    for (let i = 0; i < ENDS; i++) {
      const v = G.endScores[t][i];
      text(v === undefined ? '·' : String(v), colX(i), y, 15, v ? '#ffffff' : '#5f7f9f', 'center', 700);
    }
    text(String(G.score[t]), colX(ENDS) + 8, y, 19, '#ffd166', 'center', 800);
  }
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
  text(turnTxt, 1088, 40, 17, G.turn === 0 && G.mode !== 'title' ? '#ff9d94' : '#ffd166', 'center', 800);
  text(lyingSituation(), 1088, 66, 14.5, '#ffffff', 'center', 700);
  const shot = shotStone();
  text(shot ? 'Shot: ' + TEAMS[shot.team].club + ', ' + Math.round(Math.hypot(shot.x - TEE_X, shot.y - CY)) + ' from button'
            : 'Draw to the button to take shot', 1088, 88, 12.5, '#9fc6ee', 'center', 600);
  panel(18, 640, 1244, 64);
  text(G.messageT > 0 ? G.message : defaultHint(), 38, 672, 16, '#eaf4ff', 'left', 600);
  text('T skip call · Q/E handle · hold = weight · sweep = hold · H help · M sound · R restart', 1242, 672, 12.5, '#7fa8cf', 'right', 600);
  if (G.bannerT > 0 && G.mode !== 'title') {
    ctx.globalAlpha = clamp(G.bannerT, 0, 1);
    panel(390, 574, 500, 44, 0.78);
    text(G.banner, 640, 597, 17, '#ffd166', 'center', 800);
    ctx.globalAlpha = 1;
  }
}
function defaultHint() {
  if (G.mode === 'aim') return 'Aim with the mouse, or press T for the skip’s call. Q/E sets the handle.';
  if (G.mode === 'charge') return 'Release to throw. Watch the weight zones: guard, draw, takeout.';
  if (G.mode === 'slide') return G.active && G.active.team === 0 ? 'Hold mouse / Space to sweep: farther and straighter. Let go to let it curl.' : 'Rival stone running…';
  if (G.mode === 'aiWait') return 'The rival skip is reading the house…';
  return 'Button & Broom curling club.';
}

function drawAimAndPower() {
  if (G.mode !== 'aim' && G.mode !== 'charge') return;
  if (G.shotScene === 'house' || G.shotScene === 'score') return;
  const d = G.delivery;
  // skip's suggested target on the ice
  const sug = suggestedShot();
  ctx.strokeStyle = 'rgba(46,160,90,.95)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(sug.tx, sug.ty, 21, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sug.tx - 27, sug.ty); ctx.lineTo(sug.tx - 12, sug.ty);
  ctx.moveTo(sug.tx + 12, sug.ty); ctx.lineTo(sug.tx + 27, sug.ty);
  ctx.moveTo(sug.tx, sug.ty - 27); ctx.lineTo(sug.tx, sug.ty - 12);
  ctx.moveTo(sug.tx, sug.ty + 12); ctx.lineTo(sug.tx, sug.ty + 27);
  ctx.stroke();
  text(sug.kind + ' (T)', sug.tx, sug.ty - 36, 12, '#1e7a45', 'center', 800);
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
  ctx.strokeStyle = 'rgba(255,170,40,.95)'; ctx.lineWidth = 2.4; ctx.setLineDash([4, 5]);
  ctx.beginPath(); ctx.arc(x, y, STONE_R + 3, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  drawStone(d.x, d.y, 0, G.spin * 0.5, { ring: 'rgba(255,209,102,.95)' });
  panel(430, 574, 210, 52);
  text('HANDLE', 448, 600, 12, '#9fc6ee', 'left', 800);
  text(G.spin < 0 ? '◀ in-turn' : 'out-turn ▶', 622, 600, 16, '#ffd166', 'right', 800);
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
  if (G.powerHint >= 0) {   // skip's called weight marker
    const hx = bx + G.powerHint * bw;
    ctx.fillStyle = '#2ea05a';
    ctx.beginPath(); ctx.moveTo(hx, my + 4); ctx.lineTo(hx - 6, my - 5); ctx.lineTo(hx + 6, my - 5); ctx.closePath(); ctx.fill();
    ctx.fillRect(hx - 1.4, my + 10, 2.8, 20);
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
    panel(300, 110, 680, 470, 0.94);
    text('HOW TO CURL', 640, 150, 28, '#ffd166', 'center', 800);
    const lines = [
      'A match is ' + ENDS + ' ends. Each end, both skips throw ' + STONES_PER_END + ' stones, alternating.',
      'Only one team scores per end: one point for every stone of theirs',
      'closer to the button than the rival’s best. Closest stone wins the end.',
      '',
      'MOUSE aim · Q / E choose the handle (curl direction)',
      'T takes the skip’s suggested call: draw, guard or takeout.',
      'HOLD mouse or Space to charge the weight, RELEASE to throw.',
      'While your stone slides, HOLD to sweep: it runs farther and straighter.',
      'Release the sweep and the handle takes it — curl grows as it slows.',
      '',
      'House rules: a stone stopping short of the hog line (untouched)',
      'or fully past the back line is removed. The scoring team gives up',
      'the hammer (last stone); a blank end keeps it where it is.',
      '',
      'Press H to close.',
    ];
    lines.forEach((l, i) => text(l, 640, 192 + i * 24, 16, '#eaf4ff', 'center', 600));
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
    text('Mouse aim · T skip call · Q/E handle · hold & release · hold to sweep · H rules', 640, 462, 14.5, '#9fc6ee', 'center', 600);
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
  if (G.shotScene === 'house') {
    ctx.translate(640, 372); ctx.scale(1.72, 1.72); ctx.translate(-TEE_X + 30, -CY);
  }
  ctx.drawImage(iceLayer, 0, 0);
  for (const m of G.brushMarks) {          // polished brush trail
    ctx.fillStyle = 'rgba(255,255,255,' + (m.a * 0.55) + ')';
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.w, 13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(170,215,250,' + (m.a * 0.4) + ')';
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.w * 0.7, 8, 0, 0, 7); ctx.fill();
  }
  for (const s of G.stones) {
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
  if (G.mode === 'aiWait') drawStone(HACK_X, CY, 1, -0.5, { ring: 'rgba(255,209,102,.9)' });
  if (G.active && (G.sweeping || G.shotScene === 'slide' || G.shotScene === 'cover')) drawSweepers(G.active);
  for (const p of G.particles) {
    ctx.fillStyle = 'rgba(255,255,255,' + clamp(p.life, 0, 0.9) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  drawAimAndPower();
  ctx.restore();
  drawHUD();
  drawOverlays();
}
