# 构建验证与发行流程

`v0.1.1` 为当前发行版本，MoonBit 模块由 Mooncakes 分发，源码归档与预编译 SDK 由 GitHub Release 分发。版本号保持为 `0.1.1`，不将 MoonBit 编译器的版本号作为本项目的发行版本。

源码验证需要 moonc `>=1.0.0-rc3`、Node.js 22+ 和 Python 3.12+。CI 固定 moonc/core `1.0.0-rc3+59b6157b9`（moon `0.1.20261218`），在 Windows、macOS 和 Linux 上验证。版本检查由 `scripts/check-toolchain.mjs` 执行，固定版本记录于 `toolchain.json`。核心支持 JS、Wasm-GC，ESM 桥接仅构建 JS；上游对照和类型检查需要 `npm ci --ignore-scripts`。

```powershell
npm ci --ignore-scripts
npm run check
npm run check:package
moon package --list
moon publish --dry-run
```

`check:package` 生成 `_build/publish/prowk-moon-emmet-0.1.1.zip`，核对必要元数据和归档文件，从 ZIP 提取源码后创建独立消费者，通过公开接口在 JS、Wasm-GC 下检查展开、模板、紧凑树和光标位置，并从归档源码构建桥接。结果写入 `_build/publish/verification.json`。验证工作区保留在 `_build/publish/consumer-*`，方便复现；检查不要求 Mooncakes 登录，也不创建公开 release。

同一检查还构建公共 JS SDK，生成 `_build/publish/prowk-moon-emmet-0.1.1.tgz`。逐项检查归档文件清单后，在隔离目录运行 SDK 与管道 CLI，使用外部 TypeScript 编译器验证包内声明；运行时不安装依赖，也不调用 MoonBit。包保持 `private:true`，通过 GitHub Release 的 tgz 安装，不发布到 npm 注册表。源码目录内的 npm pack 会通过 prepack 自动构建；消费者安装已经生成的 tgz 无需 MoonBit 工具链。

本地源码使用 `moon.work`：将解压后的库放在 `library`，消费者放在 `consumer`，工作区根目录写入 `members = ["library", "consumer"]`。消费者 `moon.mod` 中声明 `import { "prowk/moon-emmet@0.1.1" }`，由工作区解析本地模块；`moon.pkg` 导入 `"prowk/moon-emmet" @engine` 后调用。正常的注册表安装则在消费者工程运行 `moon add prowk/moon-emmet@0.1.1`。

`moon publish --dry-run` 向 Mooncakes 进行服务端预检，不创建发布版本；需要网络访问和适用的注册表登录。正式发行使用 `moon publish`，之后应在独立消费者中从注册表安装验证。普通 CI 不依赖发布凭据，也不执行正式发布。

在干净、已提交的工作区运行 `npm run release:prepare`，会重新执行完整检查、覆盖分析和归档消费者测试，将与当前 commit 对应的四个发行文件写入 `_build/release/v0.1.1/`：

- `prowk-moon-emmet-0.1.1.zip`：MoonBit 模块源文件。
- `prowk-moon-emmet-0.1.1.tgz`：带 TypeScript 声明和已编译核心的 SDK/CLI。
- `verification.json`：编译器、源提交、验证项目及归档摘要，不包含本机路径或凭据。
- `SHA256SUMS`：上述归档与验证记录的 SHA-256。

打包命令不上传文件。发行时使用同一 commit 创建 `v0.1.1` 标签，将这些文件上传到 GitHub Release，再核对两个平台的可下载性与安装结果。Windows 可通过 `Get-FileHash`，Linux/macOS 可通过 `sha256sum -c SHA256SUMS` 核对下载文件。

项目使用 MIT 许可证。参考来源与编译标准库的 Apache-2.0 许可见 `THIRD_PARTY_NOTICES.md`，许可全文及通知随两个发行归档保留。公共包仅包含源码、示例、技术文档和所需许可文件；本地辅助目录不进入归档。
