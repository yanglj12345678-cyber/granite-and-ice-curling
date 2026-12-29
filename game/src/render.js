// All drawing: arena, pebbled sheet, house rings, granite stones, brush trails, HUD.
import { BACK_LINE_X, HACK, HOG_LINE_X, HOUSE, SHEET, STONE_RADIUS, TEAMS, VIEW, weightLabel } from './config.js';

let pebblePattern = null;

function makePebble(ctx) {
  const tile = document.createElement('canvas');
  tile.width = 140;
  tile.height = 140;
  const t = tile.getContext('2d');
  t.fillStyle = '#dceef7';
  t.fillRect(0, 0, 140, 140);
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 520; i++) {
    const x = rand() * 140;
    const y = rand() * 140;
    const r = 0.8 + rand() * 1.7;
    t.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(150,190,215,0.35)';
    t.beginPath();
    t.arc(x, y, r, 0, Math.PI * 2);
    t.fill();
  }
  pebblePattern = ctx.createPattern(tile, 'repeat');
}

export function drawScene(ctx, state, now) {
  if (!pebblePattern) makePebble(ctx);
  drawArena(ctx, now);
  drawSheet(ctx);
  drawHouse(ctx);
  drawTrails(ctx, state);
  if (state.phase === 'aim' && state.aimPreview) drawAimPreview(ctx, state);
  for (const stone of state.stones) if (stone.active) drawStone(ctx, stone, state);
  if (state.phase === 'aim') drawHackStone(ctx, state);
  drawBrush(ctx, state, now);
  drawParticles(ctx, state);
  drawHud(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state, now);
  if (state.banner) drawBanner(ctx, state.banner);
}

function drawArena(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0b1d33');
  grad.addColorStop(0.5, '#12314f');
  grad.addColorStop(1, '#081627');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Crowd sparkle in the stands above and below the sheet.
  let seed = 987654;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 260; i++) {
    const top = i < 130;
    const x = rand() * VIEW.width;
    const y = top ? 8 + rand() * 52 : VIEW.height - 58 + rand() * 50;
    const twinkle = 0.35 + 0.3 * Math.sin(now / 700 + i * 1.7);
    ctx.fillStyle = `rgba(190,220,245,${twinkle})`;
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('GRANITE & ICE CURLING CLUB', 38, 42);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(190,220,245,0.8)';
  ctx.fillText('Est. 2026 · Sheet 1 · Championship ice', 38, 64);
}

function drawSheet(ctx) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = pebblePattern;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 16);
  ctx.fill();
  ctx.restore();
  const sheen = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(90,150,200,0.16)');
  ctx.fillStyle = sheen;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 16);
  ctx.fill();
  ctx.strokeStyle = '#7fb2d9';
  ctx.lineWidth = 3;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 16);
  ctx.stroke();
  // Centre line, hog lines, tee line, back line.
  ctx.strokeStyle = 'rgba(40,90,140,0.45)';
  ctx.lineWidth = 2;
  line(ctx, SHEET.left + 10, HOUSE.y, SHEET.right - 10, HOUSE.y);
  ctx.strokeStyle = 'rgba(215,38,61,0.75)';
  ctx.lineWidth = 7;
  line(ctx, HOG_LINE_X, SHEET.top + 6, HOG_LINE_X, SHEET.bottom - 6);
  ctx.strokeStyle = 'rgba(40,90,140,0.55)';
  ctx.lineWidth = 3;
  line(ctx, HOUSE.x, SHEET.top + 6, HOUSE.x, SHEET.bottom - 6);
  line(ctx, BACK_LINE_X, SHEET.top + 6, BACK_LINE_X, SHEET.bottom - 6);
  line(ctx, 300, SHEET.top + 6, 300, SHEET.bottom - 6);
  ctx.fillStyle = 'rgba(40,90,140,0.8)';
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', HOG_LINE_X, SHEET.top - 8);
  ctx.fillText('TEE', HOUSE.x, SHEET.top - 8);
  ctx.fillText('BACK LINE', BACK_LINE_X, SHEET.top - 8);
  // The hack: two rubber footholds the thrower pushes from.
  ctx.fillStyle = '#22303c';
  roundRect(ctx, HACK.x - 34, HACK.y - 26, 16, 52, 5);
  ctx.fill();
  ctx.fillStyle = '#3c5468';
  roundRect(ctx, HACK.x - 30, HACK.y - 22, 8, 44, 4);
  ctx.fill();
}

function drawHouse(ctx) {
  const ringColors = ['#2f6fb2', '#f4f9fc', '#d7263d', '#f4f9fc'];
  HOUSE.radii.forEach((radius, i) => {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#12314f';
  ctx.fill();
}

function drawTrails(ctx, state) {
  for (const stone of state.stones) {
    if (stone.trail.length < 2) continue;
    ctx.strokeStyle = stone.team === 'red' ? 'rgba(215,38,61,0.20)' : 'rgba(244,180,0,0.25)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
    for (const point of stone.trail) ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }
  // Brush trail: pale swept streaks left on the pebble, fading slowly.
  for (const mark of state.brushMarks) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.fillStyle = `rgba(255,255,255,${0.34 * mark.life})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawAimPreview(ctx, state) {
  const points = state.aimPreview;
  ctx.fillStyle = 'rgba(18,49,79,0.75)';
  points.forEach((point) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  const end = points[points.length - 1];
  ctx.strokeStyle = TEAMS[state.turnTeam].color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE_RADIUS + 4, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.fillStyle = 'rgba(10,30,50,0.30)';
  ctx.beginPath();
  ctx.ellipse(4, 6, STONE_RADIUS, STONE_RADIUS * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  const granite = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_RADIUS + 2);
  granite.addColorStop(0, '#9fb4c0');
  granite.addColorStop(0.55, '#5d7280');
  granite.addColorStop(1, '#33424d');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,30,45,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Running band and the coloured handle, turning with the stone's spin.
  ctx.rotate(stone.angle);
  ctx.strokeStyle = 'rgba(230,242,250,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS - 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = team.color;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = team.light;
  roundRect(ctx, -11, -4.5, 22, 3.5, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = team.dark;
  ctx.fill();
  ctx.restore();
  if (state && state.shotStone === stone) {
    ctx.strokeStyle = 'rgba(255,215,64,0.95)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_RADIUS + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawHackStone(ctx, state) {
  drawStone(ctx, { team: state.turnTeam, x: HACK.x, y: HACK.y, angle: state.spin * 0.5 }, null);
  // Curl arrow showing which way the stone will break.
  ctx.save();
  ctx.translate(HACK.x + 44, HACK.y - 52);
  ctx.strokeStyle = TEAMS[state.turnTeam].color;
  ctx.fillStyle = TEAMS[state.turnTeam].color;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 17, state.spin > 0 ? -2.4 : 2.4, state.spin > 0 ? 0.7 : -0.7, state.spin < 0);
  ctx.stroke();
  const tipAngle = state.spin > 0 ? 0.7 : -0.7;
  const tipX = Math.cos(tipAngle) * 17;
  const tipY = Math.sin(tipAngle) * 17;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - 9, tipY - state.spin * 3);
  ctx.lineTo(tipX - 2, tipY + state.spin * 9);
  ctx.closePath();
  ctx.fill();
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.spin > 0 ? 'CURLS DOWN' : 'CURLS UP', 0, 38);
  ctx.restore();
}

function drawBrush(ctx, state, now) {
  if (!state.sweeping || !state.sweepPoint) return;
  const { x, y } = state.sweepPoint;
  const wag = Math.sin(now / 38) * 13;
  ctx.save();
  ctx.translate(x, y + wag);
  ctx.rotate(-0.5);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  line(ctx, 0, 0, 66, -58);
  ctx.fillStyle = '#f4b400';
  roundRect(ctx, -26, -7, 52, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#2f6fb2';
  roundRect(ctx, -26, 2, 52, 5, 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(18,49,79,0.85)';
  ctx.lineWidth = 5;
  const label = 'SWEEP!';
  ctx.strokeText(label, x, y - 74);
  ctx.fillText(label, x, y - 74);
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.fillStyle = `rgba(255,255,255,${0.75 * p.life})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, state) {
  // Scoreboard card, top right: ends, per-end score, total, hammer.
  const cardX = 872;
  const cardY = 14;
  const cardW = 372;
  const cardH = 86;
  ctx.fillStyle = 'rgba(8,22,39,0.88)';
  roundRect(ctx, cardX, cardY, cardW, cardH, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,178,217,0.7)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, cardX, cardY, cardW, cardH, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bcd9f2';
  ctx.font = '700 13px Verdana, sans-serif';
  ctx.fillText(`END ${Math.min(state.end, state.totalEnds)} / ${state.totalEnds}`, cardX + 62, cardY + 24);
  ctx.fillStyle = '#ffd740';
  ctx.fillText(`HAMMER: ${TEAMS[state.hammer].name}`, cardX + 196, cardY + 24);
  ctx.fillStyle = '#bcd9f2';
  ctx.fillText(state.mode === 'ai' ? ['CLUB', 'LEAGUE', 'CHAMPIONSHIP'][state.difficulty] : '2 PLAYERS', cardX + 318, cardY + 24);
  drawScoreRow(ctx, state, 'red', cardX, cardY + 48);
  drawScoreRow(ctx, state, 'yellow', cardX, cardY + 74);
  drawStonesLeft(ctx, state);
  drawMessage(ctx, state);
  if (state.phase === 'aim') drawPowerMeter(ctx, state);
}

function drawScoreRow(ctx, state, teamId, cardX, y) {
  const team = TEAMS[teamId];
  ctx.textAlign = 'left';
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(cardX + 24, y - 5, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px Verdana, sans-serif';
  ctx.fillText(team.name, cardX + 40, y);
  ctx.textAlign = 'center';
  ctx.font = '700 15px Verdana, sans-serif';
  for (let e = 0; e < state.totalEnds; e++) {
    const value = state.endScores[e] ? state.endScores[e][teamId] : null;
    ctx.fillStyle = e + 1 === state.end ? '#ffd740' : '#bcd9f2';
    ctx.fillText(value === null ? '·' : String(value), cardX + 150 + e * 34, y);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px Verdana, sans-serif';
  ctx.fillText(String(state.score[teamId]), cardX + 150 + state.totalEnds * 34 + 16, y + 1);
  if (state.hammer === teamId) {
    ctx.font = '15px Verdana, sans-serif';
    ctx.fillText('🔨', cardX + 128, y);
  }
}

function drawStonesLeft(ctx, state) {
  for (const teamId of ['red', 'yellow']) {
    const y = teamId === 'red' ? 646 : 682;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px Verdana, sans-serif';
    ctx.fillText(`${TEAMS[teamId].name} stones`, 38, y + 5);
    for (let i = 0; i < 8; i++) {
      const x = 178 + i * 34;
      const left = i < state.stonesLeft[teamId];
      ctx.globalAlpha = left ? 1 : 0.22;
      drawStone(ctx, { team: teamId, x, y, angle: 0.4 }, null);
      ctx.globalAlpha = 1;
    }
    if (state.turnTeam === teamId && (state.phase === 'aim' || state.phase === 'sliding')) {
      ctx.fillStyle = '#ffd740';
      ctx.font = '900 16px Verdana, sans-serif';
      ctx.fillText('◀ THROWING', 178 + 8 * 34 + 8, y + 5);
    }
  }
}

function drawMessage(ctx, state) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText(state.message, VIEW.width / 2, 700);
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(188,217,242,0.9)';
  ctx.fillText(state.hint, 438, 92);
}

function drawPowerMeter(ctx, state) {
  const x = 612;
  const y = 640;
  const w = 392;
  const h = 20;
  ctx.fillStyle = 'rgba(8,22,39,0.85)';
  roundRect(ctx, x - 12, y - 30, w + 24, 66, 10);
  ctx.fill();
  ctx.fillStyle = '#bcd9f2';
  ctx.font = '800 13px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WEIGHT', x, y - 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd740';
  ctx.fillText(weightLabel(state.aimSpeed), x + w, y - 10);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#39b36b');
  grad.addColorStop(0.55, '#f4b400');
  grad.addColorStop(1, '#d7263d');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  const frac = (state.aimSpeed - 205) / (545 - 205);
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(14, w * frac), h, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GUARD', x + w * 0.16, y + h + 15);
  ctx.fillText('DRAW', x + w * 0.38, y + h + 15);
  ctx.fillText('TEE', x + w * 0.58, y + h + 15);
  ctx.fillText('TAKE-OUT', x + w * 0.86, y + h + 15);
}

function drawTitle(ctx, state, now) {
  ctx.fillStyle = 'rgba(6,17,30,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const panelX = 70;
  const panelY = 128;
  ctx.fillStyle = 'rgba(8,22,39,0.92)';
  roundRect(ctx, panelX, panelY, 560, 470, 20);
  ctx.fill();
  ctx.strokeStyle = '#f4b400';
  ctx.lineWidth = 2.5;
  roundRect(ctx, panelX, panelY, 560, 470, 20);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd740';
  ctx.font = '900 54px Georgia, serif';
  ctx.fillText('GRANITE & ICE', panelX + 280, panelY + 78);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 700 24px Georgia, serif';
  ctx.fillText('Championship Curling', panelX + 280, panelY + 116);
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillStyle = '#bcd9f2';
  const lines = [
    'Draw to the button. Guard your shot rock.',
    'Peel the rival out of the house — and sweep',
    'hard to bend the line when it matters.',
    '',
    'Mouse aims · hold & release sets the weight',
    'Q / E chooses the curl · hold SPACE to sweep',
  ];
  lines.forEach((lineText, i) => ctx.fillText(lineText, panelX + 280, panelY + 158 + i * 26));
  state.buttons.forEach((button, i) => {
    const pulse = button.primary ? 0.5 + 0.5 * Math.sin(now / 320) : 0;
    ctx.fillStyle = button.primary ? `rgb(${215 + pulse * 30},38,61)` : 'rgba(47,111,178,0.9)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 19px Verdana, sans-serif';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 7);
    void i;
  });
}

function drawBanner(ctx, banner) {
  ctx.fillStyle = 'rgba(6,17,30,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(8,22,39,0.95)';
  roundRect(ctx, 340, 238, 600, 244, 20);
  ctx.fill();
  ctx.strokeStyle = '#ffd740';
  ctx.lineWidth = 2.5;
  roundRect(ctx, 340, 238, 600, 244, 20);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd740';
  ctx.font = '900 42px Georgia, serif';
  ctx.fillText(banner.title, VIEW.width / 2, 312);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Verdana, sans-serif';
  banner.lines.forEach((lineText, i) => ctx.fillText(lineText, VIEW.width / 2, 356 + i * 32));
  ctx.fillStyle = '#bcd9f2';
  ctx.font = '700 16px Verdana, sans-serif';
  ctx.fillText(banner.footer, VIEW.width / 2, 452);
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
