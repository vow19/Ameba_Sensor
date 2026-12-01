# Air Play — 超音波隔空體感遊戲

手掌靠近感測器，小鳥上升。手掌遠離，小鳥下降。通過一道障礙加 1 分，碰到開口裡的金幣再加 2 分。金幣分數也計入最高紀錄與難度提升。本局收集的金幣數會顯示在比分旁和結算畫面。碰撞後可以再玩一次。沒有開發板時，也能用滑鼠上下移動控制小鳥。

開口會在寬、窄之間變化。以普通難度為例，前 10 分的開口約為 139～233 像素。從第 11 分開始，障礙逐步加速，開口仍有寬窄變化，但整體逐漸縮小。到 28 分時，速度上限比起始速度快 45%，普通難度的開口約為 100～168 像素。三種難度的開口都至少保留 88 像素。

資料從 HC-SR04 經 AMB82-MINI、USB 序列埠傳到網頁。Arduino 每 75 ms 取樣一次，將有效讀值平滑後，以 115200 baud 傳出 `Distance: 24.3 cm` 這類文字。超時或超出感測器量測範圍時會輸出 `Out of range / no echo`。

## 1. 接線

準備 AMB82-MINI（RTL8735B）、HC-SR04、能傳資料的 USB 線、杜邦線，以及兩顆分壓電阻或適合的電位轉換器。先拔掉 USB，再照表接線。

| HC-SR04 | 接到哪裡 |
|---|---|
| VCC | 5 V 供電。如果由板子供電，先確認該版本的 USB 5 V 腳位標示 |
| GND | AMB82-MINI 的 GND。若用外部 5 V 電源，外部電源也要共地 |
| TRIG | 板上標示 **2** 的 GPIO（PF7） |
| ECHO | **先降壓**，將分壓中點接到板上標示 **1** 的 GPIO（PF6） |

```text
HC-SR04 ECHO ── 10 kΩ ──┬── AMB82-MINI GPIO 1
                         └── 20 kΩ ── GND
```

上圖將標準 HC-SR04 約 5 V 的 ECHO 降至約 3.3 V。確認兩塊板共地後再接電。預設 2、1 沿用課堂接法，並已對照 AMB82-MINI GPIO 表。換用其他 Ameba 型號或不同版本時，先依該板的腳位表和絲印確認。 [Realtek 超音波接線](https://www.amebaiot.com/en/ameba-arduino-gpio-ultrasonic/) · [AMB82-MINI 腳位與板型](https://ameba-doc-arduino-sdk.readthedocs-hosted.com/en/latest/ameba_pro2/amb82-mini/Getting_Started/Getting%20Started%20with%20Ameba.html)

## 2. 安裝板卡並上傳

1. 在 Arduino IDE 的「檔案 → 偏好設定」找到「額外的開發板管理員網址」，加入下列 Realtek 穩定版網址。若已經能選到 AMB82-MINI，可以使用現有板卡套件。

   ```text
   https://github.com/Ameba-AIoT/ameba-arduino-pro2/raw/main/Arduino_package/package_realtek_amebapro2_index.json
   ```

2. 從「工具 → 開發板 → 開發板管理員」搜尋並安裝 **Realtek AmebaPro2**。在「工具 → 開發板」選 **AMB82-MINI**。若套件把 V1 和 V2 分開列出，選與實體板相符的版本。
3. 用 USB 資料線連接板子，在「工具 → 連接埠」選對應的 COM 埠。可在 Windows 裝置管理員的「連接埠（COM 和 LPT）」確認。
4. 開啟 [firmware/air_play/air_play.ino](firmware/air_play/air_play.ino)，先按「驗證」，再按「上傳」。支援 Auto Flash Mode 的板子可以使用自動模式。若需要手動進入下載模式，按住板上的 `UART_DOWNLOAD`，按一下並放開 `RESET`，再放開 `UART_DOWNLOAD` 後上傳。
5. 上傳完成後按一下 `RESET`。如要檢查讀值，開啟 Arduino 序列監控視窗並設為 **115200**。把手掌移到探頭正前方，確認 `Distance:` 的數字會變動。回到遊戲前先關閉序列監控視窗。

[Realtek Arduino IDE 與上傳指南](https://ameba-doc-arduino-sdk.readthedocs-hosted.com/en/latest/ameba_pro2/amb82-mini/Getting_Started/Getting%20Started%20with%20Ameba.html)

## 3. 開啟遊戲

1. 用電腦版 Chrome 或 Edge 開啟 [index.html](index.html)。所有網頁程式都在這個檔案裡，可以離線執行。
2. 選擇難度，再按「連接感測器」。在瀏覽器跳出的選單中，選擇 Arduino IDE 使用的 COM 埠。
3. 把手掌平放在探頭正前方約 **5～45 cm**。看到讀值後按「開始飛行」。手掌在約 **25 cm** 時對應畫面中段。
4. 想先練習可按「滑鼠試玩」。在遊戲區上下移動滑鼠即可控制。開始飛行時會播放背景音樂，可在下方切換開關。展示時可按「全螢幕」，按 `Esc` 可退出。
5. 一兩筆漏讀時，小鳥會沿用最近的讀值。約 **0.23 秒**沒有有效讀值時，小鳥和障礙會停在原位。收到連續有效的讀值後，遊戲會自動接續同一局。中斷較久時會顯示暫停畫面，也可按「改用滑鼠」接續。

若雙擊檔案後「連接感測器」無法使用，且電腦有 Python，可在 `AirPlay` 資料夾開啟 PowerShell，執行下列指令，再用 Chrome 或 Edge 開啟 [本機遊戲](http://localhost:8000/)。同一個瀏覽器來源會記住各難度的最高分，直接開檔與 localhost 可能各自保存。

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

[Chrome Web Serial 說明](https://developer.chrome.com/docs/capabilities/serial/)

## 4. 調整參數

| 想調整的內容 | 修改位置 |
|---|---|
| TRIG、ECHO 腳位 | `air_play.ino` 開頭的 `TRIG_PIN` 和 `ECHO_PIN`。程式和實際接線要一起改 |
| 距離平滑程度 | `air_play.ino` 的 `NEW_SAMPLE_WEIGHT`。數值越小，畫面越穩，手勢反應也越慢 |
| 手掌控制範圍 | `index.html` 裡的 `nearCm` 和 `farCm`。介面會同步顯示新範圍。比遠端大 15 cm 以上的讀值會忽略，以減少遠處背景影響 |
| 遊戲難度 | `index.html` 裡的 `levels`。調高 `speed` 會加快障礙，調小 `gap` 會縮窄開口，調大 `spacing` 會拉開障礙間距 |

## 5. 常見問題

| 狀況 | 排除方式 |
|---|---|
| Arduino IDE 和瀏覽器都找不到 COM 埠 | 換一條支援資料的 USB 線和另一個 USB 插孔。重新插拔，在裝置管理員比較出現的連接埠。需要驅動時參考 Realtek 上傳指南 |
| COM 埠選得到但打不開 | 關閉 Arduino 序列監控視窗、序列繪圖器或其他已連線的遊戲分頁，再重連 |
| 有連線，距離一直顯示「— cm」 | 先在 Arduino 序列監控視窗檢查 115200 的輸出。若一直超時，斷電檢查 5 V、共地、TRIG 及 ECHO 分壓，再用手掌正對探頭測試 |
| 距離看得到，但小鳥經常停在最高或最低 | 手掌移到 5～45 cm 內。範圍外但仍有效的讀值會對應到畫面上、下限 |
| 動作不穩或常暫停 | 固定感測器，手掌攤平正對探頭，沿探頭正前方前後移動。移開近處桌沿等會反射聲波的物體 |
| Arduino 顯示上傳逾時 | 確認板型和 COM 埠，關閉會占用該埠的程式，再依板子版本切換 Auto Flash 或手動下載模式 |
