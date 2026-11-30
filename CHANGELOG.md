# 更新记录

## v0.1.0 — 2026-11-30

首次公开发行，支持 MoonBit `1.0.0-rc1` 及以上编译器；CI 固定工具链与标准库 `1.0.0-rc1+3c0520448`。

- MoonBit 原生 HTML/CSS 缩写核心：层级、分组、重复、编号、属性、混合文本及格式化。
- 可配置元素 snippets、父标签上下文、已有文本包裹及 UTF-16 编辑器占位。
- CSS 数值、单位、margin/padding 多值、十六进制颜色与严格错误反馈。
- JavaScript/TypeScript SDK、Node CLI、UTF-8 stdin/JSONL 批处理和项目配置。
- 可运行编辑器示例及键盘工作流；无外部 JavaScript 运行时依赖的预编译 SDK。
- 22 个核心测试在 JS/Wasm-GC 后端运行，另有真实上游对照、CLI/SDK/类型及双归档消费者验证。
- 修正大写标签默认属性与 class 中 HTML 空白的合并规则；新版桥接独立保持配置深度限制。
- MIT 许可；发行包包含所需的 MoonBit 标准库 Apache-2.0 许可与上游通知。

本版本的完整支持范围及保留差异见 [兼容说明](docs/compatibility.md)。
