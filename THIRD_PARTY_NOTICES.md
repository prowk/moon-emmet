# 第三方来源与许可

Moon Emmet 的缩写解析、渲染、模板表及宿主接口由本项目独立编写，采用根目录的 MIT 许可证。语法设计参考 [Emmet](https://github.com/emmetio/emmet)（MIT）及其公开文档，没有复制上游完整 snippet 表、源码或测试语料。

## 编译后的 MoonBit 标准库

JavaScript SDK 的 `dist/engine.js` 由 MoonBit 编译器生成，其中包含 MoonBit 标准库的编译结果。标准库采用 Apache License 2.0，版权属于 International Digital Economy Academy 及原作者。本项目保留其许可全文与上游通知：

- [Apache License 2.0](licenses/moonbit-core-LICENSE.txt)
- [MoonBit core NOTICE](licenses/moonbit-core-NOTICE.txt)

这两个文件随源代码包和预编译 SDK 分发，不将标准库代码重新声明为本项目的 MIT 代码。对应标准库版本固定在 `toolchain.json`。

## 仅用于开发的工具

Emmet 2.4.11（MIT）用于有限范围的行为对照；TypeScript 5.9.3（Apache-2.0）用于消费者类型检查。二者由锁文件管理，不复制到运行时 SDK 或发行归档中。其来源和原始许可证可在安装后的对应 npm 包中查阅。
