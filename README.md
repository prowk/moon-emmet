# Moon Emmet

MoonBit 原生的 Emmet 风格 HTML/CSS 缩写引擎，首个发行版本为 `v0.1.0`。核心只依赖 MoonBit 标准库，源码构建要求 `moonc >= 1.0.0-rc1`。
面向编辑器、在线 IDE、网页开发工具提供可复用库、CLI 和 ESM 导出。

可用于编辑器插件中的缩写展开和文本包裹，也可用 stdin/JSONL 管道批量生成 HTML/CSS。JavaScript/TypeScript SDK 接受普通对象，返回文本与光标位置；本地打包后的 SDK 内置编译核心，使用者无需安装 MoonBit。

## 安装

MoonBit 工程中安装库：

```powershell
moon add prowk/moon-emmet@0.1.0
```

在需要调用的包的 `moon.pkg` 中加入 `import { "prowk/moon-emmet" @engine }`，按下方库接口使用。工具链安装见 [MoonBit 官方下载页](https://www.moonbitlang.com/download)，本项目固定验证版本见 [toolchain.json](toolchain.json)。

仅使用 Node.js 22+ 的开发者，可安装 GitHub Release 提供的预编译 SDK 与 CLI：

```powershell
npm install https://github.com/prowk/moon-emmet/releases/download/v0.1.0/prowk-moon-emmet-0.1.0.tgz
npx moon-emmet --css 'm10-20+c#fff'
```

SDK 包通过 GitHub Release 分发，没有发布到 npm 注册表；它不依赖消费者本机的 MoonBit 工具链。发行文件及校验值见 [v0.1.0 Release](https://github.com/prowk/moon-emmet/releases/tag/v0.1.0)。

## 运行源码示例

克隆仓库后在根目录运行：

```powershell
git clone --branch v0.1.0 --depth 1 https://github.com/prowk/moon-emmet.git
cd moon-emmet
```

```powershell
moon run cmd/emmet -- --pretty 'nav>ul>li.item$*3>a{链接$}'
moon run cmd/emmet -- --css 'm10-20+p8+c#fff+d:f'
moon run cmd/emmet -- --editor 'a[href=""]'
```

第一条输出：

```html
<nav>
  <ul>
    <li class="item1">
      <a href="">链接1</a>
    </li>
    <li class="item2">
      <a href="">链接2</a>
    </li>
    <li class="item3">
      <a href="">链接3</a>
    </li>
  </ul>
</nav>
```

## 库接口

消费者在 `moon.mod` 声明依赖，在 `moon.pkg` 导入 `"prowk/moon-emmet" @engine` 后调用；本地源码接入可使用包含两个模块的 `moon.work`，见[发布与验证](docs/releasing.md)。

```moonbit
match @engine.expand("ul>li.item$*3") {
  Ok(html) => println(html)
  Err(error) => println(error.message)
}
```

- `parse(input, snippets~)`：返回紧凑 Element 树和重复信息。
- `expand(input)`：返回紧凑 HTML。
- `expand_with_options(input, Options::new(pretty=true, xhtml=false))`：配置缩进和空元素输出。
- `expand_for_editor(input)`：返回 HTML 和 UTF-16 光标位置。
- `expand_css(input)`：返回 CSS 声明。
- `wrap(input, text, options?)` / `wrap_for_editor`：包裹已有文本，保持 `$` 等字面内容。

支持纯文本节点与混合内容，例如 `p>{点击 }+a[href=/docs]{文档}+{ 继续}`；
常用 a/img/input/form 自动补默认属性，显式值可覆盖；class 自动合并去重。
`li.item$$@-3*2` 生成 item04、item03，独立的 `*1` 也会重置内部编号。
内置表单、样式表等常用元素模板，也支持通过 `Snippet::new` 和 `Options::new(snippets~)` 扩展或覆盖，见[元素模板](docs/snippets.md)。
已有父元素上下文可通过 `Options::new(context="ul")` 传入，让 `.item` 在 ul 中生成 li。上下文与包裹语义见[编辑器工作流](docs/editor-workflows.md)。
CSS 支持 margin/padding 一至四值、常用单位、负值和小数，以及 color/background-color/border-color 的十六进制颜色，见 [CSS 规则](docs/css.md)。

CLI 支持 `--pretty`、`--xhtml`、`--css`、`--editor`、`--json` 和 `--help`。
必须将缩写作为一个参数传入，PowerShell 推荐单引号，避免 `$` 被 shell 解释。
成功退出码 0，展开失败 1，参数错误 2。JSON 成功结果含 `ok:true` 和 html/css；编辑器结果还含 tabstops。错误统一为 `{ok:false,error,offset}`，写到标准输出。Node CLI 和 Wasm-GC CLI 使用同一协议。

## JavaScript 编辑器接入

需要 MoonBit 工具链和 Node.js 22+，没有 npm 运行时依赖：

```powershell
npm run demo
npm run serve
```

构建产物 `_build/js/release/build/bridge/bridge.js` 为 ESM，导出 `html`、`css`、`editor` 和可配置的 `expand(source, configJson)`。
底层桥接使用 JSON 字符串；一般集成可以直接使用带类型声明的公共 SDK，`npm run build` 后：

```javascript
import { expandForEditor, wrapText } from './index.mjs';

const result = expandForEditor('.item$*2', { context: 'ul' });
if (result.ok) console.log(result.html, result.tabstops);
else console.error(result.error, result.offset);

const paragraph = wrapText('p', '价格 $5 < 10');
```

`npm run serve` 启动本地示例，打开 `http://127.0.0.1:8000/examples/editor.html`。选中缩写按 Ctrl+Enter 展开，选中文本按 Alt+Enter 用上方缩写包裹；填写属性后可以用 Tab/Shift+Tab 继续导航占位。完整接入和本地 tgz 分发见 [JavaScript SDK](docs/javascript.md)，底层接口见 [API 文档](docs/api.md)。

## 脚本批量使用

```powershell
npm run build
node bin/moon-emmet.mjs --config examples/project-config.json 'card>h2{标题}'
'm10-20+c#fff' | node bin/moon-emmet.mjs --css --stdin
Get-Content requests.jsonl -Encoding UTF8 | node bin/moon-emmet.mjs --jsonl
```

JSONL 每行接受 `{id?,source,options?}`，返回带 id 的结果；一条记录错误不会阻止后续记录。配置文件可提供项目 snippets 和默认上下文。输入输出格式、UTF-8 管道与退出码说明见 [CLI 用法](docs/javascript.md#脚本和-jsonl-管道)。

## 开发检查

固定验证环境：moonc/core `1.0.0-rc1+3c0520448`、moon `0.1.20261126`、Node.js 22 和 Python 3.12+。检查脚本会拒绝低于 `1.0.0-rc1` 的编译器；CI 在 Windows 与 Linux 上运行。

```powershell
npm ci --ignore-scripts
npm run check
npm run check:package
moon info
```

22 个核心测试在 Wasm-GC/JS 后端验证主要功能及失败路径；另有 CLI/SDK 集成、TypeScript 消费者及与 Emmet 2.4.11 的 21 个范围内对照。核心插桩覆盖报告可用 `moon coverage analyze -p prowk/moon-emmet -- -f summary` 复现。Emmet 与 TypeScript 仅为锁定的开发依赖，不参与运行时展开。CI 从真实 Mooncakes ZIP 和 npm tgz 验证独立消费者并核对归档文件；普通 CI 不执行发布。

源码按职责分为 parser/element（紧凑语法树）、numbering/render（编号与输出）、attributes/snippets/options（元素规则）、css（样式缩写）、editor/wrap（编辑器操作），bridge 与 cmd 为宿主边界。`index.mjs`、`bin/` 和 `examples/` 分别提供 JS 接口、Node I/O 和可运行示例。

## 兼容范围

支持范围、资源限制、对照配置及差异见[兼容说明](docs/compatibility.md)。本库实现常用 Emmet 子集，不提供完整上游 snippets、完整 CSS 解析或完整 IDE。

## 来源与许可证

项目采用 [MIT 许可证](LICENSE)，语法参考 [Emmet](https://github.com/emmetio/emmet) 和 [Emmet 文档](https://docs.emmet.io/)。编译后的标准库代码遵循其原始许可，相关说明及通知随发行包提供，见[第三方声明](THIRD_PARTY_NOTICES.md)。
