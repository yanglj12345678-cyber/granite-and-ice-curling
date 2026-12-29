// Stone physics: ice friction, spin curl, sweeping, and granite collisions.
import { BACK_LINE_X, HOG_LINE_X, ICE, SHEET, STONE_RADIUS } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 1, angle: 0, active: true, thrown: false, crossedHog: false, trail: [] };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => s.active && stoneSpeed(s) > ICE.stopSpeed);
}

// Advance every stone one fixed step. `sweep` is null or {x, y} of the brush:
// sweeping cuts friction and curl for the moving stone nearest the brush.
export function stepStones(stones, dt, sweep, events) {
  for (const stone of stones) {
    if (!stone.active) continue;
    const speed = stoneSpeed(stone);
    if (speed <= 0) continue;
    const swept = sweep && Math.hypot(stone.x - sweep.x, stone.y - sweep.y) < 190;
    const friction = swept ? ICE.sweptFriction : ICE.friction;
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    // Curl grows as the stone slows: the classic late break toward the button.
    const curlStrength = ICE.curl * (0.25 + 0.75 * Math.max(0, 1 - speed / 520));
    const curl = stone.spin * curlStrength * (swept ? ICE.sweptCurlFactor : 1);
    stone.vx += (-uy * curl - ux * friction) * dt;
    stone.vy += (ux * curl - uy * friction) * dt;
    // Sweeping toward the brush nudges the line a touch: sweep placement matters.
    if (swept && sweep.steer) {
      stone.vy += Math.sign(sweep.y - stone.y) * 7 * dt;
    }
    if (stoneSpeed(stone) < ICE.stopSpeed && speed < 26) {
      stone.vx = 0;
      stone.vy = 0;
    }
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * (0.6 + speed / 240);
    if (stone.thrown && stone.x > HOG_LINE_X) stone.crossedHog = true;
    if (stone.thrown && stoneSpeed(stone) > 30) {
      const last = stone.trail[stone.trail.length - 1];
      if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 14) {
        stone.trail.push({ x: stone.x, y: stone.y });
        if (stone.trail.length > 90) stone.trail.shift();
      }
    }
    removeIfOut(stone, events);
  }
  collideStones(stones, events);
}

function removeIfOut(stone, events) {
  const outSide = stone.y < SHEET.top - 6 || stone.y > SHEET.bottom + 6;
  const outBack = stone.x - STONE_RADIUS > BACK_LINE_X + 34;
  const stoppedShort = stone.thrown && !stone.crossedHog && stoneSpeed(stone) === 0 && stone.x > 260;
  if (outSide || outBack || stoppedShort) {
    stone.active = false;
    stone.vx = 0;
    stone.vy = 0;
    if (events) events.push({ type: 'out', stone });
  }
}

// Equal-mass elastic collisions with a little energy loss, so take-outs feel right.
export function collideStones(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (!a.active || !b.active) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal >= 0) continue;
      const impulse = (-(1 + ICE.restitution) * relNormal) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      // A struck stone picks up a whisper of the striker's turn.
      b.spin = a.spin;
      if (events) events.push({ type: 'clack', strength: Math.min(1, Math.abs(relNormal) / 320), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

// Simulate a throw on empty ice for the dotted aim preview. Stops at first contact.
export function predictPath(start, angle, speed, spin, stones) {
  const ghost = makeStone('red', start.x, start.y);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  ghost.thrown = true;
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 14; step++) {
    stepStones([ghost], dt, null, null);
    if (step % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
    const hit = stones.some((s) => s.active && Math.hypot(s.x - ghost.x, s.y - ghost.y) < STONE_RADIUS * 2);
    if (hit || !ghost.active || stoneSpeed(ghost) === 0) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}
