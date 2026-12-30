import { UI, SHEET, WIDTH, HEIGHT, MATCH, RED, clamp } from './config.js';

function inButton([x, y, w, h], point) {
  return point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h;
}

export function chargeWeight(seconds) {
  // Bounce at full power so a player can wait for another pass.
  return 1 - Math.abs(1 - (seconds / MATCH.chargeTime) % 2);
}

export function updateSweep(input, dt) {
  const goal = input.space ? 1 : input.brushing;
  input.brushing = Math.max(0, input.brushing - 2.6 * dt);
  input.intensity += (goal - input.intensity) * (1 - Math.exp(-13 * dt));
  if (input.intensity < 0.01) input.intensity = 0;
  return input.intensity;
}

export function bindControls(canvas, game, actions) {
  const { input } = game;
  let chargeReleasedInHelp = false;
  function toggleHelp() {
    game.helpOpen = !game.helpOpen;
    input.hover = '';
    input.last = null;
    canvas.style.cursor = 'default';
    if (chargeReleasedInHelp) cancelInput();
    chargeReleasedInHelp = false;
  }
  function releaseCharge(source) {
    if (!game.helpOpen) actions.release(source);
    else if (game.phase === 'charge' && game.charging === source) {
      // A release during help must neither throw a stone nor leave the meter running.
      chargeReleasedInHelp = true;
    }
  }
  const aiming = () => game.phase === 'aim' || game.phase === 'charge';
  const sweeping = () => game.phase === 'slide' && game.team === RED;
  const point = event => {
    const r = canvas.getBoundingClientRect();
    return { x: (event.clientX - r.left) * WIDTH / r.width,
             y: (event.clientY - r.top) * HEIGHT / r.height };
  };
  function aimAt(p) {
    if (p.y < SHEET.top || p.y > SHEET.bottom || p.x < SHEET.hack) return;
    game.angle = clamp(Math.atan2(p.y - SHEET.mid, Math.max(200, p.x - SHEET.hack)), -0.4, 0.4);
  }
  function buttonAt(p) {
    if (inButton(UI.mute, p)) return 'mute';
    if (game.phase === 'menu' && inButton(UI.start, p)) return 'advance';
    if (['end-score', 'match-end'].includes(game.phase) && inButton(UI.next, p)) return 'advance';
    if (aiming() && inButton(UI.left, p)) return 'left';
    if (aiming() && inButton(UI.right, p)) return 'right';
    return '';
  }
  canvas.addEventListener('pointermove', e => {
    if (game.helpOpen) return;
    const p = point(e);
    input.hover = buttonAt(p);
    canvas.style.cursor = input.hover ? 'pointer' : aiming() ? 'crosshair' : 'default';
    if (aiming()) aimAt(p);
    if (sweeping() && input.last) {
      const distance = Math.hypot(p.x - input.last.x, p.y - input.last.y);
      input.brushing = Math.min(1, input.brushing + distance / 140);
    }
    input.last = p;
  });
  canvas.addEventListener('pointerdown', e => {
    if (game.helpOpen || e.button !== 0) return;
    actions.unlock();
    const p = point(e), button = buttonAt(p);
    if (button === 'mute') actions.mute();
    else if (button === 'advance') actions.advance();
    else if (button) game.turn = button === 'left' ? -1 : 1;
    else if (game.phase === 'aim' && p.y > 110) {
      aimAt(p);
      canvas.setPointerCapture(e.pointerId);
      actions.charge('mouse');
    }
  });
  canvas.addEventListener('pointerup', e => {
    if (e.button === 0) releaseCharge('mouse');
  });
  window.addEventListener('keydown', e => {
    const key = e.code;
    if ((key === 'KeyH' && !e.ctrlKey && !e.metaKey && !e.altKey) ||
        (key === 'Escape' && game.helpOpen)) {
      e.preventDefault();
      if (!e.repeat) toggleHelp();
      return;
    }
    if (!['Space', 'Enter', 'KeyM', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(key)) return;
    e.preventDefault();
    if (game.helpOpen || e.repeat) return;
    actions.unlock();
    if (key === 'KeyM') actions.mute();
    if (key === 'Enter') actions.advance();
    if (aiming()) {
      if (key === 'KeyA' || key === 'ArrowLeft') game.turn = -1;
      if (key === 'KeyD' || key === 'ArrowRight') game.turn = 1;
      if (key === 'Space') actions.charge('keyboard');
    } else if (key === 'Space') {
      if (sweeping()) input.space = true;
      else actions.advance();
    }
  });
  window.addEventListener('keyup', e => {
    if (e.code !== 'Space') return;
    input.space = false;
    releaseCharge('keyboard');
  });
  function cancelInput() {
    input.space = false;
    input.brushing = 0;
    if (game.phase === 'charge') game.phase = 'aim';
  }
  canvas.addEventListener('pointercancel', cancelInput);
  window.addEventListener('blur', cancelInput);
}
