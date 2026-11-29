# API 和宿主接口

MoonBit 调用方在 `moon.mod` 中添加 `prowk/moon-emmet` 依赖，在 `moon.pkg` 中导入 `"prowk/moon-emmet" @engine`。

| 入口 | 结果 |
| --- | --- |
| `parse(input, snippets~, context~)` | `Result[Array[Element], ExpansionError]`，不复制重复子树 |
| `expand(input)` | 紧凑 HTML |
| `expand_with_options(input, options)` | 配置 HTML |
| `expand_for_editor(input, options?)` | `Expansion`，含 html 与 tabstops |
| `expand_css(input)` | CSS 声明字符串 |
| `wrap(input, text, options?)` | 包裹已有文本，返回 HTML |
| `wrap_for_editor(input, text, options?)` | 包裹文本及编辑器占位 |

`Options::new(pretty=false, indent="  ", xhtml=false, snippets=[], context="")` 控制 HTML 输出；缩进最多八个空格或制表符。模板参数见 [元素模板](snippets.md)，context 与包裹见[编辑器工作流](editor-workflows.md)。结构树中的空 tag 容器表示分组，`is_text=true` 表示纯文本，`repeat_count` 与 `explicit_repeat` 表示重复语义，`literal_text` 为包裹渲染保留，普通 parse 返回空值。解析返回新树，修改它不会影响其他调用；展开入口自行解析输入，目前不接受调用方修改后的树。

所有库入口使用 `Result`，错误字段为 `message` 与 `offset`。语法错误位置为完整缩写中从零开始的 Unicode 字符序号，允许等于输入字符数（末尾缺失内容）。编号、配置、渲染和资源超限错误位置为 0，表示整个表达式。错误不是输出位置。编辑器 `tabstops` 则是最终 HTML 中从零开始的 UTF-16 单元索引，包括格式化、转义和编号产生的长度变化；空属性值和空的非空元素内容提供零宽占位。调用方需要替换选区后，将每个位置加上选区起点。

## JavaScript ESM

`moon build bridge --target js --release` 生成 `_build/js/release/build/bridge/bridge.js`。`html(source)`、`css(source)`、`editor(source)` 保留默认行为；`expand(source, configJson)` 支持可配置调用。参数和返回值均为字符串，返回值需 `JSON.parse`。

```javascript
import { expand } from './_build/js/release/build/bridge/bridge.js';
const result = JSON.parse(expand('card>input:search', JSON.stringify({
  mode: 'editor', pretty: true, xhtml: false, indent: '  ',
  snippets: [{ name: 'card', tag: 'article', attributes: [{ name: 'class', value: 'card' }] }],
})));
```

mode 为 `html`（默认）、`editor`、`wrap` 或 `css`。HTML 模式可传 context；wrap 还要求 text 字符串，并返回 HTML 与占位。CSS 模式仅接受 mode，不接受 HTML 配置字段。snippet 含必填 name/tag，可选 attributes/text；属性对象含 name 和可选 value，省略 value 表示布尔属性。配置省略字段使用默认值，字段名区分大小写；未知字段忽略，已知字段类型错误、重复 JSON 键、无效 JSON 和超过限制的配置均报错。配置最多 65536 个 UTF-16 单元，JSON 嵌套最多 16 层，模板还受自身限制约束。

一般 JavaScript/TypeScript 消费者推荐使用 `index.mjs` 的对象接口与类型声明，见 [JavaScript SDK](javascript.md)。上面的属性数组格式只用于底层 JSON 桥接；SDK 的属性对象会自动转换。

成功结果为 `{ok:true, html}`、`{ok:true, css}` 或 `{ok:true, html, tabstops}`；失败统一为 `{ok:false, error, offset}`。CLI `--json`、编辑器模式及所有错误使用相同字段；普通 HTML/CSS 成功时直接输出文本。退出码 0 表示成功，1 表示展开失败，2 表示参数错误。

## 编辑区域替换示例

在仓库根目录运行 `npm run serve`，浏览器打开 `http://127.0.0.1:8000/examples/editor.html`。可提供父元素上下文、展开或包裹选区、输入属性后继续导航占位。Ctrl+Enter 展开，Alt+Enter 包裹，Tab/Shift+Tab 导航；占位耗尽后 Tab 恢复普通焦点行为。示例不请求网络 API，不把生成文本插入页面 DOM；HTTP 服务只开放示例与 SDK 必需的文件，提供正确的 ESM MIME 类型。若端口被占用，可先 `npm run build`，再 `node scripts/serve.mjs 8001`。

`examples/editor-adapter.mjs` 转导出公共 SDK 的选区操作，示例与实际集成共用实现。`expandSelection` 与 `wrapSelection` 返回新文本、插入内容、绝对占位位置和新选区；`applyToTextarea` 与 `wrapInTextarea` 通过 `setRangeText` 真正替换 textarea 选区。失败时保留原文，拒绝从代理对中间切开字符。示例根据实际编辑差异平移占位，支持输入、粘贴和撤销后继续导航。宿主负责选区识别、交互和文件保存。
