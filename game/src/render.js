import { WIDTH as W, HEIGHT as H, SHEET as S, TEAMS, RED, BLUE, COLORS as C,
  MATCH, PHYSICS as P, UI, clamp, mix, seededRandom } from './config.js';
import { launchStone, tracePath, speedOf } from './physics.js';

const tau = 2 * Math.PI;
let ctx, arena, menuArt;

function layer(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const main = ctx;
  ctx = canvas.getContext('2d');
  draw();
  ctx = main;
  return canvas;
}
function blend(gradient, stops) {
  stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
  return gradient;
}
const vertical = (y, bottom, ...stops) => blend(ctx.createLinearGradient(0, y, 0, bottom), stops);
const horizontal = (x, right, ...stops) => blend(ctx.createLinearGradient(x, 0, right, 0), stops);
const radial = (x, y, radius, ...stops) => blend(ctx.createRadialGradient(x, y, 0, x, y, radius), stops);
function paint(fill, stroke, width = 1) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
function rect(x, y, w, h, fill, r = 0, stroke, width) {
  ctx.beginPath();
  if (r) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  paint(fill, stroke, width);
}
function oval(x, y, rx, ry, fill, stroke, width) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, tau); paint(fill, stroke, width);
}
function disc(x, y, r, fill, stroke, width) {
  oval(x, y, r, r, fill, stroke, width);
}
function path(points, fill, stroke, width) {
  ctx.beginPath(); ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  if (fill) ctx.closePath();
  paint(fill, stroke, width);
}
const line = (x, y, x2, y2, color, w = 1) => path([x, y, x2, y2], null, color, w);
function slant(x, y, w, h, cut, fill, edge, weight) {
  path([x + cut, y, x + w, y, x + w - cut, y + h, x, y + h], fill, edge, weight);
}
function local(x, y, rotation, sx = 1, sy = sx) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.scale(sx, sy);
}
function text(value, x, y, size, fill = C.snow, align = 'left', bold = true, italic = false, spacing = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (italic) ctx.transform(1, 0, -0.17, 1, 0, 0);
  ctx.font = (bold ? '900 ' : '500 ') + size + 'px Arial, "Liberation Sans", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = spacing + 'px';
  if (bold && size >= 19) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.034;
    ctx.strokeStyle = fill;
    ctx.strokeText(value, 0, 1);
  }
  ctx.fillStyle = fill;
  ctx.fillText(value, 0, 1);
  ctx.restore();
}
const title = (word, x, y, size, fill, align = 'center', spacing = 0) =>
  text(word, x, y, size, fill, align, true, true, spacing);
const label = (word, x, y, size, fill, align = 'left', spacing = 1.3) =>
  text(word, x, y, size, fill, align, true, false, spacing);
function sparkle(x, y, r, fill = 'white') {
  path([x, y - r, x + r * 0.2, y - r * 0.18, x + r * 0.8, y, x + r * 0.2, y + r * 0.18,
    x, y + r, x - r * 0.2, y + r * 0.18, x - r * 0.8, y, x - r * 0.2, y - r * 0.18], fill);
}
function snowflake(x, y, r, color) {
  local(x, y, 0, r / 28);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    line(0, 0, 0, -26, color, 4);
    path([-7, -14, 0, -20, 7, -14], null, color, 3.4);
    path([0, -12, 6, -10, 10.4, -6], null, color, 3);
    ctx.rotate(tau / 6);
  }
  disc(0, 0, 5, color);
  ctx.restore();
}
function fox(x, y, r) {
  local(x, y, 0, r / 30);
  path([-28, -26, -10, -17, 0, -19, 10, -17, 28, -26, 24, -3, 30, 6, 13, 16,
    0, 26, -13, 16, -30, 6, -24, -3], '#fff5e8');
  for (const side of [1, -1]) {
    local(0, 0, 0, side, 1);
    path([0, -15, 11, -12, 24, -21, 20, -3, 24, 1, 9, 4, 0, 20], '#ff492f');
    path([15, -11, 22, -17, 19, -6], '#431534');
    path([5, 1, 19, -3, 9, 6], '#431534');
    ctx.restore();
  }
  path([-6, 15, 6, 15, 0, 22], C.night);
  ctx.restore();
}
function clubMark(x, y, size) {
  local(x, y, 0, size / 76);
  path([-34,-13, 0,-35, 34,-13, 32,15, 0,34, -32,15], '#0d2e50', C.mint, 3);
  path([-30,9, -14,-13, -10,-8, 1,-23, 15,-4, 20,-9, 31,9, 13,3, 7,5, 0,1, -10,6, -16,4], '#f1ffff');
  path([-11,0, 1,-23, 0,-10, 8,-1, 0,-5], '#54cce9');
  path([-29,13, -8,10, 3,12, 25,8, -1,18], C.mint);
  path([-15,19, 18,15, 0,28], '#17a0bf');
  sparkle(21, -20, 10);
  ctx.restore();
}

// Layered angular ridges, conifers and a curtain of aurora light.
function mountains(horizon, height, step, color, shade, cap, seed) {
  const random = seededRandom(seed);
  for (let x = -step; x < W + step; x += step) {
    const top = horizon - height * (0.42 + 0.58 * random());
    const h = horizon - top, w = step * 0.83;
    path([x - w, horizon, x - w * 0.42, top + h * 0.38, x - w * 0.31, top + h * 0.36,
      x, top, x + w * 0.2, top + h * 0.19, x + w * 0.36, top + h * 0.28, x + w, horizon], color);
    path([x, top, x + w * 0.2, top + h * 0.19, x + w * 0.36, top + h * 0.28,
      x + w, horizon, x + w * 0.1, horizon, x - 0.1 * w, top + 0.57 * h,
      x + w * 0.06, top + 0.33 * h], shade);
    path([x - w * 0.58, top + h * 0.56, x - w * 0.42, top + h * 0.38, x - w * 0.31, top + h * 0.36,
      x, top, x + w * 0.31, top + h * 0.26, x + w * 0.11, top + h * 0.19,
      x + w * 0.13, top + h * 0.38, x - w * 0.08, top + h * 0.26,
      x - w * 0.28, top + h * 0.53, x - w * 0.29, top + h * 0.43], cap);
  }
}
function forest(y, h, color, seed) {
  const random = seededRandom(seed);
  for (let x = -5; x < W + 15; x += h * 0.12) {
    const size = h * (0.25 + random() * 0.75);
    for (let i = 0; i < 3; i++) {
      const w = (0.105 + i * 0.046) * size;
      path([x - w, y - size * (0.53 - 0.27 * i), x, y - size + i * size * 0.225,
        x + w, y - size * (0.53 - 0.27 * i)], color);
    }
  }
}
function arcticSky(height) {
  const random = seededRandom(777);
  rect(0, 0, W, height, vertical(0, height, '#051633', '#113763', '#238d9f'));
  for (let layer = 0; layer < 3; layer++) {
    const rgb = ['139,102,255','0,238,223','68,255,181'][layer];
    for (let x = -40; x < W + 50; x += 2) {
      const a = x * 0.008 + layer * 0.8;
      const y = height * (0.35 + 0.2 * Math.cos(a) + Math.sin(a * 1.6) * 0.12 + layer * 0.09);
      const top = y - height * (0.35 + random() * 0.34);
      const fill = vertical(top, y, 'rgba(' + rgb + ',0)', 'rgba(' + rgb + ',0.13)', 'rgba(' + rgb + ',0.53)');
      ctx.globalAlpha = 0.55 + Math.sin(a * 2.5) * 0.3;
      path([x + 45, top, x + 48, top, x + 3, y, x, y], fill);
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 360; i++) {
    const x = random() * W, y = random() * height;
    if (i < 20) sparkle(x, y, 2 + 4 * random(), '#dfffff');
    else disc(x, y, random() * 1.3, '#d9ffffa8');
  }
}
function drawFans() {
  const random = seededRandom(21);
  for (const y of [108, 120]) {
    for (let x = -10; x < W + 12; x += 13 + random() * 8) {
      const top = y - random() * 11;
      const coat = ['#3869af','#d53e62','#122343','#1c969e','#fdb551','#854fbf'][Math.floor(random()*6)];
      oval(x, top + 13, 12, 12, coat, C.night, 1.5);
      disc(x, top, 7, '#ffcdac', '#102a4e', 1.8);
      rect(x - 7, top - 7, 14, 8, coat, [7,7,1,1]);
      rect(x - 8, top - 3, 16, 3, '#b0d7ed', 1);
      if (random() > 0.55) disc(x, top - 8, 3, '#fff9e7');
      line(x - 5, top + 4, x + 6, top + 5, C.night, 4);
    }
  }
}
function flag(x, y, kind) {
  local(x, y, kind % 2 ? 0.15 : -0.16);
  line(0, 5, 0, -32, '#aec9e7', 2);
  rect(0, -32, 35, 21, ['#d92d4e','#1263ab','#efffff','#fffbef'][kind]);
  if (kind === 3) {
    rect(0, -32, 7, 21, '#ed3445'); rect(28, -32, 7, 21, '#ed3445');
    path([18,-13, 17,-17, 11,-17, 12,-19, 8,-23, 14,-22, 13,-27, 16,-25, 18,-30,
      20,-25, 23,-27, 22,-22, 27,-23, 23,-19, 24,-17, 19,-17], '#ed3445');
  } else {
    if (kind === 0) {
      rect(8, -32, 8, 21, 'white'); rect(0, -25, 35, 8, 'white');
    }
    const cross = ['#162e67','#ffdb4a','#2076bd'][kind];
    rect(10, -32, 4, 21, cross); rect(0, -23, 35, 4, cross);
  }
  ctx.restore();
}

function rinkBoards() {
  arcticSky(135);
  mountains(115, 77, 132, '#497eac', '#173768', '#8bc6e5', 42);
  forest(109, 32, '#102749', 77);
  drawFans();
  for (const [i, x] of [67, 251, 1007, 1172].entries()) flag(x, 125, [3, 1, 0, 2][i]);
  rect(0, 121, W, 34, vertical(121, 155, '#8beeff', '#183c63', '#0c2548', '#0a1b37'));
  rect(0, 124, W, 24, '#132f54');
  for (let i = 0; i < 7; i++) {
    const x = 92 + i * 183;
    if (i % 2 === 0) {
      snowflake(x - 61, 136, 9, C.mint);
      title('POLAR ICE', x + 12, 136, 15, '#ccfaff', 'center', 1.6);
    } else {
      slant(x - 95, 124, 190, 24, 9, '#245181');
      title('AURORA CURLING CLUB', x, 136, 12, '#e7ffff', 'center', 0.85);
    }
  }
  rect(0, 149, W, 5, '#37c5d5');
  rect(0, S.bottom, W, 130, '#091629');
  rect(0, S.bottom, W, 28, vertical(590, 618, '#bae8fe', '#347daa', '#123767', '#081932'));
  for (let x = 0; x < W; x += 80) {
    line(x, 593, x, 616, '#193861', 2);
    line(x + 2, 593, x + 2, 616, '#80cde5', 1);
  }
  slant(404, 591, 472, 26, 14, '#112c50', '#4277a0');
  title('AURORA CURLING CLUB', 640, 604, 15, '#d3eeff', 'center', 3.4);
  for (const sign of [-1, 1]) {
    sparkle(640 + sign * 160, 604, 8, C.mint);
    for (let i = 0; i < 3; i++) slant(635 + sign * (189 + i * 12), 596, 10, 16, 6, C.mint);
    const x = sign < 0 ? 0 : W - 16;
    rect(x, 149, 16, 445, horizontal(x, x + 16, '#091b35', '#529abc', '#152f55'));
  }
}

function pebbleIce() {
  const random = seededRandom(97);
  for (let i = 0; i < 19000; i++) {
    const x = random() * W, y = S.top + random() * 436;
    const size = random() * 1.65;
    ctx.fillStyle = i % 2 ? '#ffffff89' : '#247caf24';
    ctx.fillRect(x, y, size, size * 0.78);
    if (i % 8 === 0) ctx.fillRect(x + 2, y - 1, 1, 1);
  }
  for (let i = 0; i < 1100; i++) {
    const x = random() * W, y = S.top + random() * 436;
    line(x, y, x + 10 + random() * 180, y + random() * 57 - 28, i % 3 ? '#ffffff54' : '#2061a724', 0.6);
  }
  for (let i = 0; i < 200; i++) {
    const x = random() * W, y = S.top + random() * 436;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 160, y - 63, x + 340, y + 36);
    paint(null, i % 2 ? '#ffffff66' : '#0e4f9126', 0.5);
  }
  for (let x = 30; x < W; x += 140) {
    for (const y of [S.top, S.bottom]) {
      oval(x, y, 89, 176, radial(x, y, 105, '#ffffff90', '#ffffff00'));
    }
  }
}
function drawHouse() {
  const x = S.tee, y = S.mid;
  for (const [r, top, bottom, edge] of [
    [S.house + 3, '#f4fdff', '#bdeafd', '#6da7d6'],
    [S.house, '#177edf', '#1258ba', '#0f57b5'],
    [126, '#ffffff', '#dcf3ff', '#124faaa0'],
    [81, '#fc4263', '#d92048', '#d32544'],
    [34, '#ffffff', '#e7f6ff', '#ce2043']
  ]) {
    disc(x, y, r, vertical(y - r, y + r, top, bottom), edge, 1.8);
    disc(x, y, r - 2, null, '#ffffff45', 2);
  }
  disc(x, y, 6, '#1663b6');
}
function drawSheet() {
  ctx.save();
  rect(S.left, S.top, S.right - S.left, S.bottom - S.top,
    vertical(S.top, S.bottom, '#a0daef', '#d4f4ff', '#e5faff', '#c9edff', '#98ceee'));
  ctx.clip();
  for (let i = -2; i < W / 200; i++) {
    const x = 195 * i;
    path([x, S.top, x + 100, S.top, x + 325, S.bottom, x + 205, S.bottom], '#ffffff2b');
  }
  for (const y of [S.top + 13, S.bottom - 13]) line(0, y, W, y, '#388bb985', 2);
  for (const x of [S.nearHog, S.hog]) {
    rect(x - 6, S.top, 12, 436, '#df3956b0');
    rect(x - 3, S.top, 6, 436, '#dc3556cc');
    for (const y of [S.top + 28, S.bottom - 28]) {
      path([x + 12, y - 5, x + 20, y, x + 12, y + 5], '#a62d52ae');
    }
  }
  line(S.back, S.top, S.back, S.bottom, '#125aa499', 3);
  drawHouse();
  line(14, S.mid, 1266, S.mid, '#14396da6', 2);
  line(S.tee, S.top, S.tee, S.bottom, '#123870aa', 2);
  for (const x of [S.hack, S.tee]) {
    for (const offset of [-105, 105]) line(x - 7, S.mid + offset, x + 7, S.mid + offset, '#456e98', 2);
  }
  line(S.hack, S.top, S.hack, S.bottom, '#3674a676', 2);
  ctx.globalAlpha = 0.18;
  snowflake(360, 230, 36, '#1b68a1');
  title('AURORA', 360, 287, 42, '#1b68a1', 'center', 1);
  label('CURLING CLUB', 360, 316, 15, '#1b68a1', 'center', 4.5);
  for (const x of [58, 1220]) {
    snowflake(x, 217, 24, '#217caa');
    snowflake(x, 526, 24, '#217caa');
  }
  ctx.globalAlpha = 1;
  for (const x of [270, 440, 610]) {
    for (const y of [S.bottom - 33, S.top + 33]) {
      for (let i = 0; i < 3; i++) {
        const a = x + 14 * i;
        path([a, y - 8, a + 8, y, a, y + 8], null, '#3e92b96b', 4);
      }
    }
  }
  pebbleIce();
  rect(0, S.top, W, 38, vertical(S.top, S.top + 38, '#0e4c7e52', '#3e7eab00'));
  rect(0, S.bottom - 24, W, 24, vertical(S.bottom - 24, S.bottom, '#287ebb00', '#296ca044'));
  for (const y of [S.mid - 39, S.mid + 39]) {
    rect(44, y - 17, 29, 34, '#84aaca', 7, '#e1ffff', 3);
    rect(48, y - 15, 20, 29, '#2c435a', 5, '#182e40', 2);
    for (let j = -9; j <= 9; j += 6) line(52, y + j, 63, y + j, '#6b8a9e', 2);
  }
  ctx.restore();
}

// Granite lip, polished running band, painted cap and raised rotating grip.
function drawStone(rock, size = 1) {
  const { x, y, team, rotation } = rock, t = TEAMS[team];
  local(x, y, 0, size);
  oval(3, 6, 30, 25, radial(2, 5, 29, '#052955cb', '#0a315da6', '#0b426200'));
  oval(0, 3, 22, 20, '#162742', '#0b1d34', 1.6);
  oval(0, 1, 22, 20, horizontal(-22, 22, '#233454', '#9bb0bd', '#3d5169', '#273651', '#51647d'));
  oval(0, -2, 21.7, 19.5, radial(-7,-12, 31, '#efffff', '#9dadbd', '#596381', '#303e54'), '#24344c', 0.9);
  for (let i = 0; i < 68; i++) {
    const a = i * 2.4, r = 15 + (i % 7);
    disc(Math.sin(a) * r, Math.cos(a) * r * 0.89 - 1, 0.3 + (i % 3) * 0.22,
      i % 2 ? '#1c305491' : '#f0fbffb5');
  }
  oval(0, -3, 17, 15.5, '#15263f', '#e8f6ff', 0.9);
  oval(0, -4, 16, 15, radial(-6, -12, 25, t.light, t.color, t.dark), t.dark, 1);
  ctx.beginPath(); ctx.ellipse(0, -4, 14.2, 13.7, 0, 3.35, 5.15); paint(null, '#ffffffa3', 1.4);
  local(0, -4, rotation, 1, 0.95);
  rect(-12, -3, 25, 10, '#0a19465c', 5);
  disc(-9, 0, 6.4, t.dark);
  disc(9, 0, 6.4, t.dark);
  rect(-14, -7, 28, 12, vertical(-7, 5, t.light, t.color, t.dark), 5, t.dark, 1.5);
  line(-9, -5, 9, -5, '#ffffffe0', 1.4);
  path([-4, -1, 0, -4, 4, -1, 0, 3], '#ffffff');
  ctx.restore();
  sparkle(-13, -15, 3.8);
  ctx.restore();
}
function littleStone(x, y, team, left) {
  const t = TEAMS[team];
  local(x, y, 0);
  if (left) {
    rect(-12, -4, 24, 13, '#06182e', 6);
    rect(-11, -5, 22, 12, vertical(-5, 7, t.light, t.color, t.ink), 5, t.light);
    rect(-7, -10, 14, 4, t.color, 2);
    rect(-6, -8, 3, 5, t.color);
    line(-7, -3, 7, -3, '#ffffffac', 1.3);
    line(-10, 3, 10, 3, t.dark, 1.5);
  } else {
    rect(-11, -5, 22, 12, '#091a35', 5, '#54728f', 1.5);
    path([-6,-5,-6,-9, 6,-9], null, '#54728f', 1.5);
  }
  ctx.restore();
}

function drawGuide(rock, stones, sweep, isAiming) {
  const { points, hit, out } = tracePath(rock, stones, sweep);
  const stop = points.at(-1), ink = out ? '#d44049' : '#0a487c';
  const route = points.flatMap(p => [p.x, p.y]);
  path(route, null, '#ffffff99', 7);
  path(route, null, out ? '#c9404144' : '#14adce66', 4);
  if (isAiming) {
    const length = Math.min(930, Math.hypot(stop.x - rock.x, stop.y - rock.y));
    ctx.setLineDash([8, 9]);
    line(rock.x, rock.y, rock.x + length * Math.cos(rock.rotation),
      rock.y + length * Math.sin(rock.rotation), '#37708c85', 1.6);
    ctx.setLineDash([]);
  }
  for (let i = 2; i < points.length - 2; i++) {
    const p = points[i];
    disc(p.x, p.y, 4.3, ink, '#ffffff', 1.5);
  }
  local(stop.x, stop.y, 0);
  disc(0, 0, S.radius, out ? '#ff696944' : '#51ffe05c', '#ffffff', 5);
  disc(0, 0, S.radius, null, ink, 2.7);
  for (let j = 0; j < 4; j++) {
    line(0, 14, 0, 29, ink, 3);
    ctx.rotate(Math.PI / 2);
  }
  if (hit || out) {
    line(-6,-6,6,6, ink, 3); line(6,-6,-6,6,ink,3);
  } else disc(0, 0, 5, ink, 'white', 1.5);
  ctx.restore();
}
function drawTrail(game) {
  const { trail } = game;
  if (trail.length < 2) return;
  const random = seededRandom(48);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const p = trail[i], prev = trail[i - 1];
    const fade = clamp(1 - (game.time - p.t) / 1.25, 0, 1);
    ctx.globalAlpha = fade * (0.025 + p.intensity * 0.055);
    line(prev.x, prev.y, p.x, p.y, '#02c3f7', 15 + fade * 40);
    if (p.intensity > 0.12) {
      ctx.globalAlpha = p.intensity * fade * 0.27;
      line(prev.x, prev.y, p.x, p.y, '#b7ffff', 12 + fade * 23);
      line(prev.x, prev.y - 8, p.x, p.y - 8, 'white', 7);
      line(prev.x, prev.y + 8, p.x, p.y + 8, 'white', 7);
    }
    ctx.globalAlpha = fade * (0.12 + p.intensity * 0.65);
    if (i % 3) {
      const offset = (random() - 0.5) * (18 + fade * 38);
      const length = 8 + fade * random() * 94;
      line(p.x, p.y + offset, p.x - length, p.y + offset - 6 * fade * game.turn,
        i % 4 ? 'white' : '#07bedd', 1 + random() * 3.5);
    } else if (p.intensity > 0.15) {
      const dy = (random() - 0.5) * 64;
      line(p.x - 6, p.y + dy - 9, p.x + 4, p.y + dy + 8, '#ffffffaa', 2);
      if (i % 9 === 0) {
        ctx.globalAlpha = Math.min(1, fade * 2);
        sparkle(p.x, p.y + dy * 1.3, random() * 8 + 4);
      }
    }
  }
  ctx.restore();
}
function limb(points, color, width) {
  path(points, null, '#081934', width + 4);
  path(points, null, color, width);
}
function drawSweeper(team, stride, stroke, mirror) {
  const t = TEAMS[team], skin = mirror > 0 ? '#ffa974' : '#c4794f';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  oval(-8, 94, 52, 28, '#12386526');
  // Split running stance, skate soles, pants and two-tone speed stripes.
  for (const side of [1,-1]) {
    const knee = -37 + side * stride * 11, foot = -57 + side * stride * 17;
    const fy = 95 + side * 16 + stride * 6;
    local(foot, fy, 0.35 * side);
    rect(-15, -7, 26, 15, '#e6f6ff', 6, '#0a1732', 3);
    rect(-12, -7, 24, 12, '#233455', 5, '#0a1732', 2);
    line(-8, -3, -5, 2, '#819eba', 2);
    ctx.restore();
    limb([foot,fy, knee,fy - 5, -15,89 + side * 7], '#162c51', 14);
    path([foot,fy - 4, knee,fy - 9, -15,85 + side * 7], null, '#477092', 3.2);
  }
  limb([-18,82, 3,76, 15,66], t.ink, 34);
  limb([-13,87, 6,78, 15,68], t.color, 31);
  path([-19,72, -9,83, -5,101], null, '#fff8ea', 4);
  path([-13,69, -4,80, 0,98], null, t.dark, 2.5);
  path([-8,68, 6,64, 24,75, 20,86, 9,92, -1,86], t.color);
  sparkle(10, 80, 9);
  // Rear elbow grips the butt of the broom, front hand reaches down the shaft.
  const headX = 43 + (mirror > 0 ? 19 : 0) + stroke * 11;
  const headY = 7 + stroke * 12;
  const bx = -10 + stroke * 6, by = 63 + stroke * 3;
  const reachX = mix(bx, headX, 0.57), reachY = mix(by, headY, 0.57);
  limb([-7,76,-25,62,bx,by], t.dark, 14);
  path([-9,72,-24,60,bx,by - 4], null, t.color, 8);
  limb([22,75, 35,59, reachX,reachY], t.color, 15);
  path([19,69, 30,57, reachX,reachY], null, t.light, 3.8);
  line(23, 60, 36, 68, '#fff5f0', 5);
  line(27, 55, 40, 62, t.dark, 3);
  line(bx - 12, by + 11, headX, headY, '#122641', 6.3);
  line(bx - 12, by + 10, headX, headY - 1, '#afc6d7', 2.4);
  line(reachX + 2, reachY - 2, mix(bx, headX, 0.82), mix(by, headY, 0.82), '#ffb325', 4);
  for (const [x, y] of [[bx,by],[reachX,reachY]]) {
    disc(x, y, 8, '#192c50', '#071830', 2);
    line(x - 4, y - 3, x, y + 3, '#526786', 3);
    disc(x + 4, y + 1, 3, '#354974');
  }
  local(headX, headY, 0.24 + stroke * 0.3);
  rect(-7,-16, 15,33, '#132343', 4, '#071831', 1.6);
  rect(-5,-14, 9,28, '#ffb526', 3);
  rect(-4,-12, 4,23, '#fff291', 2);
  rect(-6,-5, 12,10, t.color, 2, '#122344', 2);
  ctx.restore();
  // Profile, hair, ribbed toque with a white club stripe and pom.
  local(9, 53, 0.35 + 0.09 * stride);
  disc(2,-1,18, '#251e39', '#081831', 2);
  path([-8,-7, -4,-17, 8,-20, 16,-14, 23,-9, 20,1, 11,12, -2,9], skin, '#221936', 2);
  disc(12,-11,2.4, '#172342');
  line(13,-6, 17,-4, '#b24849', 2.5);
  disc(-3,-12, 4, skin);
  path([-17,-10,-6,-16,-6,-8,0,-11,1,-1,10,7,-11,14], '#462435');
  disc(-3,5,18, t.dark, '#0b1830', 2);
  disc(-6,4,15, t.color);
  path([-20,-1,-13,-8,-4,-5,9,5,11,15,4,19,-3,11,-15,2], '#fff9ed', '#19213e', 1.3);
  line(-14, 2, 0, 15, t.light, 2.4);
  disc(-16,16, 7, '#f2ffff', '#15223d', 2);
  disc(-16,14, 4, 'white');
  ctx.restore();
}
function drawSweepTeam(game) {
  const a = game.active, force = game.input.intensity;
  for (const side of [-1, 1]) {
    const swing = Math.sin(game.time * 26 + side * 1.6);
    const y = a.y + side * (1 - force) * 21;
    local(a.x + (side > 0 ? -1 : 3), y, 0, 1, side);
    drawSweeper(a.team, Math.sin(game.time * 14 + side * 2), swing * force, side);
    ctx.restore();
    if (force > 0.12) {
      const random = seededRandom(side + Math.floor(game.time * 20));
      for (let i = 0; i < 22; i++) {
        const x = a.x + 30 + random() * 41;
        const dy = (random() - 0.5) * 62;
        line(x, y + dy, x - random() * 10, y + dy - side * random() * 5, '#ffffffee', 1 + random() * 3);
      }
    }
  }
}
function sweepCallout(game) {
  const a = game.active, power = game.input.intensity;
  const y = a.y > S.mid + 61 ? a.y - 101 : a.y + 95;
  local(a.x - 187, y, -0.075);
  for (let i = 0; i < 3; i++) slant(-110 + i * 12, -16, 17, 37, 12, '#18c5cc');
  slant(-85, -22, 170, 53, 15, '#09758e');
  slant(-85, -26, 170, 53, 15, '#082746', '#a5fff8', 2.5);
  path([-51,-16,-37,-16,-48,-1,-39,-1,-59,19,-53,3,-61,3], C.gold);
  title('SWEEP!', 17, -4, 26, C.mint);
  for (let i = 0; i < 10; i++) slant(-40 + i * 10.3, 12, 10, 6, 2, i < power * 10 ? C.mint : C.edge);
  ctx.restore();
}
function countMarker(s, index) {
  disc(s.x, s.y, 35, radial(s.x, s.y, 38, '#ffb83400', '#ffe44f98'));
  disc(s.x, s.y, 28, null, '#533b26', 6);
  disc(s.x, s.y, 28, null, C.gold, 4);
  const x = s.x + (s.x >= S.tee ? 27 : -27), y = s.y - 22;
  disc(x, y, 15, C.gold, '#142b43', 2.5);
  text(index + 1, x, y, 18, C.night, 'center');
}
function drawPlay(game) {
  const active = game.active;
  const aiming = ['aim','charge','ai-throw'].includes(game.phase);
  const moving = game.phase === 'slide' && !active.out && speedOf(active) && !active.contact;
  const rock = aiming ? launchStone(game.team, game) : active;
  // Follow the approach to the house. The scoreboard never moves with the camera.
  let zoom = 1;
  if (game.phase === 'slide') {
    const approach = clamp((active.x - 510) / 306, 0, 1);
    const settle = clamp(1 - game.settled / 0.58, 0, 1);
    zoom += 0.42 * approach * approach * (3 - 2 * approach) * settle;
  }
  ctx.save();
  rect(S.left, S.top, S.right - S.left, S.bottom - S.top, null);
  ctx.clip();
  const verticalRoom = (S.bottom - S.top) * (1 - 1 / zoom) / 2;
  const focusY = S.mid + clamp(((active?.y ?? S.mid) - S.mid) * (zoom - 1) * 1.6,
    -verticalRoom, verticalRoom);
  ctx.translate(1218, S.mid); ctx.scale(zoom, zoom); ctx.translate(-1218, -focusY);
  if (zoom !== 1) ctx.drawImage(arena, 0, 0);
  if (game.phase === 'slide') drawTrail(game);
  if (aiming || moving) drawGuide(rock, game.stones, game.input.intensity, aiming);
  if (moving && active.x < S.back - 18) drawSweepTeam(game);
  if (game.result) {
    if (game.result.points) {
      const radius = Math.hypot(game.result.counting.at(-1).x - S.tee, game.result.counting.at(-1).y - S.mid);
      ctx.setLineDash([6,6]);
      disc(S.tee, S.mid, radius, '#ffc23b22', '#ffd740', 2);
      ctx.setLineDash([]);
    }
    game.result.counting.forEach(countMarker);
  }
  for (const s of game.stones) if (!s.out) drawStone(s);
  if (aiming) drawStone(rock);
  for (const p of game.particles) {
    ctx.globalAlpha = Math.min(1, p.life * 5);
    sparkle(p.x, p.y, p.size * 1.6, '#fff');
  }
  ctx.globalAlpha = 1;
  if (moving && game.input.intensity > 0.1 && active.x > 280) sweepCallout(game);
  ctx.restore();
}

// Television score bug, club crest and last-rock indicator.
function drawSound(game) {
  const [x,y,w] = UI.mute;
  local(x + w / 2, y + w / 2, 0);
  disc(0,0,22, game.input.hover === 'mute' ? '#245076' : '#091e37', '#6891a9', 1.4);
  path([-13,-5,-8,-5, -1,-11,-1,11,-8,5,-13,5], C.snow);
  if (game.muted) {
    line(5,-4,13,4,C.snow,2.3); line(13,-4,5,4,C.snow,2.3);
  } else {
    for (const r of [7,12]) {
      ctx.beginPath(); ctx.arc(0,0,r,-0.86,0.86); paint(null,C.snow,2.3);
    }
  }
  ctx.restore();
}
function hammer(x,y) {
  local(x,y,-0.72);
  rect(-2,-5,4,18,C.gold,1);
  rect(-9,-9,18,8,C.gold,1);
  rect(-10,-10,3,10,C.gold,1);
  rect(7,-10,3,10,C.gold,1);
  ctx.restore();
}
function drawScoreboard(game) {
  rect(0,0,W,110,vertical(0,110,'#030f26ed','#08162d77','#09193200'));
  clubMark(55,50,75);
  title('AURORA', 100, 40, 34, '#fff', 'left', 0.4);
  label('CURLING CLUB', 101, 70, 14, C.mint, 'left', 2.8);

  local(632, 52, 0);
  const outer = [-368,-40,368,-40,348,41, -348,41];
  path(outer, '#081a32', '#040e20', 9);
  path(outer, vertical(-40,42,'#28476b','#102444','#091932'), '#6285a9', 1.7);
  for (const side of [-1,1]) {
    const team = side < 0 ? RED : BLUE, t = TEAMS[team];
    local(0,0,0,side,1);
    path([285,-39,366,-39,347,40,264,40], vertical(-39,40,t.color,t.ink,t.dark));
    path([287,-39,302,-39,278,40,263,40], '#ffffff1a');
    line(284,-39,263,40,t.light,2);
    line(76,39,345,39,t.color,4);
    line(76,-38,365,-38,t.light,2);
    ctx.restore();
    if (team === RED) fox(-315,-1,28);
    else snowflake(315,-1,29,'#efffff');
    title(t.name.toUpperCase(),side*176,-13,26,'#fff','center',0.6);
    for (let i = 0; i < MATCH.stones; i++) {
      littleStone(side * 176 + (i - 1.5) * 33,17,team,i < game.remaining[team]);
    }
  }
  path([-87,-42,87,-42,74,43,-74,43], vertical(-43,43,'#142a48','#030c21'), '#557498',1.7);
  for (const side of [-1,1]) {
    text(game.scores[side < 0 ? RED : BLUE],side*42,-1,52,'white','center');
  }
  rect(-9,-3,18,6,'#8da9c4',2);
  ctx.restore();

  rect(1016,14,179,76,'#071a34e3',12,'#375978',1.5);
  label('END',1034,37,18,C.dim);
  text(String(game.end),1097,36,32,'#fff');
  text('/ ' + MATCH.ends,1123,38,22,C.dim);
  line(1031,55,1180,55,'#37516a',1.5);
  hammer(1037,71);
  label('HAMMER',1054,72,12,C.gold,'left',0.4);
  text(TEAMS[game.hammer].name,1116,72,15,'#fff');
  drawSound(game);
}

function keycap(key,x,y,w=32,h=29) {
  rect(x,y+3,w,h,'#061024',6);
  rect(x,y,w,h,'#25415f',6,'#6893ad',1.4);
  text(key,x+w/2,y+h/2,15,'#fff','center');
}
function actionButton(game, box, words) {
  const [x,y,w,h] = box;
  const hovered = game.input.hover === 'advance';
  slant(x,y+5,w,h,14,'#159296');
  slant(x,y,w,h,14,vertical(y,y+h,hovered?'#f0ffff':'#92ffe5',C.mint,'#26e2cf'),'#c2fff4',1.8);
  path([x+39,y+h/2-10,x+55,y+h/2,x+39,y+h/2+10], '#063344');
  title(words,x+w*0.47,y+h/2,23,'#083444');
  path([x+w-55,y+25,x+w-55,y+38,x+w-76,y+38,x+w-70,y+32],null,'#0a5a62',3);
  line(x+w-76,y+38,x+w-70,y+44,'#0a5a62',3);
}
function turnButton(game, side, box) {
  const [x,y,w,h] = box;
  const name = side < 0 ? 'left' : 'right';
  const on = game.turn === side;
  const ink = on ? C.mint : C.dim;
  rect(x,y,w,h,on?'#104856':'#112745',9,game.input.hover===name?'#fff':on?C.mint:'#355375',on?2.3:1.3);
  local(x + 24,y+26,0,1,side);
  ctx.beginPath(); ctx.moveTo(-10,-9); ctx.quadraticCurveTo(7,-10,7,9); paint(null,ink,3);
  path([0,4,7,11,14,4],null,ink,3);
  ctx.restore();
  text(side < 0 ? 'Left' : 'Right',x+42,y+26,16,ink);
  text(side < 0 ? 'A' : 'D',x+w-14,y+26,14,ink,'center');
}
function drawPower(game) {
  const x=604, y=657, w=636, h=22;
  label('SHOT POWER',x,637,15,C.dim);
  const charge = game.phase === 'charge';
  text(charge ? 'Release to throw' : 'Hold SPACE or mouse button',x+325,637,16,C.snow,'center');
  title(charge ? Math.round(100*game.power)+'%' : 'READY',x+w,637,21,C.mint,'right');
  const zones = [
    [0,P.shortEnd,'SHORT','#7d91af'],[P.shortEnd,P.guardEnd,'GUARD','#55c5ff'],
    [P.guardEnd,P.drawEnd,'DRAW',C.mint],[P.drawEnd,1,'TAKEOUT','#ffbe61']
  ];
  rect(x-2,y-2,w+4,h+4,'#030d1e',5);
  for (const [a,b,name,color] of zones) {
    const start=x+w*a;
    const width=w*(b-a);
    rect(start,y,width-2,h,color,3);
    label(name,start+width/2,697,14,color,'center',1.1);
  }
  for (let i=1;i<40;i++) line(x+w*i/40,y+h,x+w*i/40,y+h-(i%4?6:12),'#0c2b4c88',1.4);
  if (charge) {
    const marker = x+w*game.power;
    rect(marker,y,x+w-marker,h,'#01112f6b',1);
    rect(marker-3,y-3,6,h+7,'white',2,'#10274a',1.4);
    path([marker-8,y-6,marker+8,y-6,marker,y+3],'white');
  } else {
    rect(x,y,w,h,'#14224362',3);
    line(x+w*P.draw,y-2,x+w*P.draw,y+h+2,'white',3);
  }
}
function drawIntensity(game) {
  const power = game.input.intensity;
  const x = 355;
  label(power>0.1?'SWEEP!   /   INTENSITY':'SWEEP INTENSITY',x,647,16,power>0.1?C.mint:C.dim);
  title(Math.round(100*power)+'%',839,646,25,power>0.1?C.mint:'white','right');
  for(let i=0;i<24;i++) {
    const color = i<Math.round(power*24) ? (i<11?'#32c9ef':i<20?'#37f3e0':'#90ffcb') : '#25405f';
    slant(x+i*20,667,22,25,6,color);
  }
  line(883,635,883,704,'#37516c',2);
  keycap('SPACE',923,642,77,31);
  text('or',1014,659,17,C.dim);
  rect(1050,639,24,36,null,12,C.snow,2.5);
  line(1062,645,1062,652,C.snow,2.5);
  path([1092,651,1086,657,1092,663],null,C.mint,2.5);
  line(1086,657,1116,657,C.mint,2.5);
  path([1110,651,1116,657,1110,663],null,C.mint,2.5);
  title('SWEEP',1176,657,23,C.mint);
  text('Hold the key or scrub the mouse',923,692,16,C.dim);
}
function drawControls(game) {
  const ai = game.team === BLUE;
  const t = TEAMS[game.team];
  rect(0,617,W,103,vertical(617,720,'#132c4c','#081932','#061229'));
  rect(0,617,W,2,'#427392');
  if (game.result) {
    const n = game.result.points;
    snowflake(54,669,27,C.mint);
    title(n ? 'COUNTING STONES' : 'BLANK END',101,652,23,C.snow,'left');
    text(n ? 'Only stones closer than the opposing team’s best count.' : 'Neither team scored. The hammer stays put.',
      101,687,17,C.dim);
    keycap('ENTER',1025,651,83,32);
    text(game.phase==='match-end'?'Play again':'Continue',1127,668,19,C.snow);
    return;
  }
  path([0,619,304,619,275,720,0,720],horizontal(0,295,t.dark+'99','#111f3d'));
  path([0,619,100,619,68,720,0,720],t.color+'32');
  line(304,619,275,720,t.color,4);
  drawStone({x:51,y:670,team:game.team,rotation:-0.32},1.5);
  const thrown = MATCH.stones - game.remaining[game.team] + (game.phase==='slide'?0:1);
  label('STONE  ' + thrown + ' / ' + MATCH.stones,102,647,15,t.light);
  if (ai) {
    title('FROSTBITE',101,673,24,'white','left');
    label('THROWING',104,696,14,C.sky);
    label('SHOT TYPE',374,648,15,C.dim);
    title(game.tactic.toUpperCase(),374,682,26,C.sky,'left');
    const planning = game.phase==='ai-throw';
    text(planning?'Frostbite is lining up a shot…':'Frostbite is on the ice',693,651,20,C.snow);
    for (let i=0;i<24;i++) slant(692+i*22,677,23,13,5,i/24<(planning?game.elapsed/MATCH.aiPause:game.power)?C.sky:'#26425e');
  } else {
    title('YOUR THROW',99,681,24,'white','left');
    if (game.phase==='slide') drawIntensity(game);
    else {
      label('CURL',326,635,14,C.dim);
      text(game.turn<0?'In-turn':'Out-turn',563,635,15,C.mint,'right');
      turnButton(game,-1,UI.left);
      turnButton(game,1,UI.right);
      drawPower(game);
    }
  }
  if (game.noticeTime>0) {
    ctx.globalAlpha = Math.min(1,game.noticeTime*4);
    rect(450,170,380,45,'#091f3df2',18,'#6fe8ee',1.5);
    text(game.notice,640,192,19,'white','center');
    ctx.globalAlpha = 1;
  }
}

function scoreTable(game) {
  const x=109, y=323;
  rect(x-5,y-18,394,137,'#07172f',10,'#35516b');
  label('END',x+18,y+3,14,C.dim);
  for(let i=0;i<MATCH.ends;i++) {
    text(i+1,x+167+i*45,y+3,16,i+1===game.end?C.mint:C.dim,'center');
  }
  text('TOT',x+356,y+3,14,C.mint,'center');
  line(x+4,y+21,x+381,y+21,'#2b4665');
  line(x+327,y-7,x+327,y+111,'#37536b');
  for (const team of [RED,BLUE]) {
    const row=y+45+45*team;
    littleStone(x+20,row,team,true);
    text(TEAMS[team].name,x+40,row,18,'white');
    for (let i=0;i<MATCH.ends;i++) {
      const value = game.history[i]?.[team];
      text(value??'–',x+167+i*45,row,19,value?'#fff':'#64819f','center');
    }
    text(game.scores[team],x+356,row,24,C.mint,'center');
  }
}
function drawResult(game) {
  const final = game.phase === 'match-end';
  const { team, points } = game.result;
  const [red,blue] = game.scores;
  const winner = final ? (red===blue?null:red>blue?RED:BLUE) : team;
  const subject = winner===null ? '' : TEAMS[winner].name.toUpperCase();
  const heading = final ? (subject?subject+' WINS!':'TIE GAME') : (points?subject+'  +'+points:'BLANK END');
  rect(0,154,840,436,horizontal(0,840,'#061834bb','#0c204878','#12274300'));
  rect(67,179,467,389,'#081931f7',22,'#75d5ee',2);
  rect(104,207,46,4,C.mint,2);
  label(final?'MATCH COMPLETE':'END '+game.end+' COMPLETE',166,209,15,C.mint);
  title(heading,103,260,heading.length>13?34:39,'white','left');
  if (winner===RED) fox(467,253,25);
  if (winner===BLUE) snowflake(471,253,25,C.sky);
  scoreTable(game);
  actionButton(game,UI.next,final?'PLAY AGAIN':game.end===MATCH.ends?'FINAL RESULT':'NEXT END');
}
function mountainLake() {
  arcticSky(487);
  disc(648,123,111,radial(648,123,111,'#acfff97d','#acfff900'));
  disc(648,123,36,'#e4ffff');
  mountains(434,211,169,'#618bba','#234673','#a2d5e4',18);
  mountains(466,164,238,'#386696','#102956','#c3edfc',932);
  forest(467,81,'#122548',13);
  forest(478,52,'#071c39',11);
  rect(0,478,W,242,vertical(478,720,'#237ba1','#8be9f4','#3987c2','#16518a'));
  const random=seededRandom(234);
  for (let i=0;i<900;i++) {
    const x=random()*W, y=478+random()*242;
    line(x,y,x+random()*130,y+random()*3,i%3?'#ffffff47':'#24559a44',random()*2);
  }
  for (const [radius,color] of [[570,'#1362b9b0'],[437,'#e8fbffcb'],[313,'#ed3a55cb'],[169,'#e8fdffde']]) {
    oval(262,689,radius,radius*0.32,color);
  }
  for (let i=0;i<70;i++) {
    const x=random()*W, y=491+random()*226;
    line(x,y,x+random()*105,y-13,'#ffffff63',1.3);
  }
  rect(0,0,W,H,horizontal(0,W,'#061e461c','#0c326200','#08133699'));
  oval(369,217,363,191,radial(369,217,344,'#071635d9','#091e4866','#0b294400'));
}
function posterRock(x,y,scale,team) {
  const t=TEAMS[team], random=seededRandom(19+team);
  local(x,y,0,scale);
  oval(0,44,195,35,radial(0,43,186,'#042047dd','#071c4780','#15264e00'));
  const granite=horizontal(-156,156,'#34465a','#8198af','#d0d9dd','#62748e','#26334a','#526882','#1d2b46');
  oval(0,16,152,52,'#0a1834','#0e1830',4);
  rect(-155,-37,310,92,granite,[40,40,43,43],'#081b34',4);
  oval(0,16,154,47,granite);
  ctx.save();
  rect(-153,-36,306,93,null,39); ctx.clip();
  for(let i=0;i<3400;i++) {
    const a=random()*314-157,b=random()*100-42;
    oval(a,b,random()*2.1,random()*1.7,i%2?'#f1ffff78':'#021d4291');
  }
  ctx.restore();
  for(const [offset,color,size] of [[-5,'#0c2345',10],[-2,'#98adc4',3],[19,'#13244177',3]]) {
    ctx.beginPath(); ctx.ellipse(0,offset,154,40,0,0,Math.PI); paint(null,color,size);
  }
  oval(0,-32,146,45,vertical(-80,2,'#93adb8','#4b5974','#cadce1','#415776'),'#203152',2);
  oval(0,-43,117,35,t.dark,'#102443',4);
  oval(0,-49,115,35,vertical(-82,-14,t.light,t.color,t.ink),'#ffffff88',1.6);
  oval(0,-53,96,27,vertical(-83,-23,t.light,t.color,t.dark));
  oval(2,-47,69,17,'#26134464');
  ctx.lineCap='round'; ctx.lineJoin='round';
  for (const [width,color,dy] of [[34,'#0b1833',0],[29,t.dark,0],[23,t.color,-4],[7,t.light,-10],[2,'#fff9f9',-13]]) {
    ctx.beginPath(); ctx.moveTo(55,-55);
    ctx.bezierCurveTo(52,-78,55,-98+dy,17,-98+dy);
    ctx.lineTo(-67,-98+dy); paint(null,color,width);
  }
  oval(53,-51,30,11,t.dark);
  oval(53,-57,27,10,t.color);
  path([-101,-34,-47,-26,9,-24,-44,-22,-83,-26],'#ffffffc9');
  sparkle(-97,-39,13); sparkle(-43,-110,9);
  for (let i=0;i<36;i++) {
    const dx=-166-random()*126,dy=55-random()*65;
    path([dx,dy,dx+8+random()*23,dy+6,dx+6,dy+8],i%2?'#ffffffac':'#77ecffb0');
  }
  ctx.restore();
}
function menuBackdrop() {
  mountainLake();
  posterRock(543,509,0.94,BLUE);
  posterRock(286,578,1.19,RED);
  for(const dx of [-1,1]) {
    line(368+dx*88,92,368+dx*211,92,'#96f5f5',2);
    sparkle(368+dx*72,92,7,C.mint);
    sparkle(368+dx*225,92,6,C.mint);
  }
  clubMark(368,87,125);
  title('AURORA',363,224,129,'#091e40','center',-3);
  title('AURORA',363,217,129,'#2982b2','center',-3);
  title('AURORA',363,209,129,'#f1ffff','center',-3);
  slant(111,280,507,59,17,'#0a2042e6');
  title('CURLING CLUB',366,309,43,C.mint,'center',5.2);
  sparkle(136,308,8); sparkle(590,308,8);
  sparkle(583,163,14);
  rect(750,81,486,561,'#05132968',25);
  rect(750,73,486,561,vertical(73,634,'#173757f7','#071b38fa','#07142ffa'),25,'#6a9fc3',2);
  rect(786,73,175,4,C.mint,2);
  title('HOW TO PLAY',807,128,31,'white','left');
  snowflake(1160,127,22,C.mint);
  line(806,163,1177,163,'#365571',1.6);
  for (const [i,heading,copy] of [
    [0,'Aim & curl','Move the mouse. A / D bends the line.'],
    [1,'Set the weight','Hold Space or mouse. Release to throw.'],
    [2,'Sweep the ice','Hold Space again or scrub the mouse.']
  ]) {
    const y=206+i*83;
    disc(830,y,23,'#144561','#33b8c0',1.6);
    title('0'+(i+1),830,y,19,C.mint);
    text(heading,871,y-13,21,C.snow);
    text(copy,871,y+14,16,C.dim,'left',false);
  }
  line(806,422,1177,422,'#365571',1.6);
  label('4 ENDS   /   4 STONES PER TEAM',807,449,16,C.mint);
  text('Each stone in the rings closer to the button',807,478,17,C.snow,'left',false);
  text('than your rival’s best earns one point.',807,501,17,C.snow,'left',false);
}
function drawMenu(game) {
  menuArt ??= layer(menuBackdrop);
  ctx.drawImage(menuArt,0,0);
  const random=seededRandom(96);
  for (let i=0;i<98;i++) {
    const x=random()*738, y=(random()*H+game.time*(9+random()*22))%H;
    disc(x,y,random()*2.5,'#f3ffffa8');
  }
  actionButton(game,UI.start,'START MATCH');
  drawSound(game);
}

function drawHelp() {
  rect(0, 0, W, H, '#030d20bc');
  rect(280, 96, 720, 540, '#020b1a99', 24);
  rect(280, 88, 720, 540, vertical(88, 628, '#173757', '#071b38', '#07142f'), 24, '#6a9fc3', 2);
  rect(320, 88, 168, 4, C.mint, 2);
  snowflake(345, 144, 24, C.mint);
  title('CONTROLS', 388, 144, 33, C.snow, 'left');
  label('PAUSED', 954, 144, 16, C.mint, 'right', 2);
  const rows = [
    ['Aim', 'Move the mouse over the ice.'],
    ['Curl', 'A / D or the arrow keys curl left or right.'],
    ['Charge', 'Hold Space or left mouse. Release to throw.'],
    ['Sweep', 'Hold Space again or move the mouse back and forth.'],
    ['Mute', 'Press M or click the speaker.'],
    ['Restart', 'Press Enter after the match to play again.']
  ];
  rows.forEach(([action, tip], i) => {
    const y = 214 + i * 56;
    line(320, y - 28, 960, y - 28, '#365571');
    text(action, 332, y, 20, C.mint);
    text(tip, 478, y, 19, C.snow, 'left', false);
  });
  line(320, 522, 960, 522, '#365571');
  keycap('H', 492, 558);
  text('or', 546, 573, 17, C.dim, 'center');
  keycap('ESC', 568, 558, 58);
  label('CLOSE HELP', 648, 573, 17, C.snow);
}

export function render(canvas,game) {
  ctx=canvas.getContext('2d');
  if(game.phase==='menu') {
    drawMenu(game);
  } else {
    arena ??= layer(() => { rinkBoards(); drawSheet(); });
    ctx.drawImage(arena,0,0);
    drawPlay(game);
    drawScoreboard(game);
    drawControls(game);
    if(game.result) drawResult(game);
  }
  if (game.helpOpen) drawHelp();
}
