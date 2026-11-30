import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRealtimeBattle, simulateBattle } from '../public/battle.js';

const attack = { name: '擊打', description: '造成傷害。', power: 50, type: 'attack' };
const heal = { name: '小點心', description: '回復體力。', power: 23, type: 'heal' };
const buff = { name: '硬殼', description: '提升防禦。', power: 20, type: 'buff' };

function monster(name, element, stats = {}, skills = [attack]) {
  return { name, element, stats: { hp: 80, attack: 60, defense: 20, speed: 50, ...stats }, skills };
}

test('先手、相剋與傷害公式；擊倒後結束，且保留原始怪獸', () => {
  const a = monster('火球', 'fire', { speed: 75 });
  const b = monster('草球', 'grass');
  const original = structuredClone([a, b]);
  const events = simulateBattle(a, b, () => 0.5);
  assert.equal(events[0].actor, 'A');
  assert.equal(events[0].damage, 75);
  assert.equal(events[0].hpB, 5);
  assert.equal(events[1].damage, 38);
  assert.equal(events.at(-1).winner, 'A');
  assert.equal(events.at(-1).hpB, 0);
  assert.deepEqual([a, b], original);
});

test('回復保留小數，並以最大 HP 為上限', () => {
  const a = monster('石球', 'earth', { attack: 24 });
  const b = monster('草球', 'grass', { speed: 70 }, [heal]);
  const events = simulateBattle(a, b, () => 0.5);
  assert.equal(events[0].heal, 0);
  const nextHeal = events[2];
  assert.equal(nextHeal.heal, 11);
  assert.equal(nextHeal.hpB, 80);
  const biggerHit = monster('水球', 'water', { attack: 45 });
  const later = simulateBattle(biggerHit, b, () => 0.5);
  assert.equal(later[2].heal, 18.4);
});

test('風屬性在亂數低於 0.15 時閃避', () => {
  const a = monster('火球', 'fire', { speed: 80 });
  const b = monster('風球', 'wind');
  const event = simulateBattle(a, b, () => 0.1)[0];
  assert.equal(event.type, 'dodge');
  assert.equal(event.hpB, 80);
});

test('防禦強化每層 20%，最多兩層', () => {
  const a = monster('石球', 'earth', { hp: 200, speed: 70, defense: 40 }, [buff]);
  const b = monster('火球', 'fire', { attack: 40 });
  const events = simulateBattle(a, b, () => 0.5);
  assert.deepEqual(events.slice(0, 6).filter((event) => event.type === 'attack').map((event) => event.damage), [16, 12, 12]);
  assert.match(events[4].text, /已達 2 層/);
});

test('30 回合依 HP 百分比判定；比例相同時平手', () => {
  const a = monster('大石', 'earth', { hp: 200, attack: 10, defense: 100 });
  const b = monster('小石', 'earth', { hp: 100, attack: 10, defense: 100 });
  const events = simulateBattle(a, b, () => 0.9);
  assert.equal(events[0].actor, 'B');
  assert.equal(events.length, 61);
  assert.equal(events.at(-1).round, 30);
  assert.equal(events.at(-1).winner, 'A');
  assert.equal(simulateBattle(a, a, () => 0.5).at(-1).winner, null);
});

test('按住防禦會持續減傷，放開後恢復原本傷害', () => {
  const a = monster('火球', 'fire', { speed: 80 });
  const b = monster('石球', 'earth', { hp: 180, speed: 20 });
  const duel = createRealtimeBattle(a, b, () => 0.5);
  assert.equal(duel.setGuard('B', true).type, 'guard');
  assert.equal(duel.setGuard('B', true), null);
  assert.deepEqual(duel.useSkill('B', 0), []);
  const first = duel.useSkill('A', 0)[0];
  assert.equal(first.damage, 30);
  assert.equal(first.guarded, true);
  assert.equal(duel.useSkill('A', 0)[0].hpB, 120);
  duel.setGuard('B', false);
  const last = duel.useSkill('A', 0)[0];
  assert.equal(last.damage, 50);
  assert.equal(last.hpB, 70);
});

test('即時模式可獨立出招，回復與強化維持各自的狀態', () => {
  const empower = { ...buff, description: '提升攻擊。' };
  const a = monster('石球', 'earth', { hp: 200, attack: 44, speed: 70 }, [attack, heal, empower]);
  const b = monster('火球', 'fire', { hp: 200, attack: 30, speed: 40 });
  const duel = createRealtimeBattle(a, b, () => 0.5);
  assert.throws(() => duel.useSkill('A', 5), RangeError);

  assert.equal(duel.useSkill('A', 2)[0].type, 'buff');
  assert.equal(duel.useSkill('B', 0)[0].hpA, 180);
  const recovery = duel.useSkill('A', 1)[0];
  assert.equal(recovery.heal, 18.4);
  assert.equal(recovery.hpA, 198.4);
  const third = duel.useSkill('A', 0)[0];
  assert.equal(third.damage, 43);
  assert.equal(third.hpB, 157);
});

test('同一玩家可以連續出招，擊倒後停止接受輸入', () => {
  const a = monster('火球', 'fire');
  const b = monster('石球', 'earth', { hp: 100 });
  const duel = createRealtimeBattle(a, b, () => 0.5);
  assert.equal(duel.useSkill('A', 0)[0].hpB, 50);
  const final = duel.useSkill('A', 0);
  assert.deepEqual(final.map((event) => event.type), ['attack', 'result']);
  assert.equal(final[1].winner, 'A');
  assert.equal(duel.finished, true);
  assert.deepEqual(duel.useSkill('B', 0), []);
  assert.equal(duel.setGuard('B', true), null);
});
