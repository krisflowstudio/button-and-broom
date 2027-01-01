'use strict';
/* rival.js: the Amber skip reads the house and calls draw, guard or
   takeout; turn flow, end scoring, hammer rotation, commentary. */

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
  } else if (G.end >= 3 && G.score[1] > G.score[0] && guards.length && guardZoneOpen() && rnd() < 0.7) {
    kind = 'takeout'; tx = guards[0].x; ty = guards[0].y; extra = 190;   // peel the guard, protect the lead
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
    takeout: G.end >= 3 && G.score[1] > G.score[0] ? 'Rival peels your guard — protecting the lead!' : 'Rival calls the takeout — hit weight!',
  };
  return { kind, angle, speed, spin, call: calls[kind] };
}

function commentaryAfterShot(thrower) {
  const shot = shotStone();
  if (!shot) return thrower === 0 ? 'Through the house — no score lying.' : 'Rival leaves the house open.';
  const d = Math.round(Math.hypot(shot.x - TEE_X, shot.y - CY));
  if (shot.team === thrower && d < 34) return thrower === 0
    ? 'Buried on the button! The crowd loves it.' : 'Rival buries one on the button.';
  if (shot.team === thrower) return (thrower === 0 ? 'Shot stone is yours. ' : 'Rival holds shot. ') + lyingSituation();
  return (thrower === 0 ? 'Still Amber shot. ' : 'You still hold shot. ') + lyingSituation();
}

function nextTurn() {
  const thrower = G.turn;
  if (thrower === 0) gradePlayerShot();
  applyHouseRules();
  G.active = null; G.sweeping = false;
  AudioBox.setSlide(0, false);
  if (stonesLeft(0) === 0 && stonesLeft(1) === 0) { finishEnd(); return; }
  G.turn = 1 - G.turn;
  if (stonesLeft(G.turn) === 0) G.turn = 1 - G.turn;
  placeDeliveryStone();
  if (G.turn === 0) {
    G.mode = 'aim';
    say(commentaryAfterShot(thrower) + ' Your stone — T takes the skip’s call.');
  } else {
    G.mode = 'aiWait'; G.aiTimer = 1.15; G.aiPlan = planAIShot();
    say(commentaryAfterShot(thrower) + ' ' + G.aiPlan.call);
  }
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
  if (r.team === 0 && r.points >= 2) AudioBox.crowdSwell();
  if (G.end >= ENDS) {
    G.winner = G.score[0] === G.score[1] ? -1 : (G.score[0] > G.score[1] ? 0 : 1);
    G.mode = 'matchEnd';
  } else G.mode = 'endScore';
}

/* Grade every player stone like a skip would: buried draws and clean
   takeouts earn marks; the match report at the end shows the average. */
function gradePlayerShot() {
  const shot = shotStone();
  G.stats.shots++;
  let grade = 'C', pts = 1, note = 'in play';
  if (shot && shot.team === 0) {
    const d = Math.hypot(shot.x - TEE_X, shot.y - CY);
    if (d < 34) { grade = 'A+'; pts = 5; note = 'buried on the button'; G.stats.buried++; }
    else if (d < 62) { grade = 'A'; pts = 4; note = 'shot stone, well covered'; }
    else { grade = 'B'; pts = 3; note = 'lying shot'; }
  } else if (G.touched && shot && shot.team === 1) {
    grade = 'B-'; pts = 2; note = 'made contact, still Amber shot';
  } else if (!shot) { grade = 'D'; pts = 0; note = 'through the house'; }
  if (G.touched && shot && shot.team === 0) G.stats.takeouts++;
  G.stats.gradePoints += pts;
  G.lastGrade = grade + ' · ' + note;
  G.gradeT = 3.2;
}
function matchReport() {
  if (!G.stats.shots) return '';
  const avg = G.stats.gradePoints / G.stats.shots;
  const letter = avg >= 4.2 ? 'A' : avg >= 3.4 ? 'B' : avg >= 2.4 ? 'C' : 'D';
  return 'Skip grade ' + letter + ' · ' + G.stats.buried + ' buried · ' + G.stats.takeouts + ' takeouts';
}
