import { SHEET as S, RED, BLUE, clamp } from './config.js';
import { inHouse, buttonDistance, shotAt, launchStone, tracePath } from './physics.js';

function pickTactic(game, random) {
  const house = game.stones.filter(inHouse).sort((a, b) => buttonDistance(a) - buttonDistance(b));
  const best = house[0], last = game.remaining[BLUE] === 1;
  if (!best) return random() < 0.17 && !last ? 'Guard' : 'Draw';
  if (best.team === RED) {
    if (buttonDistance(best) < 82 || last) return random() < 0.79 ? 'Takeout' : 'Freeze';
    return random() < 0.32 ? 'Freeze' : 'Draw';
  }
  if (house.some(s => s.team === RED) && last && random() < 0.6) return 'Takeout';
  return !last && best.x > S.tee - 90 && random() < 0.68 ? 'Guard' : 'Draw';
}

function planLine(stones, tactic, random) {
  const house = stones.filter(inHouse).sort((a, b) => buttonDistance(a) - buttonDistance(b));
  const enemy = house.find(s => s.team === RED);
  let x = S.tee, y = S.mid, extra = 0;
  if (tactic === 'Takeout' || tactic === 'Freeze') {
    x = enemy.x; y = enemy.y;
    if (tactic === 'Takeout') extra = 640 + random() * 350;
    else x -= 1.8 * S.radius;
  } else if (tactic === 'Guard') {
    x = S.hog + 49 + random() * 57;
    y = (house[0]?.y ?? y) + (random() - 0.5) * 55;
  } else {
    x += (random() - 0.5) * 64;
    y += (random() - 0.5) * 98;
  }
  const preferred = random() < 0.5 ? -1 : 1;
  const offsets = tactic === 'Draw' ? [0, 56, -56, 95, -95] : [0];
  for (const offset of offsets) {
    for (const turn of [preferred, -preferred]) {
      const shot = shotAt(x, y + offset, turn, extra);
      const guide = tracePath(launchStone(BLUE, shot), stones);
      const stop = guide.points.at(-1);
      if (!guide.hit || Math.hypot(x - stop.x, y + offset - stop.y) < 49) return shot;
    }
  }
  return null;
}

export function chooseShot(game, random = Math.random) {
  const stones = game.stones.filter(s => !s.out);
  let tactic = pickTactic(game, random);
  let shot = planLine(stones, tactic, random);
  if (!shot) {
    tactic = 'Draw';
    shot = planLine(stones, tactic, random) || shotAt(S.tee, S.mid, 1);
  }
  const error = () => random() + random() + random() - 1.5;
  shot.angle += error() * (tactic === 'Takeout' ? 0.031 : 0.045);
  shot.power = clamp(shot.power + error() * (tactic === 'Guard' ? 0.036 : 0.047), 0.23, 1);
  return { ...shot, tactic };
}
