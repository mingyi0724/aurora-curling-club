// Frozen match positions. All moving frames run through the live delivery and
// slide ticks so that the stone, history, sweeping and guide describe one shot.
import { RED, BLUE, SHEET as S, PHYSICS as P, seededRandom } from './config.js';
import { restingStone, shotAt, powerForRange } from './physics.js';

export function stageShot(name, game, actions) {
  const random = seededRandom(87);
  const place = (team, dx, dy) => {
    game.stones.push(restingStone(team, S.tee + dx, S.mid + dy, (random() - 0.5) * 2.8));
    game.remaining[team]--;
  };
  actions.start();
  game.end = 3;
  game.hammer = RED;
  game.team = RED;
  game.history = [[4, 0], [0, 3]];
  game.scores = [4, 3];
  if (name === 'score') {
    place(BLUE, -160, -73); place(RED, 25, -20);
    place(BLUE, 78, 63); place(RED, -40, 28);
    place(BLUE, -52, -110); place(RED, 117, -77);
    place(BLUE, -251, 58); place(RED, -114, 92);
    actions.end();
    return;
  }
  if (name === 'sweep') {
    place(BLUE, 58, 44); place(RED, -61, -80);
    place(BLUE, -181, 104);
    Object.assign(game, { turn: 1, angle: -0.062, power: powerForRange(795) });
  } else {
    place(BLUE, 33, -33); place(RED, -49, -88);
    place(BLUE, -79, 126); place(RED, 95, 51);
    place(BLUE, -237, -47);
    if (name === 'aim') {
      Object.assign(game, shotAt(S.tee - 17, S.mid + 16, -1));
      game.phase = 'charge';
      return;
    }
    Object.assign(game, { turn: -1, angle: 0.09, power: powerForRange(784) });
  }
  actions.deliver();
  const close = name === 'sweep';
  game.input.space = true;
  while (game.phase === 'slide' && game.active.x < (close ? 766 : 500)) {
    actions.tick(P.step);
  }
}
