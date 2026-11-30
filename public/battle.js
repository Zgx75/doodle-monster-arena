const MAX_ROUNDS = 30;
const beats = { fire: 'grass', grass: 'earth', earth: 'thunder', thunder: 'water', water: 'fire' };

function chooseSkill(skills, isLow, random) {
  const weights = skills.map((skill) => {
    // 高威力技較難抽中；低血量時回復技的抽選權重加倍。
    const powerWeight = skill.power >= 60 ? 0.5 : 1;
    return isLow && skill.type === 'heal' ? powerWeight * 2 : powerWeight;
  });
  let draw = random() * weights.reduce((sum, weight) => sum + weight, 0);
  return skills.find((skill, index) => {
    draw -= weights[index];
    return draw < 0;
  });
}

function elementMultiplier(attacker, defender) {
  if (beats[attacker] === defender) return 1.5;
  if (beats[defender] === attacker) return 0.75;
  return 1;
}

function act(actor, target, skill, random) {
  const { name, stats, element } = actor.monster;
  const result = { type: skill.type, damage: 0, heal: 0 };
  const action = name + ' 使用「' + skill.name + '」';

  if (skill.type === 'heal') {
    const previous = actor.hp;
    actor.hp = Math.round(Math.min(stats.hp, previous + skill.power * 0.8) * 10) / 10;
    result.heal = Math.round((actor.hp - previous) * 10) / 10;
    result.text = action + '，回復 ' + result.heal + ' HP。';
    return result;
  }

  if (skill.type === 'buff') {
    const stat = /^(?:提升|提高)攻擊/.test(skill.description) ? 'attack' : 'defense';
    const label = stat === 'attack' ? '攻擊' : '防禦';
    if (actor.buffs[stat] < 2) {
      actor.buffs[stat]++;
      result.text = action + '，' + label + '增加 20%（' + actor.buffs[stat] + '/2 層）。';
    } else {
      result.text = action + '，' + label + '已達 2 層。';
    }
    return result;
  }

  if (target.monster.element === 'wind' && random() < 0.15) {
    result.type = 'dodge';
    result.text = action + '，' + target.monster.name + ' 閃開了！';
    return result;
  }

  // 先計算攻防差，再套用屬性與 0.9–1.1 的波動，最後取整。
  const attack = stats.attack * (1 + actor.buffs.attack * 0.2);
  const defense = target.monster.stats.defense * (1 + target.buffs.defense * 0.2);
  const base = Math.max(1, attack * skill.power / 50 - defense * 0.5);
  result.damage = Math.round(base * elementMultiplier(element, target.monster.element) * (0.9 + random() * 0.2));
  target.hp = Math.max(0, Math.round((target.hp - result.damage) * 10) / 10);
  result.text = action + '，對 ' + target.monster.name + ' 造成 ' + result.damage + ' 點傷害。';
  return result;
}

// 戰鬥只使用輸入數值，不讀 DOM，也不改動原始怪獸。測試可傳入固定亂數函式。
export function simulateBattle(monsterA, monsterB, random = Math.random) {
  const fighter = (id, monster) => ({ id, monster, hp: monster.stats.hp, buffs: { attack: 0, defense: 0 } });
  const a = fighter('A', monsterA);
  const b = fighter('B', monsterB);
  const events = [];
  const speedDifference = monsterA.stats.speed - monsterB.stats.speed;

  for (let round = 1; round <= MAX_ROUNDS && a.hp > 0 && b.hp > 0; round++) {
    const aFirst = speedDifference === 0 ? random() < 0.5 : speedDifference > 0;
    const order = aFirst ? [a, b] : [b, a];
    for (const actor of order) {
      const target = actor === a ? b : a;
      const skill = chooseSkill(actor.monster.skills, actor.hp / actor.monster.stats.hp < 0.3, random);
      const result = act(actor, target, skill, random);
      events.push({ round, actor: actor.id, target: target.id, skill: skill.name, ...result, hpA: a.hp, hpB: b.hp });
      if (target.hp === 0) break;
    }
  }

  // 用交叉乘法比 HP 比例，保留回復產生的十分位。
  const scoreA = Math.round(a.hp * 10) * monsterB.stats.hp;
  const scoreB = Math.round(b.hp * 10) * monsterA.stats.hp;
  const winner = scoreA === scoreB ? null : scoreA > scoreB ? 'A' : 'B';
  const knockout = a.hp === 0 || b.hp === 0;
  const label = winner === 'A' ? monsterA.name : monsterB.name;
  const text = winner === null
    ? '30 回合結束，雙方剩餘 HP 比例相同，平手。'
    : (knockout ? '擊倒決勝，' : '30 回合結束，依剩餘 HP 比例判定，') + label + '（' + winner + '）獲勝！';
  events.push({
    round: events.at(-1).round, actor: null, target: null, skill: null, damage: 0, heal: 0,
    type: 'result', winner, knockout, hpA: a.hp, hpB: b.hp, text,
  });
  return events;
}

export function createBattlePlayer(arena, mountArena) {
  const fighters = {
    A: arena.querySelector('#fighter-a'),
    B: arena.querySelector('#fighter-b'),
  };
  const round = arena.querySelector('#round');
  const log = arena.querySelector('#battle-log');
  const skip = arena.querySelector('#skip-battle');
  const speeds = [...arena.querySelectorAll('[data-speed]')];
  const stage = arena.querySelector('#battle-scene');
  const fallback = stage.querySelector('.arena-fallback');
  const feedback = stage.querySelector('.combat-feedback');
  const status = arena.querySelector('#arena-status');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  let speed = 1;
  let events = [];
  let position = 0;
  let maxHp;
  let onEnd;
  let visual;

  function updateHp(side, hp) {
    const fighter = fighters[side];
    fighter.querySelector('.hp-caption strong').textContent = hp + ' / ' + maxHp[side];
    const track = fighter.querySelector('.hp-track');
    track.setAttribute('aria-valuenow', hp);
    track.firstElementChild.style.width = (100 * hp / maxHp[side]) + '%';
  }

  function animateEvent(event) {
    const labels = {
      attack: '−' + event.damage, heal: '+' + event.heal, dodge: '閃避', buff: '強化',
    };
    const number = document.createElement('span');
    number.className = 'floating-number ' + event.type;
    number.dataset.side = event.type === 'attack' || event.type === 'dodge' ? event.target : event.actor;
    number.textContent = labels[event.type];
    feedback.append(number);
    number.animate(
      [{ opacity: 0, offset: 0.26, transform: 'translate(-50%, 4px)' },
        { opacity: 1, offset: 0.47 }, { opacity: 0, transform: 'translate(-50%, -33px)' }],
      { duration: 610 / speed, easing: 'ease-out' },
    ).finished.catch(() => {}).finally(() => number.remove());
  }

  function showEvent(event, animate) {
    const motion = animate && !reducedMotion.matches;
    visual?.play(event, speed, motion);
    updateHp('A', event.hpA);
    updateHp('B', event.hpB);
    round.textContent = event.type === 'result' ? '對戰結束 · 共 ' + event.round + ' 回合' : '第 ' + event.round + ' 回合';
    const item = document.createElement('li');
    item.textContent = event.type === 'result' ? event.text : '第 ' + event.round + ' 回合 · ' + event.text;
    item.dataset.action = event.type;
    log.append(item);
    if (event.type === 'result') {
      skip.disabled = true;
      for (const button of speeds) button.disabled = true;
      if (motion && visual && event.winner) timer = setTimeout(() => onEnd(event), 685 / speed);
      else onEnd(event);
    } else if (motion) {
      animateEvent(event);
    }
  }

  function schedule() {
    timer = setTimeout(() => {
      showEvent(events[position++], true);
      log.scrollTop = log.scrollHeight;
      if (position < events.length) schedule();
    }, 670 / speed);
  }

  for (const button of speeds) {
    button.addEventListener('click', () => {
      speed = Number(button.dataset.speed);
      for (const option of speeds) option.setAttribute('aria-pressed', String(option === button));
      if (position < events.length) {
        clearTimeout(timer);
        schedule();
      }
    });
  }

  skip.addEventListener('click', () => {
    clearTimeout(timer);
    for (const animation of feedback.getAnimations({ subtree: true })) animation.cancel();
    feedback.replaceChildren();
    while (position < events.length) showEvent(events[position++], false);
    log.scrollTop = log.scrollHeight;
  });

  function stop() {
    clearTimeout(timer);
    for (const animation of feedback.getAnimations({ subtree: true })) animation.cancel();
    feedback.replaceChildren();
    visual?.dispose();
    visual = null;
  }

  return {
    stop,
    play(nextEvents, monsters, images, finish) {
      stop();
      events = nextEvents;
      onEnd = finish;
      position = 0;
      maxHp = { A: monsters[0].stats.hp, B: monsters[1].stats.hp };
      visual = mountArena(stage, monsters);
      fallback.hidden = status.hidden = Boolean(visual);
      ['A', 'B'].forEach((side, index) => {
        const fighter = fighters[side];
        fighter.querySelector('h2').textContent = side + ' · ' + monsters[index].name;
        const portrait = fallback.children[index];
        portrait.src = images[index];
        portrait.alt = monsters[index].name + (monsters[index].id ? '的角色插圖' : '的原始圖片');
        const track = fighter.querySelector('.hp-track');
        track.setAttribute('aria-label', monsters[index].name + '的 HP');
        track.setAttribute('aria-valuemin', 0);
        track.setAttribute('aria-valuemax', maxHp[side]);
        updateHp(side, maxHp[side]);
      });
      round.textContent = '第 1 回合';
      log.replaceChildren();
      skip.disabled = false;
      for (const button of speeds) button.disabled = false;
      schedule();
    },
  };
}
