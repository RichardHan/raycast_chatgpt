# ChatGPT Luna Fast

## 在我的 Mac 上使用

1. 先打開你要用的 **Raycast**。如果有裝 **Raycast 2**，先把它打開再跑下面指令；CLI 會優先選正在執行的 Raycast 2，不必為了這個外掛降版。終端機要有 **Node.js 22.22.2 或更新版本**（用 `node -v` 確認）。
2. 在 Mac 的終端機執行：

   ```sh
   git clone --branch feat/luna-fast --single-branch https://github.com/RichardHan/raycast_chatgpt.git
   cd raycast_chatgpt
   npm ci
   npm run dev
   ```

3. 首次載入成功後，打開 Raycast，搜尋 **Ask Question: Luna Fast**。若先看到 **OpenAI API Key Required**，選 **Use API Key**，在 **Raycast Settings → Extensions → ChatGPT Luna Fast → API Key** 的密碼欄位貼上自己的 OpenAI API project key，關閉設定後重開指令。只要填一次；不用登入 ChatGPT，也不使用 Groq 外掛的 key。
4. 輸入問題按 Return。回答出字時不用等到整段完成；在同一個視窗再輸入即可追問。要回找才用 **History: Luna Fast**，要從舊對話接著問就用 **Conversations: Luna Fast**。

Raycast 載入成功後，可以在終端機按 **Control-C** 停掉 `npm run dev`；外掛會留在 Raycast。保留 clone 的資料夾。改程式或 pull 更新後，再跑一次 `npm run dev`。這是 [Raycast 的本機開發載入方式](https://developers.raycast.com/basics/create-your-first-extension)，不用發布到 Store。若 Raycast 2 找不到指令，先保持 Raycast 2 開啟並重跑 `npm run dev`；如果仍失敗，只要提供 Raycast 版本及終端機最後幾行錯誤，不要貼 API key。

### 不改程式，直接換模型或速度

在 **Raycast Settings → Extensions → ChatGPT Luna Fast** 調整下面三項，關閉並重開 Ask 指令即可；不必重跑 dev，也不用重填 API key。

| 設定                      | 預設             | 怎麼改                                                                                  |
| ------------------------- | ---------------- | --------------------------------------------------------------------------------------- |
| **Text Model ID**         | `gpt-6-luna`     | 輸入 API project 有權使用的 OpenAI Responses 模型 ID，留空回到 Luna。                   |
| **Text Service Tier**     | Fast（Priority） | 可選 Standard 或 Auto（依 API project 設定）。Fast 需要專案支援，並按 Priority 計價。   |
| **Text Reasoning Effort** | Low              | 選所用模型支援的強度。選 **Model Default** 時不送 `reasoning`，適合不支援該參數的模型。 |

這三項也套用到從歷史對話繼續追問的文字請求；不影響圖片指令或 Groq 外掛。舊版已載入時，先在原本的專案目錄跑 `git pull --ff-only && npm run dev`，讓新設定欄位出現在 Raycast。

### 載入後 1 分鐘驗收

- 問「記住代號 Jade，用三句話介紹它」，看文字是否逐步出現。
- 原視窗追問「剛剛的代號是什麼？」，應回 **Jade**。
- 打開 **History: Luna Fast**，確認兩筆問答；按 Control-C 後再開 Ask 指令確認仍可用。
- 變更 Text Service Tier 為 Standard 後重開指令，確認同一個 API key 仍可問答，再改回 Fast。若 API 拒絕，先核對模型／tier／effort、專案權限與額度；外掛不會自行降級或換到別的端點。這個驗收會使用你自己的 OpenAI API 額度。

## 這版改了什麼

- **Ask Question: Luna Fast** 預設開啟串流；保留上游的長文輸入、追問、保存答案和歷史。既有 **Stream Completion** 開關關掉時，同一條 Responses API 改為非串流，仍套用相同設定。
- 一般問答與持續對話固定直連 `https://api.openai.com/v1/responses`；未調整設定時送 `model: "gpt-6-luna"`、`service_tier: "priority"` 和 `reasoning: { "effort": "low" }`。上游對官方 API key 已使用 Responses；上游的 Azure／自訂端點才走 Chat Completions。Fast 對照 [OpenAI 官方說明](https://developers.openai.com/api/docs/guides/fast-mode)；若選 Fast 而 API 明示非 Fast 層級，或 API 拒絕所選設定，外掛會顯示錯誤，不重送降級。
- 圖片指令、上游的 AI Commands 及其模型設定仍保留原本行為，不會被這個文字指令的設定改寫。**Models** 的設定不影響 Ask Question: Luna Fast。外掛有獨立識別名稱 `chatgpt-luna-fast`，不覆蓋另一個外掛的設定或歷史。
- 本專案改自 [Raycast extensions/chatgpt @ ae29937108f5695d593bef7834bc090ad0db76f3](https://github.com/raycast/extensions/tree/ae29937108f5695d593bef7834bc090ad0db76f3/extensions/chatgpt)。保留上游 MIT [LICENSE](LICENSE)、圖示、圖片資源與原作者；未附上游 Store 截圖，以免誤認是這版畫面。

## 開發與測試

```sh
npm run build
npm run typecheck
npm run lint
npm test
```

SDK 測試攔截送出的 HTTP 請求，不連到 OpenAI、不需要真 key。涵蓋預設與自訂模型／tier／effort 的首輪和追問 SSE／JSON、首段立即送到畫面層的回呼、Fast 拒絕不重試、回報非 Fast 及串流中斷。原生 Raycast 相關測試需要安裝桌面 App；雲端 build、lint 與 mock 測試不能替代上面的 Mac GUI 驗收。

## GitHub Actions

[Raycast CI](https://github.com/RichardHan/raycast_chatgpt/actions/workflows/raycast-ci.yml) 在 PR 和推送到 `main` 時自動執行。macOS runner 使用鎖定的 npm 依賴，驗證 build、TypeScript、ESLint 和 mock 測試，不讀取 OpenAI API key。CI 的 ESLint 不依賴 Raycast Store 作者查詢；本機仍可用 `npm run lint` 做完整的 Raycast 檢查。

通過後可從該次 run 的 Artifacts 下載 `chatgpt-luna-fast-dist`（保留 14 天）。這是編譯產物，不是 Raycast 安裝檔；安裝仍照上面的 `npm run dev`。CI 不發佈到 Store、不驗證 Raycast GUI；缺桌面 runtime 的原生測試會跳過。
