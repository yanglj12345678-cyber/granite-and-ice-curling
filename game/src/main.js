// Granite & Ice: match flow, input, sweeping, AI turns, ends, hammer, and scoring.
import { HACK, HOUSE, STONES_PER_TEAM, TEAMS, THROW, VIEW } from './config.js';
import { anyMoving, makeStone, predictPath, stepStones, stoneSpeed } from './physics.js';
import { chooseAiShot, scoreEnd, shotRock } from './ai.js';
import { drawScene } from './render.js';
import { chime, clack, ensureAudio, isMuted, setMuted, updateRumble } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const state = {
  phase: 'title', // title | aim | sliding | banner
  mode: 'ai',
  difficulty: 1,
  totalEnds: 4,
  end: 1,
  hammer: 'yellow',
  turnTeam: 'red',
  stones: [],
  stonesLeft: { red: STONES_PER_TEAM, yellow: STONES_PER_TEAM },
  score: { red: 0, yellow: 0 },
  endScores: [],
  aimAngle: 0,
  aimSpeed: 330,
  spin: 1,
  charging: false,
  chargeDir: 1,
  sweeping: false,
  sweepPoint: null,
  brushMarks: [],
  particles: [],
  message: 'Welcome to the club',
  hint: '',
  banner: null,
  buttons: [],
  shotStone: null,
  aimPreview: null,
  aiTimer: 0,
  aiSweep: false,
  demo: false,
};

const mouse = { x: 900, y: 368, down: false };
let lastTime = performance.now();
let settleTimer = 0;

function otherTeam(team) {
  return team === 'red' ? 'yellow' : 'red';
}

function isHumanTurn() {
  return state.mode === '2p' || state.turnTeam === 'red';
}

function setMessage(message, hint = '') {
  state.message = message;
  state.hint = hint;
  statusLine.textContent = message;
}

function startMatch(mode, difficulty, totalEnds) {
  state.mode = mode;
  state.difficulty = difficulty;
  state.totalEnds = totalEnds;
  state.end = 1;
  state.score = { red: 0, yellow: 0 };
  state.endScores = [];
  state.hammer = 'yellow'; // the rival holds last stone in the first end
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.stonesLeft = { red: STONES_PER_TEAM, yellow: STONES_PER_TEAM };
  state.turnTeam = otherTeam(state.hammer); // hammer team throws last
  state.banner = null;
  state.brushMarks = [];
  beginAim();
}

function beginAim() {
  state.phase = 'aim';
  state.charging = false;
  state.aimAngle = 0;
  state.aimSpeed = 330;
  state.spin = state.turnTeam === 'red' ? 1 : -1;
  state.shotStone = shotRock(state.stones, 'red') || shotRock(state.stones, 'yellow');
  const who = state.mode === 'ai' && state.turnTeam === 'yellow' ? 'Rival skip is reading the ice…' : `${TEAMS[state.turnTeam].name} to throw`;
  setMessage(`End ${state.end} — ${who}`, isHumanTurn() ? 'Move mouse to aim · hold mouse to charge weight · release to throw · Q/E curl' : '');
  state.aiTimer = 1.15;
  refreshPreview();
}

function refreshPreview() {
  if (state.phase !== 'aim' || !isHumanTurn()) {
    state.aimPreview = null;
    return;
  }
  state.aimPreview = predictPath(HACK, state.aimAngle, state.aimSpeed, state.spin, state.stones);
}

function throwStone(angle, speed, spin, call) {
  const stone = makeStone(state.turnTeam, HACK.x, HACK.y);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.thrown = true;
  state.stones.push(stone);
  state.stonesLeft[state.turnTeam] -= 1;
  state.phase = 'sliding';
  state.aimPreview = null;
  state.aiSweep = Math.random() < 0.75;
  settleTimer = 0;
  setMessage(call || `${TEAMS[state.turnTeam].name} stone away!`, isHumanTurn() ? 'Hold SPACE or mouse to SWEEP — farther and straighter!' : '');
}

function finishThrow() {
  state.sweeping = false;
  state.sweepPoint = null;
  const thrown = state.stonesLeft.red + state.stonesLeft.yellow;
  if (thrown === 0) {
    finishEnd();
    return;
  }
  state.turnTeam = otherTeam(state.turnTeam);
  beginAim();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const row = { red: 0, yellow: 0 };
  if (result.team) {
    row[result.team] = result.points;
    state.score[result.team] += result.points;
    state.hammer = otherTeam(result.team); // scored-against team gets hammer
  }
  state.endScores.push(row);
  state.phase = 'banner';
  const matchOver = state.end >= state.totalEnds;
  const title = result.team ? `${TEAMS[result.team].name} scores ${result.points}` : 'Blank end';
  const lines = [
    `End ${state.end} complete · RED ${state.score.red} — ${state.score.yellow} YELLOW`,
    result.team ? `${TEAMS[state.hammer].name} takes the hammer next end` : `${TEAMS[state.hammer].name} keeps the hammer`,
  ];
  if (matchOver) {
    const winner = state.score.red === state.score.yellow ? null : state.score.red > state.score.yellow ? 'red' : 'yellow';
    state.banner = {
      title: winner ? `🏆 ${TEAMS[winner].name} WINS ${state.score[winner]}–${state.score[otherTeam(winner)]}` : '🤝 HONOURS EVEN',
      lines: [`Final after ${state.totalEnds} ends · RED ${state.score.red} — ${state.score.yellow} YELLOW`, winner === 'red' && state.mode === 'ai' ? 'The club trophy is yours, skip!' : 'Great game — the ice remembers.'],
      footer: 'Click for a rematch',
    };
    chime(winner === 'red');
  } else {
    state.banner = { title, lines, footer: `Click to start end ${state.end + 1}` };
    chime(result.team === 'red');
  }
  setMessage(title, '');
}

function advanceBanner() {
  if (state.end >= state.totalEnds) {
    state.phase = 'title';
    state.banner = null;
    setupTitle();
    return;
  }
  state.end += 1;
  startEnd();
}

function setupTitle() {
  state.phase = 'title';
  state.banner = null;
  // A lively sheet behind the title: both teams in the house, brush trail on the ice.
  if (!state.demo) seedShowcaseStones();
  const bx = 150;
  state.buttons = [
    { label: '▶  PLAY vs RIVAL · LEAGUE', x: bx, y: 468, w: 400, h: 48, primary: true, action: () => startMatch('ai', 1, 4) },
    { label: 'CLUB (easy)', x: bx, y: 528, w: 126, h: 42, action: () => startMatch('ai', 0, 4) },
    { label: 'CHAMPIONSHIP', x: bx + 137, y: 528, w: 152, h: 42, action: () => startMatch('ai', 2, 6) },
    { label: '2 PLAYERS', x: bx + 300, y: 528, w: 100, h: 42, action: () => startMatch('2p', 1, 4) },
  ];
  setMessage('Granite & Ice — championship curling', '4 ends · 8 stones each · hammer throws last');
}

function seedShowcaseStones() {
  state.stones = [];
  const spots = [
    ['red', HOUSE.x - 18, HOUSE.y + 26], ['yellow', HOUSE.x + 52, HOUSE.y - 38],
    ['red', HOUSE.x + 96, HOUSE.y + 62], ['yellow', HOUSE.x - 88, HOUSE.y - 54],
    ['red', HOUSE.x - 210, HOUSE.y + 8], ['yellow', HOUSE.x + 24, HOUSE.y + 104],
    ['red', HOUSE.x - 330, HOUSE.y - 66], ['yellow', HOUSE.x - 150, HOUSE.y + 118],
  ];
  for (const [team, x, y] of spots) {
    const stone = makeStone(team, x, y);
    stone.angle = Math.random() * 3;
    state.stones.push(stone);
  }
  state.stonesLeft = { red: 4, yellow: 4 };
  state.score = { red: 3, yellow: 2 };
  state.endScores = [{ red: 2, yellow: 0 }, { red: 0, yellow: 2 }];
  state.end = 3;
  state.hammer = 'red';
  state.turnTeam = 'red';
  state.shotStone = shotRock(state.stones, 'red');
  state.brushMarks = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    state.brushMarks.push({ x: 560 + t * 430, y: 430 - Math.sin(t * 2.4) * 60 - t * 40, angle: -0.16, life: 0.35 + t * 0.65 });
  }
}

// ---- input ---------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  mouse.x = point.x;
  mouse.y = point.y;
  if (state.phase === 'aim' && isHumanTurn() && !state.charging) {
    const angle = Math.atan2(mouse.y - HACK.y, Math.max(220, mouse.x - HACK.x));
    state.aimAngle = Math.max(-THROW.maxAngle, Math.min(THROW.maxAngle, angle));
    refreshPreview();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const point = canvasPoint(event);
  mouse.down = true;
  if (state.phase === 'title') {
    const button = state.buttons.find((b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
    if (button) button.action();
    return;
  }
  if (state.phase === 'banner') {
    advanceBanner();
    return;
  }
  if (state.phase === 'aim' && isHumanTurn()) {
    state.charging = true;
    state.chargeDir = 1;
    state.aimSpeed = THROW.minSpeed;
  }
});

window.addEventListener('pointerup', () => {
  mouse.down = false;
  if (state.phase === 'aim' && state.charging && isHumanTurn()) {
    state.charging = false;
    throwStone(state.aimAngle, state.aimSpeed, state.spin);
  }
});

const keys = new Set();
window.addEventListener('keydown', (event) => {
  ensureAudio();
  keys.add(event.key.toLowerCase());
  if (state.phase === 'aim' && isHumanTurn()) {
    if (event.key.toLowerCase() === 'q') state.spin = -1;
    if (event.key.toLowerCase() === 'e') state.spin = 1;
    if (event.key === 'ArrowLeft') state.aimAngle = Math.max(-THROW.maxAngle, state.aimAngle - 0.004);
    if (event.key === 'ArrowRight') state.aimAngle = Math.min(THROW.maxAngle, state.aimAngle + 0.004);
    if (event.key === 'ArrowUp') state.aimSpeed = Math.min(THROW.maxSpeed, state.aimSpeed + 8);
    if (event.key === 'ArrowDown') state.aimSpeed = Math.max(THROW.minSpeed, state.aimSpeed - 8);
    if (event.key === 'Enter') throwStone(state.aimAngle, state.aimSpeed, state.spin);
    refreshPreview();
  }
  if (event.key.toLowerCase() === 'm') setMuted(!isMuted());
  if (event.key.toLowerCase() === 'r' && state.phase !== 'title') setupTitle();
  if (event.key === ' ') event.preventDefault();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

// ---- main loop -------------------------------------------------------------
function update(dt, now) {
  if (state.charging) {
    state.aimSpeed += state.chargeDir * 300 * dt;
    if (state.aimSpeed >= THROW.maxSpeed) { state.aimSpeed = THROW.maxSpeed; state.chargeDir = -1; }
    if (state.aimSpeed <= THROW.minSpeed) { state.aimSpeed = THROW.minSpeed; state.chargeDir = 1; }
    refreshPreview();
  }
  if (state.phase === 'aim' && !isHumanTurn()) {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const shot = chooseAiShot(state);
      state.spin = shot.spin;
      throwStone(shot.angle, shot.speed, shot.spin, `Rival: ${shot.call}`);
    }
  }
  if (state.phase === 'sliding') {
    const moving = state.stones.filter((s) => s.active && stoneSpeed(s) > 8);
    const lead = moving.sort((a, b) => stoneSpeed(b) - stoneSpeed(a))[0];
    const humanSweep = isHumanTurn() && (keys.has(' ') || mouse.down);
    const aiSweepNow = !isHumanTurn() && state.aiSweep && lead && lead.x > 620 && lead.x < HOUSE.x + 60;
    state.sweeping = Boolean(lead && (humanSweep || aiSweepNow));
    state.sweepPoint = state.sweeping && lead ? { x: lead.x + 34, y: lead.y, steer: humanSweep } : null;
    if (state.sweeping && lead) {
      state.brushMarks.push({ x: lead.x + 30, y: lead.y + (Math.random() - 0.5) * 16, angle: Math.atan2(lead.vy, lead.vx), life: 1 });
      if (state.brushMarks.length > 220) state.brushMarks.shift();
      for (let i = 0; i < 3; i++) {
        state.particles.push({ x: lead.x + 26, y: lead.y + (Math.random() - 0.5) * 30, vx: 40 + Math.random() * 60, vy: (Math.random() - 0.5) * 70, size: 1.6 + Math.random() * 2.4, life: 1 });
      }
    }
    const events = [];
    const steps = 3;
    for (let i = 0; i < steps; i++) stepStones(state.stones, dt / steps, state.sweepPoint, events);
    for (const event of events) {
      if (event.type === 'clack') {
        clack(event.strength);
        for (let i = 0; i < 8; i++) {
          state.particles.push({ x: event.x, y: event.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, size: 1.4 + Math.random() * 2, life: 0.8 });
        }
      }
    }
    const fastest = Math.max(0, ...state.stones.map((s) => (s.active ? stoneSpeed(s) : 0)));
    updateRumble(fastest / 520, state.sweeping);
    if (!anyMoving(state.stones)) {
      settleTimer += dt;
      if (settleTimer > 0.55) {
        updateRumble(0, false);
        finishThrow();
      }
    } else {
      settleTimer = 0;
    }
  } else {
    updateRumble(0, false);
  }
  for (const mark of state.brushMarks) mark.life = Math.max(0, mark.life - dt * 0.05);
  state.brushMarks = state.brushMarks.filter((m) => m.life > 0.02);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 1.6;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  void now;
}

function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  if (!state.demo) update(dt, now);
  drawScene(ctx, state, now);
  requestAnimationFrame(frame);
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
}
window.addEventListener('resize', resize);
resize();

// Screenshot scenes (?shot=cover|aim|sweep|score) freeze a composed moment of real play.
function setupDemo(shot) {
  state.demo = true;
  seedShowcaseStones();
  if (shot === 'cover') {
    setupTitle();
    state.demo = true;
  } else if (shot === 'aim') {
    state.phase = 'aim';
    state.turnTeam = 'red';
    state.spin = 1;
    state.aimAngle = -0.028;
    state.aimSpeed = 352;
    state.stonesLeft = { red: 3, yellow: 3 };
    setMessage('End 3 — RED to throw, hammer in hand', 'Move mouse to aim · hold mouse to charge weight · release to throw · Q/E curl');
    refreshPreview();
  } else if (shot === 'sweep') {
    state.phase = 'sliding';
    state.turnTeam = 'red';
    const stone = makeStone('red', 880, 402);
    stone.thrown = true;
    stone.crossedHog = true;
    stone.spin = 1;
    stone.angle = 1.2;
    stone.trail = [];
    for (let i = 0; i < 34; i++) {
      const t = i / 34;
      stone.trail.push({ x: 300 + t * 560, y: 392 + Math.sin(t * 2.2) * 26 + t * 12 });
    }
    state.stones.push(stone);
    state.sweeping = true;
    state.sweepPoint = { x: 918, y: 398 };
    state.brushMarks = [];
    for (let i = 0; i < 30; i++) {
      const t = i / 30;
      state.brushMarks.push({ x: 640 + t * 280, y: 414 - t * 16 + Math.sin(t * 9) * 7, angle: -0.06, life: 0.3 + t * 0.7 });
    }
    state.stonesLeft = { red: 2, yellow: 3 };
    setMessage('Sweep it home — holding the line to the button!', 'Hold SPACE or mouse to SWEEP — farther and straighter!');
  } else if (shot === 'score') {
    state.phase = 'banner';
    state.score = { red: 5, yellow: 2 };
    state.endScores = [{ red: 2, yellow: 0 }, { red: 0, yellow: 2 }, { red: 3, yellow: 0 }];
    state.hammer = 'yellow';
    state.banner = {
      title: 'RED scores 3',
      lines: ['End 3 complete · RED 5 — 2 YELLOW', 'YELLOW takes the hammer next end'],
      footer: 'Click to start end 4',
    };
    setMessage('RED scores 3', '');
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupDemo(shot);
else setupTitle();
requestAnimationFrame(frame);
