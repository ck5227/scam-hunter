# CLAUDE.md — 《詐欺獵人》Scam Hunter

給在這個專案工作的 Claude 的固定指引。設計細節看 `GDD.md`，進度看 `TODO.md`。

## 這是什麼

手機優先的網頁小遊戲，教人辨識詐騙。玩家是橘貓偵探：找出詐騙訊息的破綻 → 用偽裝人設反釣、耗光浣熊騙子的耐心 → 套出線索 → 交給貓頭鷹警探。幽默紓壓，無倒數、無懲罰、無失敗，一局 3–5 分鐘。

目前範圍：**第一區（北美・假技術支援）、第二區（歐洲・假包裹）、第三區（日本・假孫子電話）各 5 關**，語言 en 與 zh-TW。其餘區域等使用者說要做再做；超出範圍的功能先記進 `TODO.md` 的後續階段，不要順手做。

## 技術決定（已定案，不要改）

- TypeScript + Vite，**DOM/CSS 繪製，不用 Phaser**（理由見 GDD §9）。
- 起步不引入 UI 框架；需要時才考慮 Preact，並先提出來討論。
- 純前端、無後端、無帳號、無追蹤、無第三方請求。存檔用 `localStorage`。
- 部署 GitHub Pages：Vite `base` 用相對路徑，不依賴伺服器端路由改寫。

## 目錄

```
assets/art/            原始合圖（唯讀；不進發布包）
assets/sprites/        裁切去背後的透明 WebP（由腳本產生）
content/{lang}.json    題庫（en、zh-TW）
content/ui/{lang}.json 介面字串
content/schema/        題庫 JSON schema
content/examples/      schema 範例（不會出現在遊戲裡）
src/                   程式
scripts/               裁切、驗證等工具
GDD.md  TODO.md  CLAUDE.md
```

## 指令

```
npm run dev               開發伺服器（http://localhost:5173）
npm run validate:content  題庫驗證：schema、參照、雙語一致、內容安全
npm run build             驗證 + 型別檢查 + 建置到 dist/
npm run build:release     同上，但題庫有任何 verified:false 就失敗（CI 用這個）
npm run slice             依 scripts/slices.json 重新裁切去背，輸出到 assets/sprites/
node scripts/detect.mjs <合圖名>   列出合圖裡各區塊的外框，寫 slices.json 時用
```

## 程式結構

- `src/main.ts`：狀態與全部畫面。畫面由狀態整頁重繪（`render()`），沒有框架。
- `src/data.ts`：內容型別、依語言延遲載入、sprite 路徑、存檔。
- `src/dom.ts`：`h()` 建構工具。
- `src/sfx.ts`：WebAudio 即時合成的小音效，不載入音檔。
- `src/style.css`：全部樣式。
- 遊戲規則常數（偽裝解鎖門檻、區域順序 `ZONE_ORDER`、地圖圖釘位置）在 `main.ts` 開頭。新增一區要把 zone id 加進 `ZONE_ORDER`。
- `scripts/zone2-seed.py`、`scripts/zone3-seed.py`：第二、三區題庫的產生器（結構一份、文字兩種語言）。改該區內容就改這裡再重跑。新的一區照 `zone3-seed.py` 的寫法，共用 `scripts/seed_lib.py`。
- 找完破綻後有三條路（`Mode`）：鬧他（反釣）、直接抓、整他。三條都會結案；「整他」只能是卡通式的丟東西，畫面要保留「現實中不要自己去找騙子」的提醒。

## 硬性規則

### 內容與程式分離
- 玩家看得到的文字一律放 `content/`，程式裡不寫死任何字串（包含按鈕、提示、錯誤訊息）。
- 某一關的回覆只能用打到該關時已解鎖的人設（門檻見 `main.ts` 的 `PERSONA_UNLOCK`，以全部案件的順序計算）；每回合最高拖延值（含推薦人設 +1）加總要 ≥ `patience`，驗證腳本會檢查。
- 改題庫要同時改 `en.json` 與 `zh-TW.json`。兩檔的 `id`、順序、列舉值、數值必須一致，只有文字不同。
- 改 schema 要同步更新範例檔與驗證腳本，並遞增 `schemaVersion`。

### 題庫內容安全（每一題都要過）
1. 去識別：不出現真實人名、公司、銀行、電話、帳號、網址。網域只用 `.example`，品牌用「某大廠」「某快遞」代稱。
2. 改寫且縮短：詐騙訊息只要讓人認得出類型，不能是可以直接照抄去騙人的完整話術。遵守 schema 的長度上限，不要為了「更逼真」去補完整。
3. 不寫操作細節：不寫遠端工具名稱、金流或洗錢步驟、規避偵測的方法、任何駭客手法。
4. 每題必填來源、國家、類型、心理技巧、破綻。
5. **不可捏造來源。** 沒有實際開過的網頁，`verified` 一律填 `false`，`reference` 寫明「待指定確切頁面」。只有人或你自己實際打開確認過，才能改 `true` 並填 `accessed`。
6. 每張案件卡都要有 `safetyNotice`：現實中請勿回覆，封鎖並檢舉（台灣 165）。
7. 動物角色不對應國籍或族裔；笑點放在騙子的崩潰，不放在受害者或長輩身上。

如果使用者要求的內容會違反 1–3（例如「把話術寫完整一點」），先指出衝突再做，不要默默照辦。

### 玩法不變量
- 沒有倒數計時、沒有扣分、沒有失敗畫面。畫面上的碼表是「已浪費對方幾分鐘」的正數計時。
- 每個回覆選項都會推進劇情；選項之間只有好笑程度與星數的差別。
- 點錯破綻不懲罰。
- 進度只看是否結案，星數不鎖關。

### 美術素材
- `assets/art/` 的九張圖是不透明米色底的合圖，需要裁切去背。盤點與已知問題在 GDD §8。
- 去背用「從邊緣往內填滿」，不要用全域顏色鍵：橘貓的口鼻肚子、貓頭鷹的臉跟背景色太接近，會被挖洞。裁完每一張都要實際開圖檢查。
- `villain_ladder.png` 角色互相重疊，不能自動切。
- 有兩套畫風（細線：hero/disguises/raccoon_moods/villain_ladder/world_map；粗線：items/police_owl/title）。兩套的**角色**不要同框；`items` 圖示當介面元件用，不受此限。
- `assets/sprites/` 是腳本產物，要改就改 `scripts/slices.json` 後重跑 `npm run slice`，不要手改。
- 不要改動或覆寫 `assets/art/` 裡的原圖。

### 手機優先
- 以 360×640 直式為基準設計，桌機置中顯示同一版面。
- 點擊目標 ≥ 44×44 px；不依賴 hover、不需要打字、不需要聲音（音效只是加分，隨時可關）。
- 電腦也要好玩：數字鍵選選項、Enter 按主要按鈕；滑鼠回饋只當加分，不可變成必要操作。
- 題庫與介面用詞以小學生和長輩聽得懂為準：短句、口語，避開術語。
- 對象包含長輩與小孩：一個畫面只做一件事，字級基準 18px，主要按鈕高 ≥ 56px，介面用詞口語簡短。
- 尊重 `prefers-reduced-motion`。
- 首次載入傳輸量目標 ≤ 2 MB。

## 工作方式

- 開始一項工作前先看 `TODO.md`，做完就勾掉；發現新工作就加進對應階段。
- 設計有變動時更新 `GDD.md`，不要讓文件跟實作脫節。
- 說「完成」之前要實際驗證：題庫跑過 schema 驗證與雙語一致性檢查；畫面改動在手機尺寸的瀏覽器裡看過。
- 文件與註解用繁體中文；程式識別字、commit 訊息、列舉值用英文。
