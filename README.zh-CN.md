<p align="right">
  <a href="./README.md">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="vint-icon：触感 App 图标与 24×24 功能 UI 图标设计、校验与多端导出 Skill">
</p>

<p align="center">
  <a href="./SKILL.md"><img src="https://img.shields.io/badge/Agent_Skill-vint--icon-2563EB?style=flat-square" alt="Agent Skill vint-icon"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-059669?style=flat-square" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/tracks-UI_%2B_App_Icons-18181B?style=flat-square" alt="UI 与 App 图标双工作流">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-52525B?style=flat-square" alt="MIT License"></a>
</p>

用统一的触感视觉语言设计、校验并导出自包含矢量 **App 图标**（`1024×1024` 连续超椭圆母版）与 **功能 / UI 图标**（`24×24` 光学关键线套组）——内置零依赖 Node.js 校验器，一键生成 Web、macOS、Windows、Tauri、iOS 与 Android 多端图标包。

## 效果预览

以下为严格按 `vint-icon` 规范生成的代表性成品（点击图片可查看原始 SVG）：

<p align="center">
  <a href="./examples/app-icons-showcase.svg"><img src="./examples/app-icons-showcase.svg" width="49%" alt="App 图标成品展示：磨砂石墨、磨砂亚克力与瓷白细线三种材质及 32px/24px/16px 缩放清晰度对比"></a>
  <a href="./examples/ui-icons-set.svg"><img src="./examples/ui-icons-set.svg" width="49%" alt="功能 UI 图标套组展示：12 枚 24×24 currentColor 圆角描边图标与 4 枚双色语义文件徽章"></a>
</p>

可直接用于校验与多端导出的独立母版 SVG：[`examples/app-mark-obsidian.svg`](./examples/app-mark-obsidian.svg) · [`examples/app-mark-acrylic.svg`](./examples/app-mark-acrylic.svg) · [`examples/ui-icon-layers.svg`](./examples/ui-icon-layers.svg)。

## 核心功能

- **双轨协同工作流**：完整覆盖 **功能 / UI 图标**（`24×24` 画板、`2px` 安全边距、`1.75px` 圆角 `currentColor` 描边，兼容 Lucide `2px`）与 **App 图标**（`1024×1024` 连续超椭圆、`≥ 44px` 负空间切口，保障 `16px` 依然清晰可辨）。
- **三种招牌 App 材质配方**：沉淀 **磨砂石墨（Graphite Matte）**、**磨砂亚克力（Frosted Acrylic）** 与 **瓷白细线（Ceramic Hairline）** 三套可复用光影与色板蓝图，原生兼顾明暗两套系统 Dock 背景。
- **确定性 SVG 校验器**：`scripts/verify-icon.mjs` 自动检查 XML 闭合、`viewBox` 比例、安全边距裁切、描边端点规范、暗黑适配、禁用危险标签（`<script>` / `<foreignObject>` / `<image>` / 外链）及本机路径泄漏。
- **零依赖多端一键导出**：`scripts/export-icons.mjs` 直接从单张主 SVG 生成 PNG 套图、纯 JS 打包的多尺寸 `.ico`、macOS `.icns`（调用 `iconutil`）、Web Favicon、Tauri `src-tauri/icons/`、iOS 与 Android 图标集。

| 图标类型 | 母版画板 | 色彩与明暗适配 | 确定性脚本 |
| :--- | :---: | :--- | :--- |
| **功能 / UI 图标** | `24×24`（`20×20` 有效区） | `stroke="currentColor"` 或明暗自适应双色语义徽章 | `node scripts/verify-icon.mjs --type ui --strict` |
| **App 图标** | `1024×1024` 连续超椭圆 | 磨砂石墨 / 磨砂亚克力 / 瓷白细线 | `node scripts/verify-icon.mjs --type app --strict` + `export-icons.mjs` |

## 快速开始

通过命令行安装，或直接将仓库地址 `https://github.com/VintLin/vint-icon` 发送给你的 Agent 宿主：

```bash
npx skills add VintLin/vint-icon
```

可直接复制的提示词示例：

```text
使用 $vint-icon 为我的本地笔记桌面应用设计一枚 1024×1024 磨砂石墨风格的 App 图标，并导出一整套 Tauri 多端图标。
```

```text
使用 $vint-icon 绘制 8 枚 24×24、1.75px 圆角描边的 currentColor 侧边栏 UI 图标，并生成一份 icon-manifest.json。
```

```text
使用 $vint-icon 审查 src/icons/ 目录下的全部 SVG 图标，排查安全边距、线宽不一致与暗黑模式适配问题。
```

也可以直接运行仓库内置的校验与导出脚本：

```bash
# 严格校验 UI 与 App 图标
node scripts/verify-icon.mjs --strict examples/

# 仅预览导出清单（不写入文件）
node scripts/export-icons.mjs examples/app-mark-obsidian.svg --preset tauri --dry-run

# 一键导出 Web 或 Tauri 全套图标
node scripts/export-icons.mjs examples/app-mark-obsidian.svg --preset web --out ./dist/web-icons
node scripts/export-icons.mjs examples/app-mark-obsidian.svg --preset tauri --out ./dist/tauri-icons
```

## 架构与文档

- **运行要求**：Node.js `20+`，零 npm 第三方依赖。栅格化时自动按优先级探测本机 `rsvg-convert`、`resvg`、`magick`、`inkscape`、无头 Chrome/Chromium 或 macOS `qlmanage` + `sips`；`.ico` 由内置纯 JS 打包，`.icns` 在 macOS 上调用 `iconutil`（非 macOS 平台优雅保留 `.iconset` PNG 目录并给出清晰提示）。
- **适用边界**：专注于 App 标志、功能 UI 图标、Favicon 与文件类型徽章；不用于技术架构图与数据图表（请使用 [`vint-draw`](https://github.com/VintLin/vint-draw)），也不用于写实 3D 渲染或整页界面排版。
- **完整执行细则**：[`SKILL.md`](./SKILL.md) · [`references/app-icon-spec.md`](./references/app-icon-spec.md) · [`references/ui-icon-spec.md`](./references/ui-icon-spec.md) · [`references/export-matrix.md`](./references/export-matrix.md) · [`references/qa-checklist.md`](./references/qa-checklist.md)。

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
