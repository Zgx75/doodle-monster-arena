import { createHash } from 'node:crypto';
import { part } from '../public/creature-parts.js';

const templates = [
  { name: '熔岩栗球', element: 'fire', visualFeatures: ['圓滾滾的身體', '火苗狀的耳朵'], background: '牠躲在暖烘烘的火山口，替迷路的旅人烤栗子。' },
  { name: '泡泡鰭團', element: 'water', visualFeatures: ['水滴形的頭', '扇形尾鰭'], background: '牠用自己吹的泡泡，在下雨天運送小魚。' },
  { name: '霹靂糖豆', element: 'thunder', visualFeatures: ['閃電形尾巴', '尖角'], background: '牠在暴風雨裡跳舞，把雷聲存進尾巴。' },
  { name: '蕨葉糰子', element: 'grass', visualFeatures: ['葉片狀的耳朵', '短短的腳'], background: '每天清晨，牠都會沿著森林小徑收集露珠。' },
  { name: '石殼咚咚', element: 'earth', visualFeatures: ['厚實的背殼', '粗壯的四肢'], background: '牠在山路上打盹，背殼總被松鼠當成觀景台。' },
  { name: '捲風啾啾', element: 'wind', visualFeatures: ['一對薄翼', '捲曲的尾巴'], background: '牠乘著山谷的風，替雲朵送信。' },
];

const palettes = {
  fire: ['#F27046', '#E64B40', '#FFCD76'],
  water: ['#54AFDA', '#2E81AF', '#91E7DD'],
  thunder: ['#F2B83A', '#A86BCB', '#FFE983'],
  grass: ['#78BB66', '#368A55', '#D4E994'],
  earth: ['#BF826A', '#735F99', '#F2BE86'],
  wind: ['#9D79DE', '#6248AD', '#DCCEFF'],
};

function createSampleModel(element) {
  const [main, accent, light] = palettes[element];
  const parts = [
    part('body', 'sphere', main, [0, 0, 0], element === 'earth' ? [114, 76, 92] : [92, 85, 74]),
    part('detail', 'sphere', light, [0, -7, 29], [55, 51, 23]),
    part('head', element === 'water' ? 'diamond' : 'sphere', main, [0, 37, 17], [73, 62, 61]),
    part('mouth', 'arc', accent, [0, 25, 46], [18, 8, 8]),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part('eye', 'sphere', accent, [side * 15, 41, 43], [18, 21, 13]),
      part('limb', 'capsule', accent, [side * 28, -36, 13], [28, 35, 37]),
    );
    if (element === 'fire' || element === 'thunder') {
      parts.push(part('ear', 'cone', accent, [side * 24, 65, 8], [28, 48, 30], [0, 0, -side * 25]));
    }
    if (element === 'wind' || element === 'grass') {
      parts.push(part('wing', 'wing', accent, [side * 43, 16, -21], [32, 87, 10], [0, 0, -side * 52]));
    }
  }
  if (element === 'earth') {
    parts.push(
      part('detail', 'diamond', accent, [0, 9, -18], [108, 77, 78]),
      part('limb', 'capsule', accent, [-29, -38, -24], [27, 31, 30]),
      part('limb', 'capsule', accent, [29, -38, -24], [27, 31, 30]),
    );
  }
  if (element === 'water' || element === 'thunder' || element === 'wind') {
    parts.push(
      part('tail', 'capsule', main, [25, -11, -42], [16, 56, 17], [34, 0, -55]),
      part('tail', element === 'wind' ? 'ring' : 'wing', accent, [55, 8, -52], [30, 44, 14], [15, 0, -38]),
    );
  }
  return { colorMode: 'colored', expression: 'happy', headPlacement: 'separate', parts };
}

export async function generateMock(png = '') {
  const roll = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  const power = roll(36, 70);
  const sample = createHash('sha256').update(png).digest()[0] % templates.length;
  const template = templates[sample];
  return JSON.stringify({
    ...template,
    model3d: createSampleModel(template.element),
    stats: { hp: roll(95, 155), attack: roll(40, 72), defense: roll(27, 50), speed: roll(28, 60) },
    skills: [
      { name: '滾滾突擊', description: '縮成一團撞向對手。' + (power >= 60 ? '高威力，抽中機率較低。' : ''), power, type: 'attack' },
      { name: '補給點心', description: '吃顆點心來回復體力，使用時消耗一次行動。', power: roll(22, 35), type: 'heal' },
      { name: '堅殼守勢', description: '提升防禦，讓外殼更堅固。', power: 20, type: 'buff' },
    ],
  });
}
