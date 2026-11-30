import { createDrawingBoard } from './canvas.js';
import { createRealtimeBattle, createBattlePlayer, simulateBattle } from './battle.js';
import { createKeyboardBattle } from './keyboard-battle.js';
import { mountArena, mountMonsterPreview } from './monster-3d.js';
import { prepareArtwork } from './source-shape.js';
import { presets } from './presets.js';

const get = (id) => document.getElementById(id);
const sides = ['A', 'B'];
const elements = {
  fire: ['🔥', '火'], water: ['💧', '水'], thunder: ['⚡', '雷'],
  grass: ['🌿', '草'], earth: ['🪨', '地'], wind: ['🍃', '風'],
};
const stats = [['hp', '生命', 200], ['attack', '攻擊', 100], ['defense', '防禦', 100], ['speed', '速度', 100]];
const skillTypes = { attack: '攻擊', heal: '回復', buff: '強化' };
const providerNames = { openai: 'OpenAI', gemini: 'Gemini' };
const previewDisposers = [];
let pending = false;
let matchup = null;
let generationRequest = null;
let battleOrigin = 'draw';

const boards = sides.map((side, index) => {
  const board = get('board-template').content.firstElementChild.cloneNode(true);
  board.classList.add('side-' + side.toLowerCase());
  board.querySelector('.side-label').textContent = side;
  board.querySelector('.board-title').textContent = '怪獸 ' + side;
  board.querySelector('.board-hint').textContent = ['試試尖牙或爪子', '試試翅膀或厚殼'][index];
  board.querySelector('canvas').setAttribute('aria-label', '怪獸 ' + side + ' 的繪圖畫布');
  get('drawing-boards').append(board);
  return createDrawingBoard(board, updateGenerateButton);
});

function updateGenerateButton() {
  get('generate').disabled = pending || !boards.every((board) => board.hasInk);
}

function node(tag, value, className) {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
}

function setStage(id) {
  for (const section of document.querySelectorAll('main > section')) section.hidden = section.id !== id;
  const stage = get(id);
  const heading = stage.querySelector('h1');
  const inDetail = id === 'monster-detail';
  const rosterVisible = id === 'bestiary' || inDetail;
  if (rosterVisible) stage.append(get('roster-tray'));
  const bestiaryMode = rosterVisible || (id === 'battle' && battleOrigin === 'bestiary');
  get('steps').hidden = bestiaryMode;
  get(bestiaryMode ? 'nav-bestiary' : 'nav-draw').setAttribute('aria-current', 'page');
  get(bestiaryMode ? 'nav-draw' : 'nav-bestiary').removeAttribute('aria-current');
  const title = bestiaryMode ? '怪獸圖鑑｜塗鴉怪獸競技場' : '塗鴉怪獸競技場';
  document.title = inDetail ? heading.textContent + '｜' + title : title;
  for (const step of get('steps').children) {
    if (step.dataset.step === id) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
}

function disposePreviews() {
  for (const dispose of previewDisposers.splice(0)) dispose();
}

function renderStats(container, values) {
  container.replaceChildren(...stats.map(([key, name, max]) => {
    const row = node('div', '', 'stat');
    const bar = document.createElement('meter');
    bar.setAttribute('aria-label', name);
    bar.max = max;
    bar.value = values[key];
    row.append(node('span', name), bar, node('strong', values[key]));
    return row;
  }));
}

function renderSkills(container, skills) {
  container.replaceChildren(...skills.map((skill) => {
    const item = document.createElement('li');
    const heading = node('div', '', 'skill-heading');
    heading.append(node('strong', skill.name), node('span', skillTypes[skill.type] + ' · ' + skill.power));
    item.append(heading, node('p', skill.description));
    return item;
  }));
}

function renderCard(monster, image, side) {
  const card = get('card-template').content.firstElementChild.cloneNode(true);
  const [icon, label] = elements[monster.element];
  card.classList.add('side-' + side.toLowerCase());
  card.querySelector('.side-label').textContent = side;
  card.querySelector('h2').textContent = monster.name;
  const element = card.querySelector('.element');
  element.dataset.element = monster.element;
  element.textContent = icon + ' ' + label + '屬性';
  const portrait = card.querySelector('img');
  portrait.src = image;
  portrait.alt = monster.name + (monster.id ? '的角色插圖' : '的原始圖片');
  if (monster.id) card.querySelector('summary').textContent = '查看角色插圖';
  const preview = card.querySelector('.model-preview');
  const hint = card.querySelector('.model-hint');
  const dispose = mountMonsterPreview(preview, monster.model3d);
  if (dispose) {
    preview.tabIndex = 0;
    preview.setAttribute('role', 'group');
    preview.setAttribute('aria-label', monster.name + '的 3D 模型，使用左右方向鍵旋轉');
    previewDisposers.push(dispose);
  } else {
    preview.hidden = true;
    hint.textContent = '此瀏覽器無法顯示 3D 模型。';
    card.querySelector('.source-drawing').open = true;
  }
  for (const feature of monster.visualFeatures) card.querySelector('.features').append(node('li', feature));
  card.querySelector('.story').textContent = monster.background;
  renderStats(card.querySelector('.stats'), monster.stats);
  renderSkills(card.querySelector('.skills'), monster.skills);
  return card;
}

function showCards(data, artwork) {
  disposePreviews();
  const monsters = [data.monsterA, data.monsterB];
  const images = artwork.map((image) => image.original);
  const [a, b] = monsters;
  const comparison = get('comparison');
  const rows = stats.map(([key, label]) => {
    const row = document.createElement('li');
    const difference = a.stats[key] - b.stats[key];
    const leader = difference === 0 ? '持平' : (difference > 0 ? 'A' : 'B') + ' +' + Math.abs(difference);
    row.append(node('span', label), node('strong', leader));
    return row;
  });
  comparison.querySelector('ul').replaceChildren(...rows);
  get('card-a').replaceChildren(renderCard(a, images[0], 'A'));
  get('card-b').replaceChildren(renderCard(b, images[1], 'B'));
  get('source-info').textContent = data.provider === 'mock'
    ? '本機示範使用預設怪獸。'
    : providerNames[data.provider] + ' 已重新設計兩隻圖鑑風格的怪獸。';
  matchup = { monsters, images };
  setStage('cards');
}

async function generate(fromCards = false) {
  if (pending || !boards.every((board) => board.hasInk)) return;
  pending = true;
  const request = new AbortController();
  generationRequest = request;
  const message = get(fromCards ? 'cards-message' : 'draw-message');
  const button = get(fromCards ? 'regenerate' : 'generate');
  const originalText = button.innerHTML;
  button.textContent = '生成中…';
  message.classList.remove('error');
  message.textContent = '正在辨識特徵並重畫成圖鑑風格。';
  for (const board of boards) board.setLocked(true);
  for (const id of ['regenerate', 'edit-drawings', 'start-battle']) get(id).disabled = true;
  updateGenerateButton();

  try {
    const artwork = boards.map((board) => prepareArtwork(board.exportArtwork()));
    const response = await fetch('/api/generate-monsters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageA: artwork[0].promptImage, imageB: artwork[1].promptImage }),
      signal: request.signal,
    });
    const data = await response.json().catch(() => null);
    if (request.signal.aborted) {
      message.textContent = '';
      return;
    }
    if (!response.ok || !data?.monsterA?.model3d || !data?.monsterB?.model3d) {
      message.classList.add('error');
      message.textContent = data?.error || '伺服器未回傳完整的怪獸資料，請稍後再試。';
      return;
    }
    showCards(data, artwork);
    message.textContent = '';
  } catch {
    if (request.signal.aborted) {
      message.textContent = '';
      return;
    }
    message.classList.add('error');
    message.textContent = '連線失敗。請確認伺服器已啟動，再重新生成。';
  } finally {
    generationRequest = null;
    pending = false;
    button.innerHTML = originalText;
    for (const board of boards) board.setLocked(false);
    for (const id of ['regenerate', 'edit-drawings', 'start-battle']) get(id).disabled = false;
    updateGenerateButton();
  }
}

async function showGenerationMode() {
  const note = get('generation-mode');
  try {
    const response = await fetch('/api/generation-mode', { cache: 'no-store' });
    if (!response.ok) throw new Error('Generation mode unavailable');
    const { provider } = await response.json();
    note.textContent = provider === 'mock'
      ? '目前為本機示範。設定 OpenAI API 金鑰即可開啟圖片辨識。'
      : '生成時會將圖片傳給 ' + providerNames[provider] + ' 辨識。';
  } catch {
    note.textContent = '無法取得生成模式，請確認伺服器設定。';
  }
}

get('generate').addEventListener('click', () => generate());
get('regenerate').addEventListener('click', () => generate(true));
get('edit-drawings').addEventListener('click', () => {
  disposePreviews();
  get('cards-message').textContent = '';
  setStage('draw');
});

const battlePlayer = createBattlePlayer(get('battle'), mountArena);
const keyboardBattle = createKeyboardBattle(get('player-controls'), battlePlayer, skillTypes);

function stopMatch() {
  keyboardBattle.stop();
  battlePlayer.stop();
}

function playMatch({ monsters, images }, origin, mode) {
  battleOrigin = origin;
  keyboardBattle.stop();
  disposePreviews();
  get('battle-result').hidden = true;
  get('winner-card').replaceChildren();
  get('keep-drawings-option').hidden = origin === 'bestiary';
  get('replay').textContent = origin === 'bestiary' ? '返回圖鑑' : '再來一場';
  const twoPlayers = mode === 'local';
  get('battle').dataset.mode = mode;
  setStage('battle');
  battlePlayer.start(monsters, images, (result) => {
    keyboardBattle.stop();
    const winnerIndex = sides.indexOf(result.winner);
    const winner = monsters[winnerIndex];
    get('result-title').textContent = winner ? winner.name + ' 獲勝！' : '本場平手！';
    get('result-description').textContent = result.text;
    if (winner) get('winner-card').append(renderCard(winner, images[winnerIndex], result.winner));
    get('battle-result').hidden = false;
    get('result-title').focus({ preventScroll: true });
    get('battle-result').scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, twoPlayers);
  if (twoPlayers) keyboardBattle.start(createRealtimeBattle(...monsters), monsters);
  else battlePlayer.play(simulateBattle(...monsters));
}

get('start-battle').addEventListener('click', () => {
  if (matchup && !pending) playMatch(matchup, 'draw', get('drawing-battle-mode').value);
});

const selected = [];
let detailMonster = null;
const rosterCards = presets.map((monster) => {
  const card = get('preset-template').content.firstElementChild.cloneNode(true);
  const [icon, element] = elements[monster.element];
  card.dataset.theme = monster.theme;
  card.querySelector('img').src = presetImage(monster);
  card.querySelector('.preset-element').textContent = icon + ' ' + element + '屬性';
  card.querySelector('.preset-name').textContent = monster.name;
  card.querySelector('.preset-style').textContent = monster.specialty;
  card.querySelector('.preset-story').textContent = monster.background;
  const link = card.querySelector('.preset-link');
  link.href = presetDetailsUrl(monster);
  link.setAttribute('aria-label', '查看' + monster.name + '數值與技能');
  card.querySelector('.preset-select').addEventListener('click', () => toggleSelection(monster));
  get('preset-roster').append(card);
  return card;
});

function presetImage(monster) {
  return '/presets/' + monster.id + '.png';
}

function presetDetailsUrl(monster) {
  return '#bestiary/' + monster.id;
}

function toggleSelection(monster) {
  const index = selected.indexOf(monster);
  if (index >= 0) selected.splice(index, 1);
  else if (selected.length < 2) selected.push(monster);
  updateRoster();
}

function updateSelectButton(button, monster) {
  const slot = selected.indexOf(monster);
  button.textContent = slot < 0 ? '選來對戰' : '取消選擇';
  button.setAttribute('aria-label', button.textContent + ' ' + monster.name);
  button.disabled = slot < 0 && selected.length === 2;
  return slot;
}

function updateRoster() {
  get('pick-a').textContent = selected[0]?.name ?? '尚未選擇';
  get('pick-b').textContent = selected[1]?.name ?? '尚未選擇';
  get('start-preset-battle').disabled = selected.length !== 2;
  rosterCards.forEach((card, index) => {
    const slot = updateSelectButton(card.querySelector('.preset-select'), presets[index]);
    card.toggleAttribute('data-selected', slot >= 0);
    const badge = card.querySelector('.preset-pick');
    badge.hidden = slot < 0;
    badge.textContent = sides[slot] ?? '';
  });
  if (detailMonster) updateSelectButton(get('detail-select'), detailMonster);
}

function renderPresetDetails(monster) {
  detailMonster = monster;
  get('monster-detail').dataset.theme = monster.theme;
  get('detail-name').textContent = monster.name;
  const [icon, element] = elements[monster.element];
  get('detail-element').dataset.element = monster.element;
  get('detail-element').textContent = icon + ' ' + element + '屬性';
  get('detail-specialty').textContent = monster.specialty;
  const portrait = get('detail-portrait');
  portrait.src = presetImage(monster);
  portrait.alt = monster.name + '的角色插圖';
  get('detail-story').textContent = monster.background;
  get('detail-features').replaceChildren(...monster.visualFeatures.map((feature) => node('li', feature)));
  renderStats(get('detail-stats'), monster.stats);
  renderSkills(get('detail-skills'), monster.skills);
  updateSelectButton(get('detail-select'), monster);
  setStage('monster-detail');
}

get('detail-select').addEventListener('click', () => {
  if (detailMonster) toggleSelection(detailMonster);
});

get('start-preset-battle').addEventListener('click', () => {
  if (selected.length !== 2) return;
  playMatch({ monsters: [...selected], images: selected.map(presetImage) }, 'bestiary', get('preset-battle-mode').value);
});

get('replay').addEventListener('click', () => {
  disposePreviews();
  stopMatch();
  if (battleOrigin === 'bestiary') {
    if (location.hash === '#bestiary') setStage('bestiary');
    else location.hash = '#bestiary';
    return;
  }
  if (!get('keep-drawings').checked) {
    for (const board of boards) board.reset();
  }
  matchup = null;
  setStage('draw');
});

function showRequestedPage() {
  generationRequest?.abort();
  disposePreviews();
  stopMatch();
  const detail = presets.find((monster) => location.hash === presetDetailsUrl(monster));
  if (detail) {
    renderPresetDetails(detail);
    return;
  }
  if (location.hash.startsWith('#bestiary/')) history.replaceState(null, '', '#bestiary');
  setStage(location.hash === '#bestiary' ? 'bestiary' : 'draw');
}

window.addEventListener('hashchange', showRequestedPage);
for (const id of ['nav-bestiary', 'nav-draw']) {
  get(id).addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.currentTarget.hash !== location.hash) return;
    event.preventDefault();
    showRequestedPage();
  });
}
updateRoster();
if (location.hash === '#bestiary' || location.hash.startsWith('#bestiary/')) showRequestedPage();
showGenerationMode();
