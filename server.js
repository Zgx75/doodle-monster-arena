import express from 'express';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GenerationError } from './llm/http.js';
import { generateMonster, getProvider } from './llm/index.js';

export const app = express();
const port = Number(process.env.PORT || 3000);
const pngHeader = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

function parseImage(value) {
  if (typeof value !== 'string') return null;
  const base64 = value.replace(/^data:image\/png;base64,/, '');
  if (base64.length > 1_500_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
  const png = Buffer.from(base64, 'base64');
  if (png.length < 45 || png.toString('base64') !== base64 || !png.subarray(0, 16).equals(pngHeader)) return null;
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  if (width < 1 || width > 512 || height < 1 || height > 512) return null;
  return base64;
}

app.disable('x-powered-by');
app.use('/vendor/three', express.static(fileURLToPath(new URL('./node_modules/three/build/', import.meta.url)), { index: false }));
app.use(express.static(fileURLToPath(new URL('./public/', import.meta.url))));

app.get('/api/generation-mode', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ provider: getProvider().name });
});

app.post('/api/generate-monsters', express.json({ limit: '3mb' }), async (req, res) => {
  const imageA = parseImage(req.body?.imageA);
  const imageB = parseImage(req.body?.imageB);
  if (!imageA || !imageB) {
    return res.status(400).json({ error: '請提供兩張最長邊為 512 像素以內的 PNG 圖片。' });
  }

  const { name: provider, generate } = getProvider();
  const [monsterA, monsterB] = await Promise.all([
    generateMonster(generate, imageA),
    generateMonster(generate, imageB),
  ]);
  res.json({ monsterA, monsterB, provider });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof GenerationError) return res.status(error.status).json({ error: error.message });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: '圖片資料太大，請重新繪製後再試。' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: '請求的 JSON 格式錯誤。' });
  console.error('伺服器發生未預期的錯誤。');
  res.status(500).json({ error: '伺服器暫時無法生成怪獸，請稍後再試。' });
});

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  app.listen(port, 'localhost', (error) => {
    if (error) {
      console.error('無法啟動伺服器。請檢查連接埠設定。', error.code);
      process.exitCode = 1;
      return;
    }
    console.log('塗鴉怪獸競技場：http://localhost:' + port);
  });
}
