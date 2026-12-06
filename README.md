# ChatGPT+ (Raycast Extension)

本專案是基於官方 [Raycast ChatGPT 外掛（`raycast/extensions/extensions/chatgpt`）](https://github.com/raycast/extensions/tree/ae29937108f5695d593bef7834bc090ad0db76f3/extensions/chatgpt) clone 下來客製修改的版本，保留上游 MIT [LICENSE](LICENSE)、圖示資源與原作者資訊。

### 為什麼改這版

官方版本無法自由指定 OpenAI Responses API 的自訂 request parameters。本專案主要目的就是**支援自訂 Request Parameters（JSON）**，讓 Raycast 可以直接使用像 **`"service_tier": "ultrafast"`**、**`"reasoning_effort": "low"`** 等參數，並能從外掛設定一次統一切換全部指令的模型與參數。

## 在 Mac 上安裝

1. 先打開 **Raycast**（支援 Raycast 2），並確認終端機有 **Node.js 22.22.2 或更新版本**（`node -v`）。
2. 在終端機執行：

   ```sh
   git clone https://github.com/RichardHan/raycast_chatgpt.git
   cd raycast_chatgpt
   npm ci
   npm run dev
   ```

3. 看到 `ready - built extension successfully` 後，按 **Control-C** 停掉 `npm run dev` 即可，**ChatGPT+** 會留在 Raycast 裡（保留 clone 的資料夾不要刪除）。日後有更新時執行 `git pull --ff-only && npm run dev` 重新載入。
4. 打開 **Raycast Settings → Extensions → ChatGPT+ → API Key**，貼上自己的 OpenAI API key 即可開始使用。

> 外掛使用獨立識別名稱 `chatgpt-luna-fast`，不會覆蓋原本官方商店的 `ChatGPT` 外掛設定或歷史紀錄。

## 設定模型與 Request Parameters

在 **Raycast Settings → Extensions → ChatGPT+** 調整下面兩項，不需重跑 `npm run dev`，就會統一套用到 **Ask Question**、**全部內建 AI Commands** 與 **Vision 圖片指令**：

| 設定 | 預設值 | 說明 |
| --- | --- | --- |
| **Text Model ID** | `gpt-6.2-astra` | 預設使用的 OpenAI Responses 模型 ID。 |
| **Text Request Params (JSON)** | `{"service_tier":"ultrafast","reasoning_effort":"low"}` | 合併進 OpenAI Responses API 請求的 JSON 物件。支援自訂 `service_tier`（例如 `ultrafast`、`priority`、`default`、`auto`）、`reasoning_effort`（自動轉為 `reasoning: { effort }`）或其他 Responses API 參數。 |

- 若 API 回傳降級為 `default`（Standard）或拒絕所選參數，外掛會直接回報錯誤，不會靜默降級或重試。
- 個別 AI Command 也可在 **AI Commands** 裡單獨編輯自己的 `Request Params (JSON)`，或保持預設繼承 `Default` model 與外掛設定。

## 這版包含的主要改動

- **支援自訂 Request Parameters（JSON）**：可在外掛設定、Base Model 與個別 AI Command 輸入 JSON（例如 `{"service_tier":"ultrafast","reasoning_effort":"low"}`），直接送至 `https://api.openai.com/v1/responses` 並預設開啟串流。
- **統一模型切換**：調整 **Text Model ID** 與 **Text Request Params (JSON)** 即可一次套用到 Ask Question、內建 AI Commands 與 Vision 指令；內建 AI Commands 預設皆繼承 `Default` model（各自保留 prompt 與 creativity）。
- **常用指令獨立成頂層 Raycast 指令**（免建 Quicklink、可直接搜尋與綁快捷鍵）：
  - **Fix Spelling and Grammar**（選取文字）
  - **Improve Writing and Rewrite**（選取文字）
  - **Rewrite (V3)**（選取文字）
  - **Translate (To Chinese)** / **Translate (To English)**（選取文字）
  - **Reply Email**（讀取 Clipboard Text）
  - **Extract Text Clipboard Image**（從剪貼簿圖片直接擷取文字 OCR）
- **macOS 剪貼簿圖片讀取補強**：`Ask Clipboard Image` 與 `Extract Text Clipboard Image` 補上 macOS 原生 `NSPasteboard` fallback，可直接讀取截圖與複製的原始影像。

## 開發與測試

```sh
npm run build
npm run typecheck
npm run lint
npm test
```

SDK 測試會攔截 HTTP 請求（不連到 OpenAI、不需要真 key），驗證預設與自訂 JSON request parameters、SSE/JSON 串流、錯誤處理與不降級行為。

## GitHub Actions

[Raycast CI](https://github.com/RichardHan/raycast_chatgpt/actions/workflows/raycast-ci.yml) 在 PR 與推送到 `main` 時於 macOS runner 自動執行 `npm ci`、`build`、`typecheck`、ESLint 與 mock 測試，並上傳 `dist/` artifact（保留 14 天）。
