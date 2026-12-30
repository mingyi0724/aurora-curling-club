// Distances are logical pixels, times are seconds. Positive y is down the screen.
export const WIDTH = 1280, HEIGHT = 720;
export const SHEET = {
  left: 16, right: 1264, top: 154, bottom: 590, mid: 372,
  hack: 90, nearHog: 198, hog: 682, tee: 1006, back: 1182,
  house: 176, radius: 21
};
export const MATCH = { ends: 4, stones: 4, aiPause: 1.85, chargeTime: 2.1 };
export const RED = 0, BLUE = 1;
export const TEAMS = [
  { name: 'Aurora', color: '#ff394f', light: '#ff8180', dark: '#9e0b36', ink: '#c11a3d' },
  { name: 'Frostbite', color: '#2088ff', light: '#6ecaff', dark: '#14379e', ink: '#135ad5' }
];
export const COLORS = {
  night: '#07142e', navy: '#102848', edge: '#33577c', mint: '#5fffe0',
  sky: '#85dfff', snow: '#f4fbff', dim: '#a6c4da', gold: '#ffda69'
};
export const PHYSICS = {
  step: 1 / 120, drag: 124, curl: 0.88, sweepDrag: 0.17, sweepCurl: 0.73,
  restitution: 0.94, restSpeed: 3, draw: 0.56, shortEnd: 0.21, guardEnd: 0.39, drawEnd: 0.72
};
export const UI = {
  mute: [1208, 26, 52, 52], start: [809, 531, 368, 68],
  next: [106, 478, 390, 62],
  left: [325, 651, 115, 52], right: [449, 651, 115, 52]
};
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const mix = (a, b, t) => a + (b - a) * t;

export function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
