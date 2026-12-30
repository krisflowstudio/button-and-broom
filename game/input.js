'use strict';
/* input.js: mouse aim, hold-to-charge weight, hold-to-sweep, keyboard
   handle / skip call / help / sound / restart, clickable buttons. */

const mouse = { x: TEE_X, y: CY, down: false };
const keys = {};
const buttons = [];
let chargeHeld = false;

function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
function pressStart(p) {
  AudioBox.ensure();
  mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  if (handleClick(p.x, p.y)) return;
  if (G.mode === 'aim') { G.mode = 'charge'; G.power = 0; G.chargeDir = 1; chargeHeld = true; }
}
function pressEnd() {
  mouse.down = false;
  if (G.mode === 'charge' && chargeHeld) releaseThrow();
  chargeHeld = false;
}
canvas.addEventListener('mousemove', e => { const p = toGame(e); mouse.x = p.x; mouse.y = p.y; });
canvas.addEventListener('mousedown', e => pressStart(toGame(e)));
window.addEventListener('mouseup', pressEnd);
canvas.addEventListener('touchstart', e => { e.preventDefault(); pressStart(toGame(e.touches[0])); }, { passive: false });
canvas.addEventListener('touchmove', e => { e.preventDefault(); const p = toGame(e.touches[0]); mouse.x = p.x; mouse.y = p.y; }, { passive: false });
canvas.addEventListener('touchend', e => { e.preventDefault(); pressEnd(); }, { passive: false });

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
    if (e.code === 'KeyT' && G.mode === 'aim') takeSuggestedCall();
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
function handleClick(x, y) {
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { AudioBox.click(); b.fn(); return true; }
  }
  return false;
}
