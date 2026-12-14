<p align="right">
  <a href="./README.md">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="vint-icon：基于 Apple 规范的五层可配置图标引擎，支持磨砂、投影、毛玻璃、质检拼图与多端导出">
</p>

<p align="center">
  <a href="./SKILL.md"><img src="https://img.shields.io/badge/Agent_Skill-vint--icon-2563EB?style=flat-square" alt="Agent Skill vint-icon"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-059669?style=flat-square" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/mask-Apple_Squircle_1024-18181B?style=flat-square" alt="Apple 超椭圆 1024">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-52525B?style=flat-square" alt="MIT License"></a>
</p>

用**一套统一、无固定配色锁死的 5 层可配置模板**来设计、渲染、质检并导出图标——严格对齐 Apple `1024×1024` 连续超椭圆规范，各图层独立配置渐变、磨砂噪点、内阴影倒角、偏移投影、真实 `backdrop-filter` 毛玻璃与高光点，并一键打包 Web、macOS、Windows、Tauri、iOS 与 Android 图标集。

## 效果预览

以下三枚 `1024×1024` 透明 RGBA PNG 全部由 `scripts/render-icon.mjs` 基于**同一套分层模板**（[`templates/app-icon.template.json`](./templates/app-icon.template.json)）真实渲染产出，仅调整了各层设计参数：

<p align="center">
  <a href="./examples/matte-aperture.icon.json"><img src="./examples/matte-aperture.png" width="30%" alt="哑光磨砂圆环 App 图标：方向渐变 + 细腻噪点颗粒 + 顶部倒角高光 + 投影白标"></a>
  &nbsp;&nbsp;
  <a href="./examples/glass-capsule.icon.json"><img src="./examples/glass-capsule.png" width="30%" alt="毛玻璃胶囊 App 图标：真实 backdrop-filter 模糊折射 + 白色高光玻璃边 + 四角星光点"></a>
  &nbsp;&nbsp;
  <a href="./examples/acrylic-tile.icon.json"><img src="./examples/acrylic-tile.png" width="30%" alt="半透明亚克力卡片 App 图标：纯白 Apple 超椭圆底板 + 彩色环境光晕投影 + 左上高光点"></a>
</p>

对应图层配置文件：[`examples/matte-aperture.icon.json`](./examples/matte-aperture.icon.json) · [`examples/glass-capsule.icon.json`](./examples/glass-capsule.icon.json) · [`examples/acrylic-tile.icon.json`](./examples/acrylic-tile.icon.json) · 自定义 `24×24` UI 图标：[`examples/ui-layers.svg`](./examples/ui-layers.svg)。

## 核心功能

- **统一参数化分层模板（不预设固定色板）**：提供 `mask` → `base` → `plate` → `symbol` → `accents[]` 五层结构化模板，按任意产品的品牌色、材质和隐喻自由配置各层参数。
- **像素级拟合 Apple 连续超椭圆**：默认全幅 `1024×1024` 蒙版，精确拟合 Apple 连续圆角（45° 对角内缩 `78px` / `7.62%`，超椭圆指数 `n ≈ 4.4`），彻底告别普通圆角矩形的折角感。
- **真实光学材质渲染引擎**：`scripts/render-icon.mjs` 将 `.icon.json` 编译为 HTML/CSS+SVG 并通过无头 Chrome 渲染出真 `backdrop-filter` 毛玻璃、`feTurbulence` 细腻磨砂颗粒、边缘倒角高光与多层次投影。
- **明 / 暗 / 洋红三底色质检拼图**：`scripts/qa-sheet.mjs` 自动把渲染成品合成为白底、黑底、洋红透明底（检查毛边）与 `64 / 32 / 16px` 缩略清晰度对比板，交付前一眼排雷。
- **零依赖多端一键打包**：`scripts/export-icons.mjs` 同时支持 `.png` 渲染母版与 `.svg` 矢量母版，一键产出 Web Favicon、纯 JS 多尺寸 `.ico`、macOS `.icns`、Tauri `src-tauri/icons/`、iOS 与 Android 图标集。

| 图层 | 可调效果参数 | 典型职责 |
| :---: | :--- | :--- |
| **L0 · `mask`** | `apple-squircle`（`0` 全幅或 `100` 内缩）、`rounded-rect`、`circle` | Apple 精确超椭圆蒙版裁切 |
| **L1 · `base`** | 纯色/线性/径向渐变、`sheen` 光泽、`noise` 磨砂颗粒、`rimBevel` 倒角 | 哑光石墨、拉丝金属或纯白底板 |
| **L2 · `plate`** | 悬浮圆角卡片/胶囊、`glass` 毛玻璃模糊、`shadow`、`innerShadow` | 毛玻璃折射层或半透明悬浮卡片 |
| **L3 · `symbol`** | 布尔矢量 SVG 路径或几何字母、`shadow` 偏移投影 | 高识别度前景核心图形 |
| **L4 · `accents[]`** | `glint` 光学指示点 + 径向辉光，或自定义 `svg` 星芒/高光 | 视觉焦点与品牌专属母题 |

## 快速开始

通过命令行安装，或直接将仓库地址 `https://github.com/VintLin/vint-icon` 发送给你的 Agent 宿主：

```bash
npx skills add VintLin/vint-icon
```

可直接复制的提示词示例：

```text
使用 $vint-icon 基于本项目的品牌色配置一枚符合 Apple 规范的 1024×1024 分层 App 图标，生成明暗质检拼图并导出 Tauri 全套图标。
```

```text
使用 $vint-icon 设计一枚带细腻磨砂底板、中间悬浮毛玻璃胶囊和简洁几何主标的 App 图标。
```

```text
使用 $vint-icon 绘制 4 枚 24×24、1.75px 圆角描边的 currentColor 自定义功能图标，与现有 Lucide 图标库风格一致。
```

也可以直接运行本地确定性工具链：

```bash
# 1. 从分层配置文件渲染 1024×1024 透明 RGBA 母版 PNG
node scripts/render-icon.mjs examples/glass-capsule.icon.json --out ./dist/icon-1024.png

# 2. 严格校验分层配置、PNG 尺寸/透明通道与 SVG 图标
node scripts/verify-icon.mjs --strict examples/

# 3. 生成白底 / 黑底 / 洋红透明底 + 16px 质检拼图
node scripts/qa-sheet.mjs examples/matte-aperture.png examples/glass-capsule.png examples/acrylic-tile.png --out ./dist/qa-sheet.png

# 4. 从渲染好的 PNG 母版一键导出 Tauri 或 Web 全套图标
node scripts/export-icons.mjs examples/glass-capsule.png --preset tauri --out ./dist/tauri-icons
```

## 架构与文档

- **运行要求**：Node.js `20+`，零 npm 第三方依赖。`render-icon.mjs` 与 `qa-sheet.mjs` 调用本机无头 Chrome/Chromium；`export-icons.mjs` 通过 macOS `sips`、ImageMagick 或 Chrome 缩放 PNG，内置纯 JS 打包 `.ico`，在 macOS 上通过 `iconutil` 生成 `.icns`（非 macOS 平台优雅保留 `.iconset/`）。
- **适用边界**：专注于分层质感 App 图标与自定义 `24×24` 品牌功能图标/文件徽章；常规基础按钮（搜索、设置、关闭等）建议直接复用 Lucide/SF Symbols + `icon-manifest.json`；技术架构图与数据图表请使用 [`vint-draw`](https://github.com/VintLin/vint-draw)。
- **完整执行细则**：[`SKILL.md`](./SKILL.md) · [`templates/app-icon.template.json`](./templates/app-icon.template.json) · [`references/apple-icon-spec.md`](./references/apple-icon-spec.md) · [`references/layer-effects-spec.md`](./references/layer-effects-spec.md) · [`references/ui-icon-spec.md`](./references/ui-icon-spec.md) · [`references/export-matrix.md`](./references/export-matrix.md) · [`references/qa-checklist.md`](./references/qa-checklist.md)。

## Star History

<a href="https://www.star-history.com/#VintLin/vint-icon&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=VintLin/vint-icon&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=VintLin/vint-icon&type=Date" />
   <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=VintLin/vint-icon&type=Date" />
 </picture>
</a>

## 开源协议

[MIT](./LICENSE)
