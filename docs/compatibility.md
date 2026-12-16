# 兼容范围

本文描述当前源码的支持范围；以 v0.1.0 首次发行的功能为基础，包含尚未发布的编号属性合并修复。本库是独立编写的 Emmet 风格子集，不是完整 Emmet 的逐行移植或兼容认证；源码构建使用 MoonBit 1.0 RC1 或更高版本。
参考 https://github.com/emmetio/emmet 和 https://docs.emmet.io/abbreviations/syntax/ 。

| 能力 | 当前范围 |
| --- | --- |
| HTML 结构 | 标签、`>`、`+`、`^`、嵌套分组 |
| 元素内容 | `#id`、`.class`、引号/无引号属性、布尔属性、`{文本}`、独立文本节点与混合内容 |
| 重复 | `*N`（1–1000），子树重复、分组重复、`$` 和 `$$` 补零编号、`$@N` 基数和 `$@-N` 反向编号 |
| 隐式标签 | 默认 div；ul/ol 下 li，table/tbody/thead/tfoot 下 tr，tr 下 td，select/optgroup 下 option |
| 输出 | 紧凑/格式化 HTML、XHTML 风格空元素、文本与属性值转义 |
| 模板 | 常用内置元素模板；自定义单元素标签、属性、文本；后定义覆盖内置项，显式属性最后生效 |
| 编辑器 | 空字符串属性值、空叶元素的光标位置，按最终 HTML 的 UTF-16 单元计数 |
| 上下文与包裹 | 已有父标签的隐式元素推断；将转义后的已有文本放入最后生成节点 |
| CSS 数值 | m/mt/mr/mb/ml、p/pt/pr/pb/pl、w/h/fz/lh/op/z |
| CSS 单位 | px、em/e、rem/r、%/p、vh、vw；长度默认 px，零和 lh/op/z 默认无单位 |
| CSS 多值 | margin/padding 一至四值，连字符或显式单位分隔，负号规则见 [CSS 文档](css.md) |
| CSS 颜色 | c/bgc/bdc，1/2 位简写和 3/4/6/8 位十六进制 |
| CSS 固定项 | d:f/n/b/g/i/ib、pos:a/r/s/f/st、m:a；用 `+` 组合声明 |

暂不支持：Lorem、完整 snippet 表、CSS 模糊匹配、JSX、BEM、在分组后直接使用 `>`。包裹仅支持一份已有文本放入最后生成节点；不支持裸 `*` 按行复制、`$#` 插值、trim 过滤器或自动标签配对。
标签名和选择器名当前仅接受 ASCII 字母数字、连字符、冒号、下划线及编号符；输入不自动裁剪空白。
显式 `*1` 也建立独立编号上下文；未显式重复的子节点继承最近的重复上下文。编号基数范围为 0–1000000。`parse` 保留紧凑树与 repeat_count，渲染阶段才展开。
分组以空 tag 的容器表示；独立文本节点同时带 is_text=true。格式化模式不会向混合内容插入额外空白。

每次重复时，先展开属性名中的编号，再按书写顺序忽略大小写合并同名属性。普通属性保留首次出现的位置和拼写，使用最后指定的值。比如 `div[data-1=first data-$=middle DATA-1=last]*2` 的第一个元素只输出 `data-1="last"`，第二个元素还会输出 `data-2="middle"`。class 按输入顺序合并去重。编辑器光标根据最终输出计算。

与上游的刻意边界：文本与属性值转义后输出，不提供原始 HTML 插值。a/img/input/form 带常用默认属性，显式值优先；本库仅补少量默认属性，例如 input 不自动添加 name/id。布尔属性输出为裸属性，XHTML 选项仅改变空元素闭合风格。内置和自定义模板见 [snippets](snippets.md)。
CSS 的 z-index 只接受无单位整数，opacity 只接受无单位数值或百分比；padding/width/height/font-size/line-height 拒绝负值。
此库不负责 HTML 内容安全策略；调用者自行决定允许的标签和属性。

输入最多 8192 个 Unicode 字符，嵌套最多 64 层，展开树最多 4096 个节点（分组也计数），输出最多 262144 个 UTF-16 单元。
语法错误 offset 是从零开始的 Unicode 字符序号（CSS 为完整组合输入中的位置）；配置、编号、渲染及预算错误 offset=0，表示整个表达式。
编辑器 tabstops 是 UTF-16 单元索引，不能直接当作语法 offset 使用。

## 验证与对照

`npm ci --ignore-scripts && npm run check` 运行 24 个核心回归测试（Wasm-GC 和 JS 各一次）、JS/Wasm-GC CLI 的同一套协议断言、Node CLI、公共 SDK 与 TypeScript 类型、stdin/JSONL、配置文件、选区替换及 Unicode 光标检查。另通过 `npm run check:package` 从真实 Mooncakes ZIP 创建双后端消费者，并从 npm tgz 直接运行 SDK、CLI 和独立类型消费者。CI 在 Windows/Linux 上执行这些流程。

`scripts/compare-upstream.mjs` 调用锁定的 npm 开发依赖 Emmet 2.4.11，实时比较 10 个 HTML、6 个 CSS、5 个上下文与包裹用例，覆盖层级、分组、编号、混合内容、显式默认属性、Unicode、多值、颜色及嵌套重复的最后节点填充。HTML 关闭格式化并将上游编辑器占位替换为默认文本；CSS 将上游浮点默认单位设为 px，与本库规则一致，仅忽略声明之间的换行。属性、结构、值、单位及顺序必须一致。

明确保留的差异另作断言：本库转义文本、使用裸布尔属性，并拒绝未知 CSS；十六进制颜色除 1/2 位简写外保留输入长度，不自动压缩。未运行完整上游测试，不宣称全量兼容或完整的浏览器 CSS 校验。上游代码与数据不随运行时库导入，自定义模板不支持递归展开或原始 HTML。
