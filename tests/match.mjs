import assert from 'node:assert/strict';
import { createMatch } from '../game/src/main.js';
import { MATCH, PHYSICS, RED, BLUE, SHEET, seededRandom } from '../game/src/config.js';
import { rinkAudio } from '../game/src/audio.js';
import { buttonDistance, restingStone, shotAt, tracePath, launchStone, simulateThrow, inHouse } from '../game/src/physics.js';
import { stageShot } from '../game/src/shots.js';

const match = createMatch(rinkAudio(), seededRandom(99));
const { game } = match;
const step = () => match.tick(PHYSICS.step);
function advanceUntil(test) {
  for (let i = 0; i < 2000 && !test(); i++) step();
  assert.ok(test(), 'Timed out in ' + game.phase);
}

match.advance();
assert.equal(game.phase, 'aim');
let throws = 0;
for (let end = 1; end <= MATCH.ends; end++) {
  const hammer = game.hammer;
  assert.equal(game.end, end);
  for (let i = 0; i < 8; i++) {
    const team = i % 2 ? hammer : 1 - hammer;
    assert.equal(game.team, team);
    if (team === RED) {
      assert.equal(game.phase, 'aim');
      const aim = shotAt(SHEET.tee, SHEET.mid + 16 * (i - 4), i < 4 ? 1 : -1);
      game.turn = aim.turn;
      game.angle = aim.angle;
      match.charge('keyboard');
      advanceUntil(() => game.power >= aim.power);
      match.release('keyboard');
      game.input.space = i === 2;
    } else {
      assert.equal(game.phase, 'ai-throw');
      advanceUntil(() => game.phase === 'slide');
      assert.ok(['Guard','Takeout','Draw','Freeze'].includes(game.tactic));
    }
    assert.equal(game.phase, 'slide');
    advanceUntil(() => game.phase !== 'slide');
    throws++;
  }
  assert.equal(game.phase, 'end-score');
  assert.equal(game.history.length, end);
  assert.deepEqual(game.remaining, [0,0]);
  const {team, points} = game.result;
  for (const t of [RED,BLUE]) {
    assert.equal(game.scores[t], game.history.reduce((sum,row) => sum+row[t],0));
  }
  match.advance();
  if (end !== MATCH.ends) assert.equal(game.hammer,points ? 1-team : hammer);
}
assert.equal(game.phase, 'match-end');
console.log('Match PASS:', throws, 'throws, totals', game.scores.join('-'));
match.advance();
assert.deepEqual(game.scores,[0,0]);
assert.equal(game.end,1);
assert.equal(game.phase,'aim');
match.end();
match.advance();
assert.equal(game.hammer,BLUE);
game.stones = [restingStone(BLUE,SHEET.tee,SHEET.mid)];
match.end();
match.advance();
assert.equal(game.hammer,RED);
console.log('Restart, blank end and hammer PASS');

for (const name of ['cover','aim','sweep','score']) {
  const m = createMatch(rinkAudio(), seededRandom(12));
  const g = m.game;
  stageShot(name,g,m);
  if (name === 'score') {
    assert.equal(g.result.counting.length,2);
    assert.deepEqual(g.scores,[6,3]);
    continue;
  }
  const rock = g.active ?? launchStone(g.team,g);
  const path = tracePath(rock,g.stones,g.input.intensity);
  assert.ok(!path.out && !path.hit && buttonDistance(path.points.at(-1))<100);
  if (name==='aim') {
    assert.equal(g.phase,'charge');
    assert.ok(g.power>PHYSICS.guardEnd && g.power<PHYSICS.drawEnd);
  } else {
    assert.equal(g.phase,'slide');
    assert.ok(g.input.intensity>0.9 && g.trail.length>50);
  }
}
console.log('Staged positions PASS: cover, aim, sweep, score');

for (const turn of [-1,1]) {
  const angle=shotAt(SHEET.tee,SHEET.mid,turn).angle;
  for(let percent=0;percent<=100;percent++) {
    const stone=simulateThrow([],RED,{angle,turn,power:percent/100});
    if(percent<21) assert.ok(stone.out,'short at '+percent);
    else if(percent<39) assert.ok(!stone.out && !inHouse(stone),'guard at '+percent);
    else if(percent<72) assert.ok(inHouse(stone),'draw at '+percent);
    else assert.ok(stone.x>SHEET.tee,'takeout at '+percent);
  }
}
console.log('Weight zones PASS: 202 centered throws');
