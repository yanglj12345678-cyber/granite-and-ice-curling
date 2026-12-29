// The rival skip: reads the house, then calls a draw, a guard, or a take-out.
import { HACK, HOUSE, ICE, STONE_RADIUS } from './config.js';

function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function shotRock(stones, team) {
  const inHouse = stones
    .filter((s) => s.active && s.team === team && distanceToButton(s) - STONE_RADIUS <= HOUSE.radii[0])
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  return inHouse[0] || null;
}

// Score an end the curling way: only the team holding shot rock counts,
// one point per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const red = shotRock(stones, 'red');
  const yellow = shotRock(stones, 'yellow');
  if (!red && !yellow) return { team: null, points: 0 };
  const winner = !yellow || (red && distanceToButton(red) < distanceToButton(yellow)) ? 'red' : 'yellow';
  const loserBest = winner === 'red' ? yellow : red;
  const limit = loserBest ? distanceToButton(loserBest) : HOUSE.radii[0] + STONE_RADIUS;
  const points = stones.filter(
    (s) => s.active && s.team === winner && distanceToButton(s) < limit && distanceToButton(s) - STONE_RADIUS <= HOUSE.radii[0],
  ).length;
  return { team: winner, points };
}

function speedToReach(targetX, targetY) {
  const dist = Math.hypot(targetX - HACK.x, targetY - HACK.y);
  return Math.sqrt(2 * ICE.friction * dist);
}

function jitter(amount) {
  return (Math.random() + Math.random() - 1) * amount;
}

// Pick a shot for the AI team. difficulty: 0 club, 1 league, 2 championship.
export function chooseAiShot(state) {
  const skill = [26, 15, 8][state.difficulty] ?? 15;
  const myTeam = state.turnTeam;
  const foeTeam = myTeam === 'red' ? 'yellow' : 'red';
  const foeShot = shotRock(state.stones, foeTeam);
  const myShot = shotRock(state.stones, myTeam);
  const stonesLeft = state.stonesLeft[myTeam];
  const spin = Math.random() < 0.5 ? 1 : -1;
  let targetX = HOUSE.x + jitter(46);
  let targetY = HOUSE.y + jitter(52);
  let speedBoost = 1.0;
  let call = 'Draw to the house';
  const foeCounting = foeShot && (!myShot || distanceToButton(foeShot) < distanceToButton(myShot));
  if (foeCounting && stonesLeft <= 6) {
    // Take-out: hit the shot rock nose-on and roll a little.
    targetX = foeShot.x;
    targetY = foeShot.y;
    speedBoost = 1.32;
    call = 'Take-out on shot rock';
  } else if (myShot && stonesLeft > 5 && Math.random() < 0.45) {
    // Guard the shot rock with a stone out front.
    targetX = myShot.x - 190 - Math.random() * 60;
    targetY = myShot.y + jitter(24);
    call = 'Guard out front';
  } else if (foeShot && stonesLeft > 2) {
    // Freeze or draw around the trouble toward the button.
    targetX = HOUSE.x + jitter(30);
    targetY = HOUSE.y + (foeShot.y > HOUSE.y ? -44 : 44) + jitter(18);
    call = 'Draw around the guard';
  }
  // Aim off for the curl: the stone breaks toward `spin`, so start it wide.
  const aimY = targetY - spin * 62;
  const angle = Math.atan2(aimY - HACK.y, targetX - HACK.x) + jitter(skill) / 2600;
  const speed = speedToReach(targetX, targetY) * speedBoost + jitter(skill);
  return { angle, speed: Math.max(215, Math.min(540, speed)), spin, call };
}
