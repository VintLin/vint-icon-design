<p align="right">
  <a href="./README.md">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="vint-icon：1:1 复刻 Figma 图层与效果栈的 Apple 规范图标引擎，支持内阴影、图层模糊、质检拼图与多端打包">
</p>

<p align="center">
  <a href="./SKILL.md"><img src="https://img.shields.io/badge/Agent_Skill-vint--icon-2563EB?style=flat-square" alt="Agent Skill vint-icon"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-059669?style=flat-square" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/schema-Figma_Layer_Tree-18181B?style=flat-square" alt="Figma 图层树规范">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-52525B?style=flat-square" alt="MIT License"></a>
</p>

用 **1:1 对齐 Figma 面板的通用图层树模板**来设计、渲染、质检并导出图标——零硬编码色板与默认特效，按需为每个节点配置 `fills[]`、`strokes[]`、`INNER_SHADOW`、`DROP_SHADOW`、`LAYER_BLUR`、`BACKGROUND_BLUR` 与 `NOISE`，严格遵循 `1024×1024` Apple 连续超椭圆规范，并支持一键导出多端图标集与 Apple Icon Composer 原生 `.icon` 包。

## 效果预览

以下三枚 `1024×1024` 透明 RGBA PNG 全部由 `scripts/render-icon.mjs` 基于**同一套无预设配色的 Figma 图层树模板**（[`templates/app-icon.template.json`](./templates/app-icon.template.json)）真实渲染产出：

<p align="center">
  <a href="./examples/obsidian-mark.icon.json"><img src="./examples/obsidian-mark.png" width="30%" alt="哑光阳极暗底几何标：使用柔化 Figma INNER_SHADOW 边缘微弧反光与微弱颗粒，零硬描边"></a>
  &nbsp;&nbsp;
  <a href="./examples/soft-acrylic.icon.json"><img src="./examples/soft-acrylic.png" width="30%" alt="无硬边半透明亚克力卡片：纯白 Apple 超椭圆底板 + 独立 LAYER_BLUR 漫射光晕 + 左上高光点"></a>
  &nbsp;&nbsp;
  <a href="./examples/layered-glass.icon.json"><img src="./examples/layered-glass.png" width="30%" alt="深钴蓝丝缎 Apple 超椭圆底板 + 叠层卡片：后层纯白卡片透过前层真实 BACKGROUND_BLUR 毛玻璃自然折射"></a>
</p>

对应图层配置文件：[`examples/obsidian-mark.icon.json`](./examples/obsidian-mark.icon.json) · [`examples/soft-acrylic.icon.json`](./examples/soft-acrylic.icon.json) · [`examples/layered-glass.icon.json`](./examples/layered-glass.icon.json) · 自定义 `24×24` UI 图标：[`examples/ui-layers.svg`](./examples/ui-layers.svg)。

## 核心功能

- **1:1 复刻 Figma 图层树与属性栈**：不预设固定颜色或风格，支持任意嵌套的 `squircle`、`rect`、`ellipse`、`path`、`text`、`group`（含 `isMask`），每层独立配置多层 `fills[]`、`inside`/`center`/`outside` 描边与默认为空 `[]` 的 `effects[]`。
- **精确轮廓光学效果渲染**：在任意 Apple 超椭圆与矢量路径上实现真正贴合轮廓的 **`INNER_SHADOW` 柔化内阴影**（彻底替代廉价硬描边）、独立 **`LAYER_BLUR` 柔和漫射光晕**、**`BACKGROUND_BLUR` 真毛玻璃**与克制 **`NOISE`** 颗粒。
- **防廉价光学与克制审美规范**：在 [`references/effect-discipline.md`](./references/effect-discipline.md) 中明确零默认特效原则与参数安全区间，杜绝滥用重黑投影、粗塑料外框和堆砌泛滥装饰。
- **白 / 黑 / 洋红三底色质检拼图**：`scripts/qa-sheet.mjs` 自动合成白底、黑底、洋红透明检测底与 `64 / 32 / 16px` 缩略清晰度对比板，交付前一眼排雷。
- **多端打包 + Apple Icon Composer `.icon` 导出**：`render-icon.mjs --composer App.icon` 直接输出苹果官方 Icon Composer `.icon/` 包；`export-icons.mjs` 零依赖一键打包 Web Favicon、纯 JS `.ico`、macOS `.icns`、Tauri `src-tauri/icons/`、iOS 与 Android 图标集。

| Figma 属性 | 渲染器支持 | 克制用法建议 |
| :--- | :--- | :--- |
| **`fills[]`** | 多层叠加 `SOLID` / `GRADIENT_LINEAR` / `GRADIENT_RADIAL` / `GRADIENT_ANGULAR` | 底板方向渐变 + 极弱定向光泽 |
| **`strokes[]`** | `inside` / `center` / `outside`，支持纯色或渐变 | 浅色图标在白底下的 `1.5px` 极细分隔边 |
| **`INNER_SHADOW`** | 贴合任意超椭圆/路径轮廓的真实内阴影滤镜 | 苹果级柔化边缘倒角反光（替代硬描边） |
| **`LAYER_BLUR`** | 节点级高斯模糊（`radius / 2`） | 柔和彩色环境光晕与微光点弥散 |
| **`BACKGROUND_BLUR`** | 原生 CSS `backdrop-filter: blur()` | 底层有明确色块层次时的毛玻璃折射 |
| **`NOISE`** | 裁切到节点轮廓内的 `feTurbulence`（`0.03–0.055`） | 细腻阳极哑光或暖瓷表面触感 |

## 快速开始

通过命令行安装，或直接将仓库地址 `https://github.com/VintLin/vint-icon` 发送给你的 Agent 宿主：

```bash
npx skills add VintLin/vint-icon
```

可直接复制的提示词示例：

```text
使用 $vint-icon 基于本项目的品牌色配置一枚符合 Apple 规范的 1024×1024 克制分层 App 图标，生成明暗质检拼图并导出 Tauri 全套图标。
```

```text
使用 $vint-icon 复刻我在 Figma 里的图标图层栈（哑光渐变 + 柔化内阴影 + 零硬描边），输出 1024px 母版 PNG 与 Apple Icon Composer .icon 包。
```

```text
使用 $vint-icon 绘制 4 枚 24×24、1.75px 圆角描边的 currentColor 自定义功能图标，与现有 Lucide 图标库保持一致。
```

也可以直接运行本地确定性工具链：

```bash
# 1. 从 Figma 分层配置渲染 1024×1024 RGBA PNG（并可选输出 Apple Icon Composer .icon 包）
node scripts/render-icon.mjs examples/obsidian-mark.icon.json --out ./dist/icon-1024.png --composer ./dist/Obsidian.icon

# 2. 严格校验 .icon.json 分层配置、PNG 母版与 SVG 图标
node scripts/verify-icon.mjs --strict examples/

# 3. 生成白底 / 黑底 / 洋红透明检测底 + 16px 质检拼图
node scripts/qa-sheet.mjs examples/obsidian-mark.png examples/soft-acrylic.png examples/layered-glass.png --out ./dist/qa-sheet.png

# 4. 从渲染好的 PNG 母版一键导出 Tauri 或 Web 全套图标
node scripts/export-icons.mjs examples/obsidian-mark.png --preset tauri --out ./dist/tauri-icons
```

## 架构与文档

- **运行要求**：Node.js `20+`，零 npm 第三方依赖。`render-icon.mjs` 与 `qa-sheet.mjs` 调用本机无头 Chrome/Chromium；`export-icons.mjs` 通过 macOS `sips`、ImageMagick 或 Chrome 缩放 PNG，内置纯 JS 打包 `.ico`，在 macOS 上通过 `iconutil` 生成 `.icns`（非 macOS 平台保留 `.iconset/`）。
- **适用边界**：专注于 Figma 级分层 App 图标与自定义 `24×24` 品牌功能图标/文件徽章；常规基础按钮优先复用 Lucide/SF Symbols + `icon-manifest.json`；技术架构图与数据图表请使用 [`vint-draw`](https://github.com/VintLin/vint-draw)。
- **完整执行细则**：[`SKILL.md`](./SKILL.md) · [`templates/app-icon.template.json`](./templates/app-icon.template.json) · [`references/apple-icon-spec.md`](./references/apple-icon-spec.md) · [`references/layer-effects-spec.md`](./references/layer-effects-spec.md) · [`references/effect-discipline.md`](./references/effect-discipline.md) · [`references/ui-icon-spec.md`](./references/ui-icon-spec.md) · [`references/export-matrix.md`](./references/export-matrix.md) · [`references/qa-checklist.md`](./references/qa-checklist.md)。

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
