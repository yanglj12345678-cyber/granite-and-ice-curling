// Sheet geometry and tuning for Granite & Ice, an original top-down curling game.
export const VIEW = { width: 1280, height: 720 };
export const SHEET = { left: 36, right: 1244, top: 118, bottom: 618 };
export const HOUSE = { x: 1046, y: 368, radii: [152, 104, 56, 20] };
export const HACK = { x: 150, y: 368 };
export const HOG_LINE_X = 742;
export const BACK_LINE_X = 1206;
export const STONE_RADIUS = 17;
export const STONES_PER_TEAM = 8;
export const TEAMS = {
  red: { id: 'red', name: 'RED', label: 'You', color: '#d7263d', dark: '#8f1427', light: '#ff7a8a' },
  yellow: { id: 'yellow', name: 'YELLOW', label: 'Rival', color: '#f4b400', dark: '#9a6d00', light: '#ffd94d' },
};
export const ICE = {
  friction: 57,          // px/s^2 of slide deceleration on pebbled ice
  sweptFriction: 48,     // sweeping warms the pebble: the stone runs farther
  curl: 13,              // lateral curl acceleration at low speed
  sweptCurlFactor: 0.35, // sweeping also holds the line straighter
  restitution: 0.93,     // granite-on-granite bounce
  stopSpeed: 4,
};
export const THROW = { minSpeed: 205, maxSpeed: 545, maxAngle: 0.16 };
export function weightLabel(speed) {
  if (speed < 285) return 'GUARD weight';
  if (speed < 345) return 'DRAW weight';
  if (speed < 395) return 'TEE weight';
  if (speed < 465) return 'HIT weight';
  return 'PEEL weight';
}
