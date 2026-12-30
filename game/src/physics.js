import { SHEET as S, PHYSICS as P, clamp, mix } from './config.js';

export const speedOf = stone => Math.hypot(stone.vx, stone.vy);
export const buttonDistance = stone => Math.hypot(stone.x - S.tee, stone.y - S.mid);
export const inHouse = stone => !stone.out && buttonDistance(stone) <= S.house + S.radius;

export function restingStone(team, x, y, rotation = 0) {
  return { team, x, y, vx: 0, vy: 0, launchSpeed: 0, turn: 0, rotation, contact: false, out: false };
}

// Calibrate the meter in run-out distance. The takeout band spends its extra
// energy on the struck rock. At the button a hard hit still has plenty of speed.
const weights = [[0, 450], [P.shortEnd, 623], [P.guardEnd, 729], [P.draw, 935],
                 [P.drawEnd, 1096], [1, 2300]];
function interpolateWeight(value, axis) {
  const i = weights.findIndex((pair, n) => n && pair[axis] >= value);
  if (i < 0) return weights.at(-1)[1 - axis];
  const a = weights[i - 1], b = weights[i];
  return mix(a[1 - axis], b[1 - axis], clamp((value - a[axis]) / (b[axis] - a[axis]), 0, 1));
}
export const rangeForPower = power => interpolateWeight(power, 0);
export const powerForRange = range => interpolateWeight(range, 1);

export function launchStone(team, { angle, turn, power }) {
  const rock = restingStone(team, S.hack, S.mid, angle);
  rock.launchSpeed = Math.sqrt(2 * P.drag * rangeForPower(power));
  rock.vx = rock.launchSpeed * Math.cos(angle);
  rock.vy = rock.launchSpeed * Math.sin(angle);
  rock.turn = turn;
  return rock;
}

function moveStone(rock, sweep) {
  const speed = speedOf(rock);
  if (!speed) return;
  const drag = P.drag * (1 - P.sweepDrag * sweep);
  const next = Math.max(0, speed - drag * P.step);
  const slowdown = 1 - next / rock.launchSpeed;
  const bend = P.curl * rock.turn * slowdown ** 2 * (1 - P.sweepCurl * sweep) * P.step;
  const heading = Math.atan2(rock.vy, rock.vx) + bend;
  const dx = Math.cos(heading), dy = Math.sin(heading);
  const stride = (speed + next) * 0.5 * P.step;
  rock.x += dx * stride;
  rock.y += dy * stride;
  rock.rotation += rock.turn * P.step * (0.65 + 1.6 * next / rock.launchSpeed);
  rock.vx = next > P.restSpeed ? next * dx : 0;
  rock.vy = next > P.restSpeed ? next * dy : 0;
}

function resolveImpact(a, b, events) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= 2 * S.radius) return;
  const nx = distance ? dx / distance : 1, ny = distance ? dy / distance : 0;
  const separation = (2 * S.radius - distance + 0.001) / 2;
  a.x -= nx * separation; a.y -= ny * separation;
  b.x += nx * separation; b.y += ny * separation;
  const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (approach <= 0) return;
  // Equal masses exchange their velocity components along the line of centers.
  const impulse = approach * (1 + P.restitution) / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  for (const stone of [a, b]) {
    stone.contact = true;
    stone.launchSpeed = Math.max(speedOf(stone), 1);
    stone.turn = (stone.turn || 0.45) * 0.42;
  }
  events?.impact?.((a.x + b.x) / 2, (a.y + b.y) / 2, approach);
}

export function exitReason(stone) {
  if (stone.y < S.top + S.radius || stone.y > S.bottom - S.radius) return 'Out of play · side board';
  if (stone.x - S.radius > S.back || stone.x < S.left + S.radius) return 'Out of play · back line';
  // A rock touching another in-play stone is exempt from the short delivery rule.
  if (!stone.contact && stone.x - S.radius < S.hog && !speedOf(stone)) return 'Too short · hog line';
  return '';
}

// One 1/120 second tick. Removed stones keep their identity for the shot history.
export function stepStones(stones, active, sweep = 0, events) {
  for (const stone of stones) {
    if (!stone.out) moveStone(stone, stone === active && !stone.contact ? sweep : 0);
  }
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.out && (a.vx || a.vy || b.vx || b.vy)) resolveImpact(a, b, events);
    }
  }
  let moving = false;
  for (const stone of stones) {
    if (stone.out) continue;
    const reason = exitReason(stone);
    if (reason) {
      stone.out = true;
      stone.vx = stone.vy = 0;
      events?.removed?.(reason, stone);
    } else if (stone.vx || stone.vy) moving = true;
  }
  return moving;
}

export function simulateThrow(stones, team, shot, sweep = 0) {
  const rock = launchStone(team, shot);
  stones.push(rock);
  for (let i = 0; i < 1800; i++) {
    if (!stepStones(stones, rock, sweep)) return rock;
  }
  throw new Error('Throw failed to settle');
}

// A guide ends at first contact, the edge of the sheet, or the final resting spot.
export function tracePath(rock, stones = [], sweep = 0) {
  const probe = { ...rock };
  const points = [{ x: probe.x, y: probe.y }];
  let hit = false;
  for (let i = 0; i < 1200 && !probe.out && speedOf(probe); i++) {
    moveStone(probe, sweep);
    const last = points.at(-1);
    hit = stones.some(s => s !== rock && !s.out &&
      (s.x - probe.x) ** 2 + (s.y - probe.y) ** 2 <= (S.radius * 2) ** 2);
    if (hit || exitReason(probe)) break;
    if (Math.hypot(probe.x - last.x, probe.y - last.y) >= 13) {
      points.push({ x: probe.x, y: probe.y });
    }
  }
  points.push({ x: probe.x, y: probe.y });
  return { points, hit, out: !hit && !!exitReason(probe) };
}

// Rotate an unobstructed trial path onto a desired point. Used for a centered
// opening guide and for computer throws, with a longer range for a running hit.
export function shotAt(x, y, turn, extraRange = 0) {
  const target = Math.hypot(x - S.hack, y - S.mid);
  const angle = Math.atan2(y - S.mid, x - S.hack);
  let power, offset;
  let range = target + extraRange;
  for (let pass = 0; pass < 3; pass++) {
    power = powerForRange(range);
    const probe = launchStone(0, { angle: 0, turn, power });
    let distance = 0;
    while (speedOf(probe) && distance < target + (extraRange ? 0 : 50)) {
      moveStone(probe, 0);
      distance = Math.hypot(probe.x - S.hack, probe.y - S.mid);
    }
    offset = Math.atan2(probe.y - S.mid, probe.x - S.hack);
    if (extraRange) break;
    range += target - distance;
  }
  return { angle: angle - offset, turn, power };
}

export function scoreEnd(stones) {
  const ranked = stones.filter(inHouse).sort((a, b) => buttonDistance(a) - buttonDistance(b));
  const best = ranked[0];
  const opponent = ranked.find(s => s.team !== best.team);
  const limit = opponent ? buttonDistance(opponent) : Infinity;
  const counting = ranked.filter(s => s.team === best.team && buttonDistance(s) + 1e-6 < limit);
  return { team: counting.length ? best.team : null, points: counting.length, counting };
}
