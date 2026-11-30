import { createDrawingBoard } from './canvas.js';
import { createBattlePlayer, simulateBattle } from './battle.js';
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
  const bestiaryMode = id === 'bestiary' || (id === 'battle' && battleOrigin === 'bestiary');
  get('steps').hidden = bestiaryMode;
  get(bestiaryMode ? 'nav-bestiary' : 'nav-draw').setAttribute('aria-current', 'page');
  get(bestiaryMode ? 'nav-draw' : 'nav-bestiary').removeAttribute('aria-current');
  document.title = bestiaryMode ? '怪獸圖鑑｜塗鴉怪獸競技場' : '塗鴉怪獸競技場';
  for (const step of get('steps').children) {
    if (step.dataset.step === id) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
  get(id).querySelector('h1').focus({ preventScroll: true });
}

function disposePreviews() {
  for (const dispose of previewDisposers.splice(0)) dispose();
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
  for (const [key, name, max] of stats) {
    const row = node('div', '', 'stat');
    const bar = document.createElement('meter');
    bar.setAttribute('aria-label', name);
    bar.max = max;
    bar.value = monster.stats[key];
    row.append(node('span', name), bar, node('strong', monster.stats[key]));
    card.querySelector('.stats').append(row);
  }
  for (const skill of monster.skills) {
    const item = document.createElement('li');
    const heading = node('div', '', 'skill-heading');
    heading.append(node('strong', skill.name), node('span', skillTypes[skill.type] + ' · ' + skill.power));
    item.append(heading, node('p', skill.description));
    card.querySelector('.skills').append(item);
  }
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
function playMatch({ monsters, images }, origin) {
  battleOrigin = origin;
  disposePreviews();
  get('battle-result').hidden = true;
  get('winner-card').replaceChildren();
  get('keep-drawings-option').hidden = origin === 'bestiary';
  get('replay').textContent = origin === 'bestiary' ? '返回圖鑑' : '再來一場';
  setStage('battle');
  battlePlayer.play(simulateBattle(...monsters), monsters, images, (result) => {
    const winnerIndex = sides.indexOf(result.winner);
    const winner = monsters[winnerIndex];
    get('result-title').textContent = winner ? winner.name + ' 獲勝！' : '本場平手！';
    get('result-description').textContent = result.text;
    if (winner) get('winner-card').append(renderCard(winner, images[winnerIndex], result.winner));
    get('battle-result').hidden = false;
    get('result-title').focus({ preventScroll: true });
    get('battle-result').scrollIntoView({ block: 'nearest', behavior: 'instant' });
  });
}

get('start-battle').addEventListener('click', () => {
  if (matchup && !pending) playMatch(matchup, 'draw');
});

const selected = [];
const rosterCards = presets.map((monster) => {
  const card = get('preset-template').content.firstElementChild.cloneNode(true);
  const [icon, element] = elements[monster.element];
  card.dataset.theme = monster.theme;
  card.querySelector('img').src = presetImage(monster);
  card.querySelector('.preset-element').textContent = icon + ' ' + element + '屬性';
  card.querySelector('.preset-name').textContent = monster.name;
  card.querySelector('.preset-style').textContent = monster.specialty;
  card.querySelector('.preset-story').textContent = monster.background;
  card.setAttribute('aria-label', monster.name + '，' + element + '屬性，' + monster.specialty);
  card.addEventListener('click', () => {
    const index = selected.indexOf(monster);
    if (index >= 0) selected.splice(index, 1);
    else if (selected.length < 2) selected.push(monster);
    updateRoster();
  });
  get('preset-roster').append(card);
  return card;
});

function presetImage(monster) {
  return '/presets/' + monster.id + '.png';
}

function updateRoster() {
  get('pick-a').textContent = selected[0]?.name ?? '尚未選擇';
  get('pick-b').textContent = selected[1]?.name ?? '尚未選擇';
  get('start-preset-battle').disabled = selected.length !== 2;
  rosterCards.forEach((card, index) => {
    const slot = selected.indexOf(presets[index]);
    card.setAttribute('aria-pressed', String(slot >= 0));
    card.disabled = slot < 0 && selected.length === 2;
    const badge = card.querySelector('.preset-pick');
    badge.hidden = slot < 0;
    badge.textContent = sides[slot] ?? '';
  });
}

get('start-preset-battle').addEventListener('click', () => {
  if (selected.length !== 2) return;
  playMatch({ monsters: [...selected], images: selected.map(presetImage) }, 'bestiary');
});

get('replay').addEventListener('click', () => {
  disposePreviews();
  battlePlayer.stop();
  if (battleOrigin === 'bestiary') {
    setStage('bestiary');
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
  battlePlayer.stop();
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
if (location.hash === '#bestiary') showRequestedPage();
showGenerationMode();
