# 编辑器工作流

## 在已有元素内插入

调用方知道当前位置位于已有 `ul` 内时，可传入父元素上下文，避免把 `.item` 展开为 div：

```moonbit
let options = @engine.Options::new(context="ul")
let result = @engine.expand_for_editor(".item$*2", options~)
```

结果是两个带编号 class 的 li，不会在外部再添加 ul。`parse(input, context="ul")` 也支持上下文。上下文只决定顶层隐式标签，内部的 `>`、`+`、`^` 仍按缩写结构计算，不会改变外部文档。显式标签和自定义 snippet 的标签优先。

支持 ul/ol → li，table/tbody/thead/tfoot → tr，tr → td，select/optgroup → option；a/span/em/strong/b/i/small/label/code → span，其余默认为 div。上下文标签忽略大小写，不接收属性或任意 HTML，最多 128 个 ASCII 名称字符，空字符串表示未指定；空元素不能作为父元素。宿主负责从编辑器语法树获取父元素，不由本库猜测整份 HTML 文档的结构。

## 用缩写包裹已有文本

```moonbit
let result = @engine.wrap("article>h2{标题}+p", "价格 $5 < 10")
let edit = @engine.wrap_for_editor("a", "查看文档")
```

文本附加到缩写最后生成的叶节点，前例生成 `<article><h2>标题</h2><p>价格 $5 &lt; 10</p></article>`。文本中的 `$`、花括号和反斜线按原样保留，不作为缩写或编号执行；文本会进行 HTML 转义，不能借此插入原始 HTML。有重复时仍只插入一次，例如 `ul>li*2` 仅最后一个 li 包含文本，前面的 li 保持为空，嵌套重复也使用同一规则。

两个入口都接受可选 options。`wrap_for_editor` 返回 html 与 UTF-16 tabstops；已填入文本的位置不再产生空内容占位，但仍保留 href 等空属性位置。待包裹文本最多 8192 个 Unicode 字符，展开仍受总节点与输出限制约束；最后分支是 img 等空元素时返回错误。

可配置 ESM 入口接受 `{mode:"wrap",text:"已有文本",context:"ul"}`，返回 `{ok:true,html,tabstops}`。其他 HTML 配置仍可使用。text 为必填字符串，仅 wrap 模式接收；CSS 模式不接收 HTML 上下文。

这里实现单份文本包裹，不实现上游的自动标签配对、裸 `*` 按行复制、`$#` 插值或 trim 过滤器。需要逐行处理时，宿主可分别调用普通包裹入口。
