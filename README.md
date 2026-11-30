# 塗鴉怪獸競技場

在瀏覽器畫或上傳兩隻怪獸。OpenAI 會辨識體型、耳角、表情與配色，遊戲再用圖鑑的圓潤玩偶畫風重畫成可旋轉的 3D 模型。未上色的草稿會獲得新的角色配色。對戰中，同一個角色會衝刺、閃避、受擊、回復、強化或倒地。

[專案報告初稿（PDF）](./塗鴉怪獸競技場_專案報告初稿.pdf)

## 啟動

需要 Node.js 22 以上。請在專案資料夾執行以下指令。

```powershell
npm.cmd install
npm.cmd start
```

開啟 [http://localhost:3000](http://localhost:3000)。金鑰留空時，可用本機預設怪獸試玩 3D 圖鑑和對戰。

## 開啟 OpenAI 圖片辨識

1. 如果還沒有 `.env`，執行 `Copy-Item .env.example .env`。
2. 編輯 `.env`，把自己的 OpenAI API 金鑰填入 `OPENAI_API_KEY=` 後方。預設使用 `gpt-4.1-mini`。可透過 `LLM_MODEL` 指定其他支援圖片輸入及結構化輸出的 OpenAI 模型。
3. 重新啟動伺服器。首頁會顯示生成時使用 OpenAI 辨識。

只有按下生成或重新生成時，後端才會將兩張圖片送到所選服務。每張圖片各有一個模型請求，輸出未通過驗證時會重試。API 金鑰由伺服器讀取，`.env` 已列入忽略清單。若要明確切換至示範，可設定 `LLM_PROVIDER=mock`。原有 Gemini 方式也可使用，需另外設定 `LLM_PROVIDER=gemini`、`LLM_MODEL` 與 `GEMINI_API_KEY`。

參考 [OpenAI 圖片輸入](https://developers.openai.com/api/docs/guides/images-vision) 和 [GPT-4.1 mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini)。

## 試玩

1. 繪製兩隻怪獸，或上傳 12 MB 以內的 PNG、JPEG、WebP 圖片。每張圖會縮成最長邊 512 像素的 PNG。
2. 按「生成 3D 怪獸」。在圖鑑拖曳模型或用左右方向鍵旋轉，展開「查看原始圖片」比較辨識出的特徵。模型的側面和背面會依據單張輸入圖片推估。
3. 按「開始對戰」。戰鬥事件驅動 3D 動作和特效，可用 2× 加速、跳過動畫或保留圖片再戰。

也可直接開啟[怪獸圖鑑](http://localhost:3000/#bestiary)，從燼角狐、潮冠鯨、苔岩龜和星尾眠獸中選兩隻對戰。圖鑑裡的角色插圖由實際上場的 3D 模型渲染。這條流程可在金鑰留空時使用。

3D 顯示需要瀏覽器支援 WebGL 2。無法啟用時，仍可使用原圖、生命值和戰鬥紀錄。

## 驗證

執行 `npm.cmd test`，可檢查戰鬥規則、模型資料驗證、圖鑑造型、預設角色與 OpenAI 請求格式。
