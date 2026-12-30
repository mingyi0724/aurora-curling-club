import { MATCH, PHYSICS as P, SHEET as S, RED, BLUE, seededRandom } from './config.js';
import { launchStone, speedOf, shotAt, scoreEnd, stepStones, simulateThrow,
  restingStone, buttonDistance, inHouse } from './physics.js';
import { chooseShot } from './ai.js';
import { bindControls, chargeWeight, updateSweep } from './input.js';
import { rinkAudio } from './audio.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

export function createMatch(sound, random = Math.random) {
  const game = {
    phase: 'menu', elapsed: 0, time: 0, muted: false, helpOpen: false, notice: '', noticeTime: 0,
    input: { space: false, brushing: 0, intensity: 0, hover: '' },
    particles: [], trail: [], stones: []
  };
  function changePhase(phase) {
    game.phase = phase;
    game.elapsed = 0;
    game.input.hover = '';
  }
  function prepareTurn(team) {
    game.team = team;
    game.active = null;
    game.trail = [];
    Object.assign(game.input, { space: false, brushing: 0, intensity: 0 });
    if (team === RED) {
      Object.assign(game, shotAt(S.tee, S.mid, -1));
      changePhase('aim');
    } else {
      Object.assign(game, chooseShot(game, random));
      changePhase('ai-throw');
    }
  }
  function startEnd() {
    game.stones = [];
    game.particles = [];
    game.remaining = [MATCH.stones, MATCH.stones];
    game.result = null;
    game.noticeTime = 0;
    prepareTurn(1 - game.hammer);
  }
  function start() {
    game.end = 1;
    game.history = [];
    game.hammer = BLUE;
    game.scores = [0, 0];
    startEnd();
  }
  function end() {
    game.result = scoreEnd(game.stones);
    const { team, points } = game.result;
    if (points) {
      game.scores[team] += points;
      sound.cheer();
    }
    game.history.push([team === RED ? points : 0, team === BLUE ? points : 0]);
    changePhase('end-score');
  }
  function advance() {
    if (game.phase === 'menu' || game.phase === 'match-end') start();
    else if (game.phase === 'end-score') {
      if (game.end === MATCH.ends) {
        changePhase('match-end');
        sound.cheer();
      } else {
        if (game.result.points) game.hammer = 1 - game.result.team;
        game.end++;
        startEnd();
      }
    }
  }
  function charge(source) {
    if (game.phase !== 'aim') return;
    game.charging = source;
    game.power = 0;
    changePhase('charge');
  }
  function release(source) {
    if (game.phase === 'charge' && game.charging === source) deliver();
  }
  function deliver() {
    game.active = launchStone(game.team, game);
    game.stones.push(game.active);
    game.remaining[game.team]--;
    game.settled = 0;
    game.trail = [];
    changePhase('slide');
  }
  const events = {
    removed(reason) {
      game.notice = reason;
      game.noticeTime = 1.55;
    },
    impact(x, y, speed) {
      if (speed < 8) return;
      sound.clack(speed);
      for (let i = 0; i < Math.min(40, 10 + speed * 0.09); i++) {
        const angle = random() * 2 * Math.PI, v = (55 + speed * 0.62) * random();
        game.particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
          life: 0.23 + random() * 0.34, size: random() * 4 + 1 });
      }
    }
  };
  function slide(dt) {
    const a = game.active;
    const intensity = game.team === RED && !a.out && !a.contact && speedOf(a)
      ? updateSweep(game.input, dt) : (game.input.intensity = 0);
    if (speedOf(a) && !a.contact) {
      game.trail.push({ x: a.x, y: a.y, t: game.time, intensity });
    }
    while (game.trail.length && game.time - game.trail[0].t > 1.25) game.trail.shift();
    if (!stepStones(game.stones, a, intensity, events)) {
      game.settled += dt;
      if (game.settled > 0.58) {
        if (!game.remaining[RED] && !game.remaining[BLUE]) end();
        else prepareTurn(1 - game.team);
      }
    }
  }
  function tick(dt) {
    if (game.helpOpen) return;
    game.elapsed += dt;
    game.time += dt;
    game.noticeTime = Math.max(0, game.noticeTime - dt);
    for (const p of game.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.98; p.vy *= 0.98;
    }
    if (game.particles.length) game.particles = game.particles.filter(p => p.life > 0);
    if (game.phase === 'charge') game.power = chargeWeight(game.elapsed);
    else if (game.phase === 'ai-throw' && game.elapsed >= MATCH.aiPause) deliver();
    else if (game.phase === 'slide') slide(dt);
  }
  function mute() {
    game.muted = !game.muted;
    sound.mute(game.muted);
  }
  return { game, start, advance, charge, release, deliver, tick, end, unlock: sound.unlock, mute };
}

function runAutotest() {
  const checks = [];
  function check(label, success) {
    checks.push({ label, success: !!success });
  }
  const draw = shotAt(S.tee, S.mid, -1);
  const result = simulateThrow([], RED, draw);
  check('draw', inHouse(result) && buttonDistance(result) < 5);
  const guard = simulateThrow([], BLUE, shotAt(760, S.mid, 1));
  check('guard', !guard.out && !inHouse(guard) && guard.x > S.hog && guard.x < S.tee);
  const target = restingStone(BLUE, S.tee, S.mid);
  const hit = simulateThrow([target], RED, shotAt(S.tee, S.mid, -1, 860));
  check('takeout', hit.contact && target.out && !hit.out);
  const line = { angle: 0, turn: 1, power: 0.42 };
  const dry = simulateThrow([], RED, line), swept = simulateThrow([], RED, line, 1);
  check('sweep', !dry.out && !swept.out && swept.x > dry.x + 75 && swept.y < dry.y);
  const score = scoreEnd([restingStone(RED, 1010, 374), restingStone(BLUE, 1110, 368),
    restingStone(RED, 941, 400), restingStone(RED, 755, 340)]);
  check('score', score.team === RED && score.points === 2);
  const match = createMatch(rinkAudio(), seededRandom(71));
  match.start();
  const { game } = match;
  let player = 0, ai = 0;
  for (let i = 0; i < 12000 && game.phase !== 'end-score'; i++) {
    if (game.phase === 'aim') {
      Object.assign(game, shotAt(992, S.mid + (player % 2 ? -45 : 35), 1));
      match.deliver();
      player++;
    }
    const pause = game.phase === 'ai-throw';
    match.tick(P.step);
    if (pause && game.phase === 'slide') ai++;
  }
  check('full end', game.phase === 'end-score' && player === 4 && ai === 4 &&
    game.remaining.every(n => !n) && game.history.length === 1 &&
    game.scores[0] + game.scores[1] === scoreEnd(game.stones).points);
  const failures = checks.filter(c => !c.success);
  const status = failures.length ? 'FAIL ' + failures.map(c => c.label).join(', ') : 'PASS';
  document.title = 'AUTOTEST ' + status + ' ' + (checks.length - failures.length) +
    '/' + checks.length + ' checks, ' + (player + ai) + ' throws, ' + ai + ' AI';
  console.log(document.title);
  return game;
}

function boot() {
  const canvas = document.querySelector('#rink');
  const params = new URLSearchParams(location.search);
  if (params.get('autotest') === '1') {
    render(canvas, runAutotest());
    return;
  }
  const sound = rinkAudio(), match = createMatch(sound), { game } = match;
  const shot = params.get('shot');
  if (['cover', 'aim', 'sweep', 'score'].includes(shot)) {
    stageShot(shot, game, match);
    render(canvas, game);
    return;
  }
  bindControls(canvas, game, match);
  let last = performance.now(), accumulator = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sound.glide(0, 0);
    last = performance.now();
  });
  function frame(now) {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (accumulator >= P.step) {
      match.tick(P.step);
      accumulator -= P.step;
    }
    if (game.helpOpen) sound.glide(0, 0);
    else sound.glide(Math.max(0, ...game.stones.map(speedOf)), game.input.intensity);
    render(canvas, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') boot();
