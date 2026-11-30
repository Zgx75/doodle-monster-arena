import { GUARD, GUARD_REDUCTION } from './battle.js';

const keys = { A: ['Q', 'W', 'E', 'R'], B: ['U', 'I', 'O', 'P'] };
const sides = Object.keys(keys);

export function createKeyboardBattle(controls, player, skillTypes) {
  const instruction = controls.querySelector('.turn-instruction');
  const panels = Object.fromEntries(sides.map((side) => [side, controls.querySelector('[data-player=' + side + ']')]));
  const shortcuts = new Map();
  const held = new Map();
  let battle = null;
  let players;
  let frame;

  function showStatus(side, status) {
    const panel = panels[side];
    if (panel.dataset.state === status) return;
    panel.dataset.state = status;
    panel.querySelector('.player-choice-status').textContent = {
      ready: '可出招', acting: '出招中', guard: '防禦中', ended: '對戰結束',
    }[status];
  }

  function syncGuard(side) {
    const state = players[side];
    const enabled = [...held.values()].some((move) => move.side === side && move.action === GUARD);
    if (state.guarding === enabled) return;
    state.guarding = enabled;
    const event = battle.setGuard(side, enabled);
    player.setGuarding(side, enabled);
    if (event) player.showLive([event]);
  }

  function press(source, move) {
    if (!battle || battle.finished || held.has(source)) return;
    held.set(source, move);
    move.button.toggleAttribute('data-held', true);
    if (move.action === GUARD) syncGuard(move.side);
    else {
      players[move.side].pending = move.action;
      useReadySkill(move.side, performance.now());
    }
  }

  function release(source) {
    const move = held.get(source);
    if (!move) return;
    held.delete(source);
    move.button.toggleAttribute('data-held', [...held.values()].includes(move));
    if (move.action === GUARD) syncGuard(move.side);
  }

  function clearInputs() {
    for (const source of held.keys()) release(source);
    if (players) for (const side of sides) players[side].pending = null;
  }

  function useReadySkill(side, now) {
    const state = players[side];
    if (state.guarding || now < state.readyAt) return;
    const action = state.pending ?? [...held.values()].findLast((move) => move.side === side && move.action !== GUARD)?.action;
    if (action === undefined) return;
    state.pending = null;
    state.readyAt = now + state.recovery;
    player.showLive(battle.useSkill(side, action));
  }

  function tick(now) {
    if (!battle) return;
    for (const side of sides) {
      if (battle.finished) break;
      useReadySkill(side, now);
      if (!battle) return;
      const state = players[side];
      showStatus(side, state.guarding ? 'guard' : now < state.readyAt ? 'acting' : 'ready');
    }
    if (!battle) return;
    if (battle.finished) {
      clearInputs();
      for (const side of sides) {
        showStatus(side, 'ended');
        for (const button of panels[side].querySelectorAll('button')) button.disabled = true;
      }
    } else {
      frame = requestAnimationFrame(tick);
    }
  }

  function makeButton(side, key, action, title, note) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'player-move';
    button.setAttribute('aria-keyshortcuts', key);
    const cap = document.createElement('kbd');
    cap.setAttribute('aria-hidden', 'true');
    cap.textContent = key;
    const label = document.createElement('span');
    const name = document.createElement('strong');
    const detail = document.createElement('small');
    name.textContent = title;
    detail.textContent = note;
    label.append(name, detail);
    button.append(cap, label);
    const move = { side, action, button };
    const pointerSource = (event) => 'pointer:' + event.pointerId;
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !battle || battle.finished) return;
      button.setPointerCapture(event.pointerId);
      press(pointerSource(event), move);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(name, (event) => release(pointerSource(event)));
    }
    button.addEventListener('contextmenu', (event) => event.preventDefault());
    button.addEventListener('click', (event) => {
      if (event.detail !== 0 || !battle || battle.finished) return;
      if (action !== GUARD) players[side].pending = action;
      else if (held.has(button)) release(button);
      else press(button, move);
    });
    shortcuts.set('Key' + key, move);
    return button;
  }

  document.addEventListener('keydown', (event) => {
    if (!battle || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest('input,select,textarea,[contenteditable]')) return;
    const move = shortcuts.get(event.code);
    if (!move) return;
    event.preventDefault();
    press(event.code, move);
  });
  document.addEventListener('keyup', (event) => release(event.code));
  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInputs();
  });

  return {
    start(nextBattle, monsters) {
      battle = nextBattle;
      players = {};
      shortcuts.clear();
      for (const [index, side] of sides.entries()) {
        players[side] = { pending: null, readyAt: 0, guarding: false, recovery: 500 - monsters[index].stats.speed * 1.55 };
        const moves = monsters[index].skills.map((skill, action) => makeButton(
          side, keys[side][action], action, skill.name, skillTypes[skill.type] + ' · ' + skill.power,
        ));
        moves.push(makeButton(side, keys[side].at(-1), GUARD, '防禦', '按住減傷 ' + GUARD_REDUCTION + '%'));
        panels[side].querySelector('.player-moves').replaceChildren(...moves);
        showStatus(side, 'ready');
      }
      instruction.textContent = '連按或長按技能鍵出招。按住防禦鍵擋招，放開後可再次出招。';
      controls.hidden = false;
      frame = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(frame);
      clearInputs();
      battle = null;
      players = null;
      controls.hidden = true;
    },
  };
}
