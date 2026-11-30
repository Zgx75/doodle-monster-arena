import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Vector3 } from 'three';
import { getProvider, generateMonster, statPoints } from '../llm/index.js';
import { styleGalleryModel } from '../llm/gallery-model.js';
import { generateMock } from '../llm/mock.js';
import { simulateBattle } from '../public/battle.js';
import { part } from '../public/creature-parts.js';
import { buildMonster } from '../public/monster-3d.js';
import { presets } from '../public/presets.js';
import { extractSilhouette } from '../public/source-shape.js';

test('3D 部件顏色無效時重試，合法部件以圖上的位置、旋轉和厚度組成網格', async () => {
  const valid = JSON.parse(await generateMock('sample'));
  const invalid = structuredClone(valid);
  invalid.model3d.parts[0].color = 'red';
  let attempts = 0;
  const monster = await generateMonster(() => JSON.stringify(attempts++ === 0 ? invalid : valid), 'sample');
  assert.equal(attempts, 2);
  assert.deepEqual(monster.model3d, styleGalleryModel(valid.model3d, valid.element));

  const rig = buildMonster(monster.model3d);
  const bounds = new Box3().setFromObject(rig.root, true);
  const size = bounds.getSize(new Vector3());
  assert.equal(rig.parts.length, monster.model3d.parts.length);
  assert.ok(Math.abs(bounds.min.y) < 1e-8);
  assert.ok(size.x > 0 && size.y > 0 && size.z > 0);
  assert.ok(Math.abs(Math.max(size.x, size.y, size.z) - 2.12) < 1e-8);
});

test('只填 OpenAI 金鑰即可啟用辨圖，Responses 請求包含 PNG 與 3D 部件 schema', async (t) => {
  const settings = ['LLM_PROVIDER', 'LLM_MODEL', 'OPENAI_API_KEY'];
  const previous = settings.map((setting) => process.env[setting]);
  t.after(() => settings.forEach((setting, index) => {
    if (previous[index] === undefined) delete process.env[setting];
    else process.env[setting] = previous[index];
  }));
  settings.forEach((setting) => delete process.env[setting]);
  assert.equal(getProvider().name, 'mock');
  process.env.OPENAI_API_KEY = 'test-key';

  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0XcAAAAASUVORK5CYII=';
  const output = await generateMock(png);
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(request.headers.Authorization, 'Bearer test-key');
    const body = JSON.parse(request.body);
    assert.equal(body.model, 'gpt-4.1-mini');
    assert.equal(body.store, false);
    assert.equal(body.input[0].content[1].image_url, 'data:image/png;base64,' + png);
    assert.ok(body.text.format.schema.properties.model3d.properties.parts.items.properties.position);
    return Response.json({ status: 'completed', output: [{ content: [{ type: 'output_text', text: output }] }] });
  });

  const provider = getProvider();
  assert.equal(provider.name, 'openai');
  const monster = await generateMonster(provider.generate, png);
  const raw = JSON.parse(output);
  assert.deepEqual(monster.model3d, styleGalleryModel(raw.model3d, raw.element));
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('依照草稿保留圓臉笑貓與單角方怪的體型、耳角數量和表情，重製為立體玩偶', () => {
  const ink = '#262241';
  const make = (expression, parts, colorMode = 'line-art') =>
    styleGalleryModel({ colorMode, expression, headPlacement: 'integrated', parts }, 'earth');
  const cat = make('happy', [
    part('body', 'capsule', ink, [0, -16, 0], [150, 94, 12]),
    part('ear', 'cone', ink, [-54, 44, 2], [32, 58, 32]),
    part('ear', 'cone', ink, [58, 45, 2], [30, 54, 32]),
    part('eye', 'arc', ink, [-26, -4, 20], [28, 15, 5]),
    part('eye', 'arc', ink, [26, -6, 20], [19, 11, 5]),
    part('mouth', 'arc', ink, [1, -39, 28], [30, 17, 6]),
  ]);
  assert.deepEqual(cat.parts.filter((part) => part.role === 'ear').map((ear) => ear.position.x), [-54, 58]);
  assert.equal(cat.parts.filter((part) => part.role === 'eye' && part.shape === 'arc').length, 2);
  assert.equal(cat.parts.find((part) => part.role === 'mouth').rotation.z, 180);
  const catBody = cat.parts.find((part) => part.role === 'body');
  assert.equal(catBody.shape, 'sphere');
  assert.notEqual(catBody.color, ink);
  assert.ok(catBody.size.z >= 60);

  const block = make('angry', [
    part('body', 'box', '#43A49B', [0, -20, 0], [92, 100, 14]),
    part('horn', 'cone', '#FDAD59', [7, 59, 0], [24, 58, 24]),
    part('eye', 'arc', '#A50B67', [-21, -7, 22], [13, 18, 8]),
    part('eye', 'arc', '#A50B67', [23, -9, 22], [13, 18, 8]),
    part('mouth', 'arc', ink, [0, -39, 22], [29, 12, 8]),
  ], 'colored');
  assert.deepEqual(block.parts.filter((part) => part.role === 'horn').map((part) => part.position.x), [7]);
  assert.equal(block.parts.find((part) => part.role === 'body').shape, 'roundedBox');
  assert.equal(block.parts.find((part) => part.role === 'body').color, '#43A49B');
  assert.equal(block.parts.find((part) => part.role === 'mouth').rotation.z, 0);
  assert.equal(block.parts.filter((part) => part.role === 'eye' && part.color === '#FFFFFF').length, 2);
  const oversizedHead = make('angry', [
    part('body', 'box', ink, [0, -30, 0], [88, 90, 60]),
    part('head', 'box', ink, [0, 31, 0], [80, 65, 60]),
    part('eye', 'sphere', ink, [17, 33, 26], [12, 14, 8]),
    part('horn', 'cone', ink, [2, 78, 0], [9, 42, 9]),
  ]);
  assert.equal(oversizedHead.parts.some((part) => part.role === 'head'), false);
  assert.ok(oversizedHead.parts.find((part) => part.role === 'eye').position.y < 0);
  for (const model of [cat, block]) {
    const dims = new Box3().setFromObject(buildMonster(model).root, true).getSize(new Vector3());
    assert.ok(dims.z > 0.65);
  }
});

test('辨圖前可裁切單色背景，遇到複雜背景時可使用完整圖片', () => {
  const width = 20;
  const height = 18;
  const frame = { left: 2, top: 2, right: 17, bottom: 15 };
  const pixels = new Uint8ClampedArray(width * height * 4);
  const set = (x, y, color) => pixels.set(color, (y * width + x) * 4);
  for (let y = 4; y <= 13; y++) for (let x = 4; x <= 14; x++) {
    if (x === 4 || x === 14 || y === 4 || y === 13) set(x, y, [195, 36, 180, 255]);
  }
  assert.equal(extractSilhouette(pixels, width, height, frame).mask[8 * width + 8], 0);
  for (let y = 2; y <= 15; y++) for (let x = 2; x <= 17; x++) {
    if (!pixels[(y * width + x) * 4 + 3]) set(x, y, [255, 230, 164, 255]);
  }
  assert.deepEqual(extractSilhouette(pixels, width, height, frame).bounds, { left: 4, top: 4, right: 14, bottom: 13 });
  for (let x = 2; x <= 17; x++) {
    const color = x % 2 ? [0, 0, 0, 255] : [241, 241, 241, 255];
    set(x, 2, color);
    set(x, 15, color);
  }
  assert.equal(extractSilhouette(pixels, width, height, frame), null);
});

test('任選兩隻預設怪獸皆可對戰，角色符合數值預算', () => {
  assert.equal(new Set(presets.map(({ id }) => id)).size, 4);
  for (const [index, first] of presets.entries()) {
    assert.ok(statPoints(first.stats) <= 260);
    assert.ok(new Box3().setFromObject(buildMonster(first.model3d).root, true).getSize(new Vector3()).z > 0);
    for (const second of presets.slice(index + 1)) {
      assert.equal(simulateBattle(first, second, () => 0.14).at(-1).type, 'result');
    }
  }
});
