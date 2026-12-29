# SillyTavern 狀態欄面板 (Status Panel)

在 SillyTavern 聊天區上方（或右側浮動面板）即時解析並顯示：**時間、地點、好感度（附進度條）、心情、服裝、物品（標籤化顯示）**，也支援自動顯示任意自訂 `欄位：內容`。

## 安裝方式（Termux / Android）

把整個 `st-status-panel` 資料夾複製到 SillyTavern 的第三方擴充目錄：

```bash
cp -r st-status-panel ~/SillyTavern/public/scripts/extensions/third-party/st-status-panel
```

然後重整瀏覽器頁面，在 SillyTavern 頂部 **擴充功能（Extensions）** 選單就能看到 **狀態欄面板 (Status Panel)**。

> 也可以將此資料夾推到自己的 GitHub 倉庫，再從 SillyTavern 的 **擴充功能 → 安裝擴充功能** 貼上倉庫網址一鍵安裝。

## 支援的 AI 輸出格式

1. **標準區塊（預設自動注入提示詞）**：
```xml
<status>
時間：2026-12-29 21:00
地點：咖啡廳
好感度：65/100
心情：放鬆
服裝：白色針織衫、牛仔褲
物品：鑰匙、手機、熱拿鐵
</status>
```

2. **JSON 格式**：
```xml
<status>
{"時間": "21:00", "地點": "咖啡廳", "好感度": "65/100", "服裝": "白色針織衫", "物品": ["鑰匙", "手機"]}
</status>
```

3. **獨立標籤格式**：
`<time>...</time>`、`<location>...</location>`、`<affection>...</affection>`、`<mood>...</mood>`、`<outfit>...</outfit>`、`<items>...</items>`

## 功能特色
- 支援切換 **聊天區上方**（手機 / Termux 友善）或 **右側浮動面板**。
- 可一鍵 **收合 / 展開**，收合時標題列會保留摘要（時間 / 地點 / 好感度）。
- 可選擇是否 **隱藏訊息內原始 `<status>` 標籤**。
- 可自訂 **自動注入格式提示詞** 與 **注入深度（Depth）**。
- 所有解析內容皆使用 `textContent` 安全渲染，防止惡意 HTML 注入。
