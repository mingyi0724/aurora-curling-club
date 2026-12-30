import assert from 'node:assert/strict';
import { RED, BLUE, SHEET as S } from '../game/src/config.js';
import { buttonDistance, inHouse, restingStone, scoreEnd, shotAt, simulateThrow } from '../game/src/physics.js';

const xy = rock => '(' + rock.x.toFixed(1) + ', ' + rock.y.toFixed(1) + ')';
const draw = simulateThrow([], RED, shotAt(S.tee, S.mid, -1));
console.log('draw', xy(draw), 'distance to button', buttonDistance(draw).toFixed(1));
assert.ok(inHouse(draw) && buttonDistance(draw) < 3);

const target = restingStone(BLUE, S.tee, S.mid);
const hit = simulateThrow([target], RED, shotAt(S.tee, S.mid, 1, 860));
console.log('takeout', xy(hit), 'target', xy(target), 'out', target.out);
assert.ok(hit.contact && target.out && target.x > S.back && !hit.out);

const shot = { turn: 1, angle: 0, power: 0.42 };
const dry = simulateThrow([], RED, shot);
const swept = simulateThrow([], RED, shot, 1);
console.log('no sweep', xy(dry), 'full sweep', xy(swept));
assert.ok(!dry.out && !swept.out && swept.x > dry.x && swept.y - S.mid < dry.y - S.mid);

const house = [restingStone(RED, 1011, 376), restingStone(RED, 978, 425),
               restingStone(BLUE, 1118, 356), restingStone(RED, 871, 425)];
const score = scoreEnd(house);
console.log('score', score.team === RED ? 'Aurora' : 'Frostbite', score.points);
assert.deepEqual(score.counting, house.slice(0, 2));
assert.equal(scoreEnd([]).points, 0);
assert.equal(scoreEnd([restingStone(RED, S.tee-45, S.mid), restingStone(BLUE, S.tee+45, S.mid)]).points, 0);
assert.equal(scoreEnd([restingStone(BLUE, S.tee - S.house - S.radius, S.mid)]).points, 1);

const guard = simulateThrow([], RED, { angle: 0, turn: 1, power: 0.31 });
const short = simulateThrow([], RED, { angle: 0, turn: -1, power: 0.15 });
const wide = simulateThrow([], RED, { angle: -0.37, turn: -1, power: 0.56 });
console.log('guard', xy(guard), 'short out', short.out, 'wide out', wide.out);
assert.ok(!inHouse(guard) && !guard.out && guard.x > S.hog && guard.x < S.tee);
assert.ok(short.out && wide.out);
console.log('Physics sanity PASS');
