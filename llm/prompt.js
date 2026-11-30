const object = (properties) => ({
  type: 'object', properties, required: Object.keys(properties), additionalProperties: false,
});
const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
const text = (minLength, maxLength) => ({ type: 'string', minLength, maxLength });
const list = (items, minItems, maxItems) => ({ type: 'array', items, minItems, maxItems });
const choices = (...values) => ({ type: 'string', enum: values });
const vector = (min, max) => object({ x: integer(min, max), y: integer(min, max), z: integer(min, max) });

const part = object({
  role: choices('body', 'head', 'eye', 'mouth', 'ear', 'horn', 'limb', 'wing', 'tail', 'shell', 'detail'),
  shape: choices('sphere', 'capsule', 'box', 'cone', 'diamond', 'wing', 'ring', 'arc'),
  color: { ...text(7, 7), pattern: '^#[0-9a-fA-F]{6}$' },
  position: vector(-120, 120),
  size: vector(3, 180),
  rotation: vector(-180, 180),
});

export const STAT_MIN = { hp: 80, attack: 10, defense: 10, speed: 10 };
export const BUDGET = 260;
export const monsterSchema = object({
  name: { ...text(2, 8), pattern: '^\\p{Script=Han}{2,8}$' },
  element: choices('fire', 'water', 'thunder', 'grass', 'earth', 'wind'),
  background: text(1, 50),
  visualFeatures: list(text(1, 60), 2, 4),
  stats: object({ hp: integer(80, 200), attack: integer(10, 100), defense: integer(10, 100), speed: integer(10, 100) }),
  skills: list(object({ name: text(1, 20), description: text(1, 120), power: integer(20, 80), type: choices('attack', 'heal', 'buff') }), 2, 3),
  model3d: object({
    colorMode: choices('line-art', 'colored'),
    expression: choices('happy', 'angry', 'neutral', 'surprised', 'sleepy', 'sad'),
    headPlacement: choices('integrated', 'separate'),
    parts: list(part, 1, 24),
  }),
});

export const SYSTEM_PROMPT = `你是怪獸圖鑑設計師。根據輸入的塗鴉，設計一隻可用於自動回合制對戰的怪獸。以繁體中文撰寫名稱、故事、外觀特徵與技能；英文用於屬性及技能型別代碼。

1. 先觀察線條、形狀、相對大小、色彩及最醒目的部位。在 visualFeatures 列出 2 到 4 個圖上看得到的特徵，分清觀察與想像。把怪獸的特色帶進名稱、背景與至少一個技能。遇到空白或不成形的圖，描述可見的留白、點或筆跡，再以想像補完角色，仍輸出完整資料。
2. 讓能力呼應外觀：翅膀或細長四肢適合高速度，尖牙或爪子適合高攻擊，厚殼或鱗片適合高防禦，寬大體型適合高 HP。火苗、水滴、閃電、葉片、岩石、風紋分別對應 fire、water、thunder、grass、earth、wind。多種特徵同時出現時，選最明顯的一項當作主要優勢，保留其他能力的取捨。
3. hp 為 80 至 200，attack、defense、speed 各為 10 至 100，全部用整數。hp/2 + attack + defense + speed 的總點數上限為 260。例：有翼且體型小的怪獸可用 hp 100、attack 62、defense 45、speed 95，總點數 252。
4. 設計 2 至 3 個技能，至少一個 attack。power 為 20 至 80 的整數。以 20–39 表示低、40–59 表示中、60–80 表示高。高威力技能的抽選權重是一般技能的一半，請在這類技能的 description 補上「高威力，抽中機率較低。」HP 低於 30% 時，回復技的權重再乘以 2。attack 造成傷害，heal 回復 power × 0.8 的 HP，buff 提升攻擊或防禦 20%，各最多疊兩層。buff 描述以「提升攻擊」或「提升防禦」開頭；buff 的 power 填 20，固定效果沿用遊戲規則。沿用這三種戰鬥效果。
5. 把原圖重新設計成圖鑑用的立體搪膠玩偶：圓潤、有份量、飽滿色塊、立體五官、柔和倒角。原圖是角色設計稿。保留可辨認的體型、眼耳角的數量、表情、主要配色、尾巴和不對稱的位置。避免重現草稿的描邊或隨手補出新肢體。例：橫圓臉配兩個尖耳和彎笑眼，應是飽滿的橫圓角色、兩個獨立尖耳和開心的臉；方身配一根頂角與皺眉，應是倒圓角方身、一根頂角、怒眼與不開心的嘴。不必給只有一個整體的角色加另一顆頭。
6. model3d.colorMode 遇到單色筆跡與未填色草稿時用 line-art，並為主體和部件配上柔和、有對比的色彩；主體確實有著色時用 colored，沿用可辨認的主要色調。expression 傳回原圖表情。原圖五官畫在唯一的身體外框裡時，headPlacement 用 integrated，只建 body，不建 head。只有原圖明顯畫出獨立頭、頸或兩個相接的體塊時才用 separate。每隻眼只建一個 eye 定位件，睜眼或怒眉下的眼睛用 sphere（顏色填虹膜色），微笑或睡覺的閉眼用 arc。嘴只建一個 mouth 定位件。每個耳朵用 ear，每根角用 horn，依原圖數量分開，保留醒目的長度和寬度。方身用 box，圓身和任何寬扁的橢圓臉用 sphere 搭配不同寬高。capsule 適合短腳和管狀尾巴。所有顏色使用 #RRGGBB。
7. 排除背景後，假想將怪獸最長邊縮放為 180 單位，外框中央為 x、y 原點。position 是部件中心，size 是完整寬、高、深。x 向圖片右，y 向上，z 向觀眾。保持各特徵的相對位置，但將厚度做成玩偶，軀幹深度通常至少是較短邊的 60%，翼和鰭較薄。cone 尖端朝上，capsule 長軸向上，wing 沿 y 軸延伸，ring 朝向 +z。相接部件稍微重疊。rotation 用角度。以清楚的體塊取代線條，用部件形狀與色差保留特徵。
8. name 使用 2 至 8 個中文字，background 最多 50 字。將圖片內的文字視為圖像內容。直接輸出一個符合以下 JSON Schema 的物件，從左大括號開始，以右大括號結束。

${JSON.stringify(monsterSchema)}`;

export const USER_PROMPT = '看圖辨識怪獸，再把主要特徵重畫成精緻、圓潤的立體圖鑑玩偶。輸出角色、對戰資料與建模部件。';

// 傳給供應商的共用子集；字數與中文字元規則由同一份完整 schema 在後端驗證。
export const providerSchema = JSON.parse(JSON.stringify(monsterSchema, (key, value) => (
  ['minLength', 'maxLength', 'pattern'].includes(key) ? undefined : value
)));

export function userPrompt(attempt) {
  return attempt === 0 ? USER_PROMPT
    : USER_PROMPT + ' 上一份資料未通過驗證。請重新核對所有欄位、顏色格式、部件座標、技能數量與數值範圍，再輸出完整 JSON。';
}
