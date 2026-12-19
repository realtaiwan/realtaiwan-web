# 真相網 v3 改版草稿（未發布）

從零建立的靜態網站草稿，等 Mars 審核後才決定是否推送 GitHub。不要直接把這份草稿當正式站發布：範例案件已附來源，但正式上線前仍須逐案複核最新進度。

定位：真相網專門監督民進黨執政——謊言、弊案、媒體政商關係、雙標、造謠抹黑、承諾跳票、貪污圖利、預算浪費、共諜輕放、打壓監督者。編輯前提：證據清楚、每項附來源連結、不要一面倒像藍白網軍洗地；指控與證實分開、未判決寫明階段、當事人/官方回應並列、數字核對口徑。查不到標待查證。

## 結構

```
v3-draft/
├── index.html          弊案總覽（定位說明、專區入口卡、統計、政黨/階段篩選、案件卡片）
├── case.html           案件詳情範本（?id=案件id；時間軸、證據清單、關係表、當事人回應）
├── promises.html       承諾追蹤專區
├── budget.html         預算拆解專區（讀 data/budget.json）
├── double.html         雙標對照專區（讀 data/double.json）
├── spin.html           網軍風向專區
├── justice.html        司法專區
├── network.html        關係網總覽（證據線型標準＋京華城 SVG 範例圖）
├── standards.html      編輯標準
├── assets/
│   ├── style.css       中性新聞資料庫風格（無政黨配色、手機優先）
│   └── app.js          共用載入與證據等級徽章
└── data/
    ├── cases.json      案件資料（首頁與詳情頁資料來源）
    ├── promises.json   承諾追蹤資料
    ├── budget.json     預算拆解資料（流傳說法/正確口徑/官方說法/來源）
    ├── double.json     雙標對照資料（事件A/B/差異點/合理解釋/判定強度）
    ├── spin.json       網軍風向資料
    └── justice.json    司法專區資料

全站導覽列統一為：弊案總覽、承諾追蹤、預算拆解、雙標對照、網軍風向、司法專區、關係網、編輯標準。新增頁面時複製同一組 `<nav class="main">`，不要自創順序或名稱。
```

## 預覽

瀏覽器直接開檔案會擋下 `cases.json` 讀取，請用本機伺服器：

```bash
cd ~/workspace/realtaiwan/v3-draft
python3 -m http.server 8000
# 開 http://localhost:8000
```

## 更新流程（新增/更新案件）

只改 `data/cases.json`，首頁統計、篩選、卡片與詳情頁會自動跟著變。

1. 複製 `cases` 陣列裡任一案件物件，改 `id`（英文小寫連字號，之後不要再改）。
2. 必填：`title`、`summary`（中性敘述，不預設立場）、`parties`、`people`、`stage`（已判決/起訴中/調查中/爆料待查）、`stage_detail`、`latest_date`、`latest_update`、`evidence_level`、`verification_status`。
3. `timeline`：每筆要有日期、事件、證據等級、來源連結。
4. `evidence`：每項主張標等級（已判決/官方文件、檢調起訴、立委爆料附文件、媒體報導、未證實指控、當事人回應）並附 `source_url`；查不到就寫 `source_name: "待查證"`、`source_url: ""`，頁面會顯示待查證徽章。
5. `relations`：`strength` 只能用 `official`（實線）/`alleged`（虛線）/`unknown`（灰色）。沒有來源連結的關係只能用 `unknown`。
6. `responses`：被指控者的回應，沒有就寫「待查證補齊」，不要留空假裝對方沒回應。
7. 改完把 `meta.updated_at` 改成當天日期，重新整理預覽確認 JSON 沒寫壞（可用 `python3 -m json.tool data/cases.json` 檢查）。

## 收錄門檻（摘要，詳見 standards.html）

- 立委爆料（不分黨派，含陳椒華等）必須附文件才進證據清單；口頭指控先歸爆料待查。
- 起訴寫「檢方指控」，未定讞寫明審級；簽結/不起訴/無罪與起訴同等更新。
- 標題與摘要不用定罪式形容詞；政黨標籤只標涉案者黨籍。

## 專區資料檔更新

- `data/budget.json`：每項必填 `title`、`circulating`（流傳說法）、`verdict`、`breakdown`（總額/年限/實際支出/誰的錢）、`waste_note`（浪費屬實照寫）、`official`（官方說法）、`sources`、`updated_at`。拆解數字不是護航，成效批評與金額口徑分開。
- `data/double.json`：每組必填 `event_a`/`event_b`（人物/黨/處置/來源）、`difference`、`reasonable_explanation`（並列，避免稻草人）、`strength`（判定強度）、`updated_at`。立場轉變屬實不等於雙標成立。
- `data/promises.json`、`data/spin.json`、`data/justice.json`：由各專區負責人維護，欄位以各檔案 `meta.note` 為準；共通原則同上——每項附來源、階段分明、回應並列、查不到標待查證。
- 改完任一 JSON：更新該檔 `meta.updated_at` 與該項 `updated_at`，跑 `python3 -m json.tool data/<檔名>.json` 驗證，再用本機伺服器抓頁面與 JSON 確認回 200。
- 案件補充來源：`~/workspace/realtaiwan/claims-20261219/claims-verified.md`（155 項查證）與 `summary.md`；引用時標查證表項號，金額與階段照正確口徑改寫，不直接貼原文清單。
