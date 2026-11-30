import { galleryEye, part } from './creature-parts.js';
const attack = (name, description, power) => ({ name, description, power, type: 'attack' });
const heal = (name, description, power) => ({ name, description, power, type: 'heal' });
const buff = (name, description) => ({ name, description, power: 20, type: 'buff' });

function eyes({ x, y, z, iris }) {
  return [-1, 1].flatMap((side) => galleryEye({ x: side * x, y, z, iris }));
}

function fox() {
  const parts = [
    part('body', 'sphere', '#BC3F30', [0, -8, -14], [76, 62, 94]),
    part('detail', 'sphere', '#ED7352', [0, -7, 12], [70, 62, 58]),
    part('head', 'sphere', '#EE754A', [0, 25, 28], [81, 59, 63]),
    part('detail', 'sphere', '#FFE0A8', [0, 11, 55], [48, 24, 26]),
    part('detail', 'sphere', '#592734', [0, 15, 68], [13, 8, 8]),
    part('tail', 'capsule', '#B23A38', [30, -12, -50], [24, 53, 25], [40, 0, -58]),
    part('tail', 'capsule', '#E65F3D', [53, 5, -65], [29, 51, 30], [17, 14, -34]),
    part('tail', 'cone', '#F8AF51', [64, 33, -66], [27, 43, 25], [0, 0, -16]),
    ...eyes({ x: 17, y: 31, z: 54, iris: '#E99C35' }),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part('detail', 'cone', '#A93A49', [side * 25, 60, 18], [35, 63, 28], [-5, 0, -side * 18]),
      part('detail', 'cone', '#F5AC69', [side * 25, 57, 27], [20, 43, 17], [-8, 0, -side * 18]),
      part('limb', 'capsule', '#943D45', [side * 24, -34, 17], [22, 39, 28]),
      part('limb', 'capsule', '#A8443B', [side * 24, -33, -38], [23, 35, 31]),
      part('detail', 'sphere', '#F2A273', [side * 28, 20, 50], [12, 7, 6]),
    );
  }
  return parts;
}

function whale() {
  const parts = [
    part('body', 'sphere', '#238F96', [0, -5, -5], [103, 80, 105]),
    part('head', 'sphere', '#46BFBA', [0, 11, 18], [93, 67, 70]),
    part('detail', 'sphere', '#E0F2C4', [0, -19, 23], [78, 48, 66]),
    part('detail', 'sphere', '#285576', [0, 3, 54], [18, 8, 7]),
    part('detail', 'diamond', '#F6B45C', [0, 58, 1], [26, 45, 27]),
    part('detail', 'diamond', '#F3D891', [0, 63, 8], [13, 24, 15]),
    part('tail', 'capsule', '#238F96', [25, -12, -54], [24, 54, 28], [-30, 0, -50]),
    ...eyes({ x: 19, y: 20, z: 49, iris: '#377C83' }),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part('limb', 'wing', '#368DA8', [side * 48, -15, 5], [31, 60, 21], [36, 5, side * 65]),
      part('detail', 'diamond', '#F19B68', [side * 20, 49, 2], [19, 29, 20], [0, 0, -side * 21]),
      part('detail', 'sphere', '#F3A28B', [side * 31, 7, 48], [16, 7, 7]),
      part('tail', 'wing', '#6BD3BE', [42 + side * 16, 11, -71], [24, 52, 13], [18, 0, -side * 47]),
    );
  }
  return parts;
}

function tortoise() {
  const parts = [
    part('body', 'sphere', '#536A53', [0, -12, -7], [107, 53, 106]),
    part('detail', 'diamond', '#6D7955', [0, 10, -8], [108, 65, 108]),
    part('detail', 'sphere', '#94A65C', [0, 29, -10], [86, 24, 81]),
    part('detail', 'diamond', '#63746B', [-30, 27, -30], [40, 48, 36], [0, 14, 15]),
    part('detail', 'diamond', '#8B9D70', [15, 35, -37], [42, 53, 39], [0, 18, -12]),
    part('head', 'sphere', '#C6A86A', [0, -1, 35], [64, 50, 63]),
    part('detail', 'sphere', '#E4C282', [0, -5, 54], [47, 27, 31]),
    part('detail', 'sphere', '#79523E', [0, -11, 69], [17, 6, 6]),
    ...eyes({ x: 15, y: 5, z: 62, iris: '#887641' }),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part('limb', 'capsule', '#5D7250', [side * 34, -31, 20], [32, 38, 38]),
      part('limb', 'capsule', '#5D7250', [side * 34, -32, -38], [32, 37, 33]),
      part('detail', 'diamond', '#82917D', [side * 36, 17, -6], [39, 40, 44], [16, 12, -side * 29]),
    );
  }
  parts.push(
    part('detail', 'capsule', '#F1CD9A', [28, 40, 14], [10, 22, 10], [0, 0, -14]),
    part('detail', 'sphere', '#DC765C', [31, 53, 13], [26, 15, 24], [0, 0, -14]),
  );
  return parts;
}

function moth() {
  const parts = [
    part('body', 'sphere', '#6758A0', [0, -1, -2], [74, 81, 63]),
    part('detail', 'sphere', '#B0A0E8', [0, -5, 17], [53, 66, 37]),
    part('head', 'sphere', '#9A82D5', [0, 29, 16], [75, 53, 56]),
    part('detail', 'ring', '#FFC477', [0, 68, -10], [66, 47, 13], [-23, 2, 0]),
    part('detail', 'diamond', '#FBDEA0', [0, 46, 35], [12, 17, 9]),
    part('detail', 'sphere', '#524178', [0, 17, 44], [12, 5, 8]),
    ...eyes({ x: 17, y: 34, z: 40, iris: '#A75B8B' }),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part('wing', 'wing', '#7155A8', [side * 49, 11, -17], [39, 98, 15], [10, side * 15, -side * 45]),
      part('wing', 'wing', '#CF97D0', [side * 51, 15, -9], [23, 72, 7], [10, side * 15, -side * 45]),
      part('wing', 'wing', '#826AAF', [side * 37, -14, -14], [27, 59, 13], [9, side * 19, side * 62]),
      part('limb', 'capsule', '#705593', [side * 21, -36, 13], [19, 24, 25]),
      part('detail', 'cone', '#A785D1', [side * 23, 51, 7], [21, 42, 22], [0, 0, -side * 24]),
    );
  }
  return parts;
}

export const presets = [
  {
    id: 'ember-fox', name: '燼角狐', element: 'fire', theme: 'ember', specialty: '強攻',
    background: '牠守著冷卻的火山口，把尾巴餘燼借給旅人取暖。',
    visualFeatures: ['熔紅尖耳', '餘燼長尾'],
    stats: { hp: 110, attack: 83, defense: 31, speed: 74 },
    skills: [
      attack('燼尾突襲', '踏過火星衝向對手。高威力，抽中機率較低。', 67),
      attack('灼爪', '用前爪掃出一道灼熱的弧線。', 48),
      buff('點燃餘燼', '提升攻擊，讓尾尖的火焰亮得更旺。'),
    ],
    model3d: { parts: fox() },
  },
  {
    id: 'tide-whale', name: '潮冠鯨', element: 'water', theme: 'tide', specialty: '回復',
    background: '牠會把受傷的小魚藏在鰭旁，帶回平靜的海灣。',
    visualFeatures: ['珊瑚金冠', '青綠扇鰭'],
    stats: { hp: 150, attack: 51, defense: 61, speed: 37 },
    skills: [
      attack('潮環', '甩動雙鰭，將水波推向對手。', 52),
      heal('暖流', '游進暖水中回復體力。', 44),
      buff('水幕', '提升防禦，用旋轉的水幕護住身體。'),
    ],
    model3d: { parts: whale() },
  },
  {
    id: 'moss-tortoise', name: '苔岩龜', element: 'earth', theme: 'moss', specialty: '防禦',
    background: '苔岩龜停在林間時，常被路過的松鼠當成一座小丘。',
    visualFeatures: ['苔蘚石殼', '背上的紅菇'],
    stats: { hp: 168, attack: 57, defense: 87, speed: 25 },
    skills: [
      attack('岩殼重撞', '縮起四肢，用石殼撞向對手。高威力，抽中機率較低。', 64),
      buff('圓殼陣', '提升防禦，讓外殼緊貼地面抵擋衝擊。'),
      heal('苔泉', '吸收殼上苔蘚存下的露水。', 30),
    ],
    model3d: { parts: tortoise() },
  },
  {
    id: 'star-moth', name: '星尾眠獸', element: 'wind', theme: 'star', specialty: '速度',
    background: '在天黑後，牠用翅膀撥開薄霧，沿著星光巡遊。',
    visualFeatures: ['雙層霧紫翼', '懸浮星環'],
    stats: { hp: 100, attack: 59, defense: 38, speed: 96 },
    skills: [
      attack('星風穿梭', '用快速振翅聚起一束疾風。', 57),
      attack('薄霧拍翅', '飛掠場地時捲起一陣短促的風。', 42),
      heal('霧裡小憩', '在一團薄霧中短暫歇息。', 33),
    ],
    model3d: { parts: moth() },
  },
];
