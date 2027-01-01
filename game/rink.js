'use strict';
/* rink.js: the arena painted once — crowd, banners, boards, light
   beams, pebbled ice with centre crest and skate scuffs, house rings
   with foot labels, hog/back lines and wooden bumpers. */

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
  // centre-ice club crest, worn into the pebble
  c.save(); c.translate(520, CY); c.globalAlpha = 0.10;
  c.strokeStyle = '#14509c'; c.lineWidth = 5;
  c.beginPath(); c.arc(0, 0, 86, 0, 7); c.stroke();
  c.beginPath(); c.arc(0, 0, 58, 0, 7); c.stroke();
  c.fillStyle = '#14509c'; c.font = '800 30px "Avenir Next",sans-serif';
  c.fillText('B&B', 0, 2); c.font = '700 13px "Avenir Next",sans-serif';
  c.fillText('CURLING CLUB', 0, 30); c.restore(); c.globalAlpha = 1;
  // skate scuffs around the hack and house
  for (let i = 0; i < 34; i++) {
    const cx = r() < 0.5 ? HACK_X + r() * 130 : TEE_X + (r() - 0.5) * 300;
    const cy2 = CY + (r() - 0.5) * 240;
    c.strokeStyle = 'rgba(120,165,215,.16)'; c.lineWidth = 1.3;
    c.beginPath(); c.arc(cx, cy2, 8 + r() * 22, r() * 6, r() * 6 + 1.1); c.stroke();
  }
  // arena light beams raking down onto the sheet
  for (const lx of [300, 640, 980]) {
    const beam = c.createLinearGradient(lx, 0, lx + 60, SHEET.y1);
    beam.addColorStop(0, 'rgba(255,244,200,.22)'); beam.addColorStop(1, 'rgba(255,244,200,0)');
    c.fillStyle = beam; c.beginPath();
    c.moveTo(lx - 26, 0); c.lineTo(lx + 26, 0);
    c.lineTo(lx + 190, SHEET.y1); c.lineTo(lx - 130, SHEET.y1); c.closePath(); c.fill();
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.ellipse(lx, 6, 30, 7, 0, 0, 7); c.fill();
  }
  const sh = c.createLinearGradient(0, SHEET.y0, 0, SHEET.y0 + 26);
  sh.addColorStop(0, 'rgba(20,50,90,.28)'); sh.addColorStop(1, 'rgba(20,50,90,0)');
  c.fillStyle = sh; c.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, 26);
})();

