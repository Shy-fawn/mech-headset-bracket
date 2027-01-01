# 機甲耳機支架 07

模組化、可 3D 列印的壁掛式耳機支架。以 OpenSCAD 參數化設計，附 three.js 互動展示頁。

![第二版組合圖](images/assembled.png)

> **風格參考聲明**
> 本作品的造型語言、色彩搭配與圖形排版，參考了 Bungie 的遊戲《Marathon》（馬拉松失落星船，2026）及其中數個遊戲物件。
> 這是**非官方的粉絲創作**，與 Bungie、Sony Interactive Entertainment 無關，也未獲其授權或背書。《Marathon》及相關名稱、美術與商標屬其各自權利人所有。
> 模型、圖形與字型皆為重新繪製，未使用遊戲檔案。參考了哪些物件、各用在哪裡，見 [CREDITS.md](CREDITS.md)。

## 看模型

下載後直接用瀏覽器開啟，可離線使用：

- `v2/viewer-v2.html`：第二版，8 個模組、四種配色
- `viewer.html`：第一版

![分解圖](images/exploded.png)

## 規格（第二版）

| 項目 | 數值 |
|---|---|
| 整體寬 × 高 × 深 | 64 × 142 × 95.5 mm |
| 頭梁可用寬度 | 46 mm |
| 螺絲 | 4 mm 沉頭木螺絲 × 2，孔距 30 mm |
| 模組 | 主體、胸甲、左肩、右肩、吊牌、面罩、快拆匣、鏡片，另有 4 支定位銷 |
| 設計承重 | 1 kg 以內，**估算值，尚未實測** |

## 列印

層高 0.2 mm、噴嘴 0.4 mm，建議 PETG。STL 已轉到列印方向，設計上免支撐。

| 零件 | 方向 | 外牆 | 填充 |
|---|---|---|---|
| `body` | 側躺，加 5 mm brim | 5 | 30% gyroid |
| `lens`、`pins` | 照 STL | 3 | 100% |
| 其他 | 背面貼床 | 3 | 15–20% |

- **多色**：同一零件的 `base` 與所有 `ink` 一起匯入，當成同一物件的多個部件。
- **單色**：只印 `base`，圖形會是 0.6 mm 深的凹槽，可以補漆。

## 組裝

1. 主體鎖上牆。水泥牆用膨脹塞，石膏板鎖進骨架或用專用壁虎。
2. 放上左右肩甲和吊牌，蓋上胸甲，插入 2 支 14 mm 定位銷，不上膠。
3. 面罩和快拆匣用 2 支 18 mm 定位銷固定，面罩背面與鏡片各點一滴膠。

## 修改

用 [OpenSCAD](https://openscad.org/) 開啟 `v2/bracket-v2.scad`，尺寸參數都在檔案開頭。太緊就把 `pin_gap` 從 0.2 改成 0.3。

## 驗證狀態

已計算確認：網格封閉、模組間無干涉、外型尺寸。
尚未驗證：切片、實際列印、承重、配合鬆緊。

## 附帶的 skill

`skills/modular-3dprint-design` 是把這次的設計流程整理成的 Claude Code skill：從量測、拆模組、圖形配色，到自動檢查（網格、干涉、拆裝路徑、懸空、壁厚、實物尺寸）、匯出分色 STL 和 3D 展示頁。需要 Node 20 以上。

把資料夾複製到 `~/.claude/skills/`，再於其中的 `scripts/` 執行：

```
npm ci --ignore-scripts
node selftest.mjs
```

支架本身是在 skill 完成前製作的，所以使用自己的腳本結構，不能直接用 skill 的工具編譯。

## 授權

未附開放授權，保留所有權利。如需改作、散布或其他使用，請先開 Issue 詢問。three.js 等第三方套件依其各自授權。

## 製作

與 [Claude Code](https://claude.com/claude-code) 協作設計。展示頁內含 [three.js](https://threejs.org/)（MIT 授權）。

---

**English:** A modular, 3D-printable wall bracket for headsets. Its form, colours and graphics were inspired by the style and in-game items of Bungie's *Marathon* (2026). Unofficial fan work, not affiliated with or endorsed by Bungie or Sony Interactive Entertainment. All geometry, graphics and lettering were redrawn; no game files are included. See [CREDITS.md](CREDITS.md). Not yet test-printed or load-tested.
