# AGENTS.md — MindFlow (JIBIJIBI) 專案開發規範

本專案為**可自定義心智圖與靈感發散工具（MindFlow）**，採用 Vite + React + TypeScript + Tailwind CSS + Vitest + Firebase Auth/Firestore + Cloud Run 建置。

## 驗證指令（交付前必跑全綠）

- Lint：`npm run lint`
- Typecheck：`npm run typecheck`
- Unit & Component Tests：`npm test`
- Production Build：`npm run build`
- Server Syntax Check：`node --check server.mjs`

## 架構與目錄邊界

- `src/domain/`：**純 TypeScript 業務邏輯層**。嚴禁 import `react`、`react-dom` 或存取 `window` / `document`。涵蓋資料模型、心智圖節點操作、循環參照防護、左右平衡放射排版演算法、搜尋與大綱序列轉換、以及內建結構化靈感引擎。
- `src/export/`：**向量與圖片匯出層**。產生完整保留當前主題與節點樣式的無損 SVG 與 2.5 倍高清 PNG。
- `src/firebase/`：**Firebase 客戶端與結構化錯誤層**。集中管理 Firebase 初始化、`FirestoreErrorInfo` 與錯誤包裝。
- `src/storage/`：**雲端與工作階段持久化適配層**。負責 Firestore `mindmaps` 讀寫與即時訂閱，所有欄位驗證與 `firebase-blueprint.json`、`firestore.rules` 保持一致。
- `src/hooks/`：**狀態與互動控制層**。封裝多張心智圖狀態、Undo/Redo 歷史堆疊、手勢/快捷鍵控制、Firebase 登入與雲端即時同步。
- `src/components/`：**響應式 UI 元件層**。保持高無障礙標準（語意 `<dialog>`、中文 IME 安全按鍵處理、鍵盤導覽、觸控友善操作列），介面文字以繁體中文為主。

## 編碼與防呆規範

- 嚴格開啟 TypeScript `strict` 與 `noUncheckedIndexedAccess`，避免使用 `any`。
- **IME 輸入法安全**：所有自訂 `Enter` 鍵監聽必須檢查 `event.isComposing || event.keyCode === 229`，避免中文選字誤觸送出。
- **超連結安全**：節點超連結僅允許 `http://` 或 `https://`，防止 `javascript:` 注入。
- **拖曳防呆**：禁止將節點拖曳至自身或其任意子孫節點下，避免樹狀結構循環。
- **機密管理**：不可將任何 Gemini API Key、Token 或密碼寫入程式碼或設定檔。

## 交付標準（Done Criteria）

1. **小步交付（Small PRs）**：每支 PR 聚焦單一清楚目標，切獨立 feature branch 並開 PR 至 `main` 後合併。
2. **測試護欄先行**：新增任何 domain 邏輯、排版演算法、匯出或互動行為，必須同步補上對應 Vitest 單元與元件測試。
3. **自我驗證**：提交前確保 `lint`、`typecheck`、`test`、`build` 與安全規則稽核全數通過，並驗證實際介面與零 Console Error。
