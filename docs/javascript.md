# JavaScript 和 TypeScript 接入

公共 SDK 为 ESM，调用方使用普通对象和判别联合结果，不需要手动序列化 JSON。MoonBit 核心编译到 `dist/engine.js`，没有 JavaScript 运行时依赖。

```javascript
import { expandForEditor, expandCss, wrapText, wrapSelection } from '@prowk/moon-emmet';

const result = expandForEditor('.item$*2', { context: 'ul', pretty: true });
if (result.ok) console.log(result.html, result.tabstops);
else console.error(result.error, result.offset);

const styles = expandCss('m10-20+c#fff');
const paragraph = wrapText('p', '价格 $5 < 10');
const edit = wrapSelection('前言正文结尾', 2, 4, 'a');
```

所有展开函数返回 `{ok:true,...}` 或 `{ok:false,error,offset}`。核心语法错误使用 Unicode 字符位置，编辑器位置使用 UTF-16，见 [API 约定](api.md)。有类型错误、无法序列化的配置或无效选区时也返回失败结果。SDK 不自动推断整份文档中的父元素，编辑器插件可从语法树提供 context。

| 入口 | 用途 |
| --- | --- |
| `expandHtml(source,options?)` | HTML 输出 |
| `expandCss(source)` | CSS 输出 |
| `expandForEditor(source,options?)` | HTML 与占位 |
| `wrapText(source,text,options?)` | 包裹一份已有文本，返回 HTML 与占位 |
| `expandAbbreviation(source,options?)` | 按 mode 分派，默认 html |
| `expandSelection(text,start,end,options?)` | 返回替换选区后的文档和绝对占位 |
| `wrapSelection(text,start,end,abbreviation,options?)` | 用缩写包裹选中文本 |
| `applyToTextarea` / `wrapInTextarea` | 将对应操作应用到 textarea |

HTML options 支持 pretty、indent、xhtml、context、snippets。SDK 的 snippet 属性使用普通对象，例如 `{name:'card',tag:'article',attributes:{class:'card',hidden:null}}`；null 表示布尔属性，字符串表示属性值。底层 JSON 桥接入口仍保留原属性数组格式，SDK 负责转换，两者不要混用。

## 本地构建和分发

v0.1.0 SDK 通过 GitHub Release 的预编译 tgz 分发，没有发布到 npm 注册表。消费者只需 Node.js 22+，安装后可按包名导入：

```powershell
npm install https://github.com/prowk/moon-emmet/releases/download/v0.1.0/prowk-moon-emmet-0.1.0.tgz
```

源码使用者需要 MoonBit `1.0.0-rc1` 或以上工具链，执行 `npm run build` 后可从 `./index.mjs` 导入；同一入口包含 TypeScript 声明。`npm pack` 会先构建，再生成带编译核心的本地 tgz：

```powershell
npm ci --ignore-scripts
npm pack --cache _build/npm-cache --pack-destination _build
# 在另一个工程中安装上一步实际生成的 tgz
npm install 'C:/path/to/prowk-moon-emmet-0.1.0.tgz'
```

`private:true` 保留，构建与打包不执行 npm 发布。浏览器也可直接导入文件入口；示例由 `npm run serve` 启动。源码构建需要 MoonBit，tgz 中的运行时不需要 MoonBit、TypeScript 或 Emmet 对照依赖。

## 脚本和 JSONL 管道

构建后可以直接调用 `node bin/moon-emmet.mjs`，安装本地 tgz 后可使用 `moon-emmet` 命令。默认输出 HTML/CSS，`--editor` 或 `--json` 输出 JSON，所有失败均输出 JSON。核心 MoonBit CLI 仍保留原有单缩写入口。

```powershell
node bin/moon-emmet.mjs --context ul '.item$*3'
node bin/moon-emmet.mjs --config examples/project-config.json 'card>h2{标题}'
'm10-20+c#fff' | node bin/moon-emmet.mjs --css --stdin
Get-Content notes.txt -Raw -Encoding UTF8 | node bin/moon-emmet.mjs --wrap 'article>p' --stdin
Get-Content requests.jsonl -Encoding UTF8 | node bin/moon-emmet.mjs --jsonl
```

传输中文时需将 shell 的管道编码设为 UTF-8，例如 PowerShell 的 `$OutputEncoding`。文件与 stdin 输入均要求 UTF-8。

每条 JSONL 记录为 `{id?,source,options?}`。记录 options 覆盖配置文件与命令行提供的默认选项；id 原样返回以便对应结果。错误行会返回失败结果并继续处理后续记录，便于构建任务或编辑器服务批量使用。

```jsonl
{"id":"styles","source":"m10+w50p","options":{"mode":"css"}}
{"id":"list","source":".item$*2","options":{"mode":"editor","context":"ul"}}
{"id":"wrap","source":"p","options":{"mode":"wrap","text":"价格 $5"}}
```

退出码 0 表示全部成功，1 表示至少一个展开或记录失败，2 表示命令用法或 I/O 错误。stdin、配置文件和每行 JSONL 最多 262144 字节，核心的字符、配置和输出限制仍生效；超长行会终止处理。普通缩写 stdin 只移除一个末尾换行，包裹文本不裁剪。空 JSONL 行按无效记录处理；--jsonl 不与位置参数、--stdin、--wrap 混用。
