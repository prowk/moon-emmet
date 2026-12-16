///|
test "语法错误与 Unicode 字符位置" {
  for
    input in [
      "", "()", ")", "div)", "(div", "div+", "div^", "div>", "div*0", "p*1001", "p*",
      ".", "#", "1div", "p?", "p[=x]", "p[a='x'bad]", "p[a='x", "p{bad", "p{bad\\",
      "p[a='bad\\",
    ] {
    assert_true(parse(input) is Err(_), msg=input)
  }
  guard parse("p{😀}+") is Err(error) else { fail("末尾应报错") }
  assert_eq(error.offset, 5)
  assert_eq(expand("p{a{b}c}"), Ok("<p>a{b}c</p>"))
  assert_eq(expand("p{a\\}b}"), Ok("<p>a}b</p>"))
  assert_eq(expand("p[title='a\\'b']"), Ok("<p title=\"a'b\"></p>"))
}

///|
test "上下文推断与大小写属性规则" {
  for
    (context, tag) in [
      ("ul", "li"),
      ("ol", "li"),
      ("table", "tr"),
      ("tbody", "tr"),
      ("thead", "tr"),
      ("tfoot", "tr"),
      ("tr", "td"),
      ("select", "option"),
      ("optgroup", "option"),
      ("span", "span"),
      ("unknown", "div"),
    ] {
    assert_eq(
      expand_with_options(".item", Options::new(context~)),
      Ok("<" + tag + " class=\"item\"></" + tag + ">"),
    )
  }
  assert_true(parse("p", context="img") is Err(_))
  assert_true(parse("p", context="1tag") is Err(_))
  assert_true(parse("p", context="a".repeat(129)) is Err(_))
  assert_eq(expand("IMG[SRC=x alt=y]"), Ok("<IMG src=\"x\" alt=\"y\">"))
  assert_eq(
    expand("p.first[class='first\tsecond\nthird second']"),
    Ok("<p class=\"first second third\"></p>"),
  )
  assert_eq(expand("p[title=a TITLE=b class]"), Ok("<p title=\"b\" class></p>"))
}

///|
test "内置表单与资源模板" {
  for
    kind in [
      "text", "email", "password", "checkbox", "radio", "submit", "number", "search",
      "date", "hidden",
    ] {
    assert_eq(expand("input:" + kind), Ok("<input type=\"" + kind + "\">"))
  }
  assert_eq(
    expand("btn:s+btn:r"),
    Ok("<button type=\"submit\"></button><button type=\"reset\"></button>"),
  )
  assert_eq(
    expand("script:src[src=app.js]+form:get"),
    Ok(
      "<script src=\"app.js\"></script><form action=\"\" method=\"get\"></form>",
    ),
  )
  assert_eq(
    expand("meta:vp"),
    Ok(
      "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">",
    ),
  )
}

///|
test "自定义模板验证与渲染限制" {
  for
    snippet in [
      Snippet::new("", "div"),
      Snippet::new("x", ""),
      Snippet::new("x", "1div"),
      Snippet::new("x", "p", attributes=Array::make(65, ("data-x", None))),
      Snippet::new("x", "p", text="a".repeat(8193)),
    ] {
    assert_true(parse("x", snippets=[snippet]) is Err(_))
  }
  let options = Options::new(snippets=[
    Snippet::new("note", "p", text="项目$："),
  ])
  assert_eq(
    wrap("note*2", "最终", options~),
    Ok("<p>项目1：</p><p>项目2：最终</p>"),
  )
  assert_eq(
    expand_with_options("p>span", Options::new(pretty=true, indent="\t")),
    Ok("<p>\n\t<span></span>\n</p>"),
  )
  assert_true(
    expand_with_options("p", Options::new(indent=" ".repeat(9))) is Err(_),
  )
}

///|
test "编号正反向基数与分组作用域" {
  assert_eq(
    expand("li.n$$@0*2"),
    Ok("<li class=\"n00\"></li><li class=\"n01\"></li>"),
  )
  assert_eq(
    expand("li.n$@-*2"),
    Ok("<li class=\"n2\"></li><li class=\"n1\"></li>"),
  )
  assert_true(expand("li.n$@") is Err(_))
  assert_eq(
    wrap("(ul>li*2)*2", "最终"),
    Ok("<ul><li></li><li></li></ul><ul><li></li><li>最终</li></ul>"),
  )
  assert_true(wrap("p", "a".repeat(8193)) is Err(_))
  let empty = wrap_for_editor("p>{}", "")
  guard empty is Ok(value) else { fail("空文本应成功") }
  assert_eq(value.html, "<p></p>")
  assert_eq(value.tabstops, [3])
}

///|
test "全部声明的 CSS 属性和单位" {
  for
    (key, property) in [
      ("mt", "margin-top"),
      ("mr", "margin-right"),
      ("mb", "margin-bottom"),
      ("ml", "margin-left"),
      ("pt", "padding-top"),
      ("pr", "padding-right"),
      ("pb", "padding-bottom"),
      ("pl", "padding-left"),
      ("w", "width"),
      ("h", "height"),
      ("fz", "font-size"),
    ] {
    assert_eq(expand_css(key + "2"), Ok(property + ": 2px;"))
  }
  assert_eq(
    expand_css("m0+lh2+op25p+z0"),
    Ok("margin: 0;\nline-height: 2;\nopacity: 25%;\nz-index: 0;"),
  )
  assert_eq(
    expand_css("m1px2em3rem4vh+p1vw2%"),
    Ok("margin: 1px 2em 3rem 4vh;\npadding: 1vw 2%;"),
  )
  for
    (key, declaration) in [
      ("d:n", "display: none;"),
      ("d:b", "display: block;"),
      ("d:g", "display: grid;"),
      ("d:i", "display: inline;"),
      ("pos:a", "position: absolute;"),
      ("pos:r", "position: relative;"),
      ("pos:s", "position: static;"),
      ("pos:st", "position: sticky;"),
      ("m:a", "margin: auto;"),
    ] {
    assert_eq(expand_css(key), Ok(declaration))
  }
}

///|
test "CSS 颜色完整长度和非法数值" {
  for hex in ["abc", "abcd", "123456", "12345678"] {
    assert_eq(expand_css("c#" + hex), Ok("color: #" + hex + ";"))
  }
  for
    input in [
      "",
      "c",
      "c#",
      "c#12345",
      "c#1234567",
      "c#x",
      "m1bad",
      "m-",
      "m.5.2",
      "m1,2",
      "m1e!",
      "z1px",
      "h-1",
      "fz-1",
      "lh-1",
      "p1e-2r",
      "m+",
      "m1+",
      "9".repeat(8193),
      "m" + "9".repeat(400),
    ] {
    assert_true(expand_css(input) is Err(_), msg=input)
  }
}

///|
test "编号后的属性名忽略大小写合并且后值覆盖" {
  assert_eq(
    expand("div[data-$=x data-1=y]*2"),
    Ok("<div data-1=\"y\"></div><div data-2=\"x\" data-1=\"y\"></div>"),
  )
  assert_eq(
    expand("div[data-$=old DATA-1=new]*2"),
    Ok("<div data-1=\"new\"></div><div data-2=\"old\" DATA-1=\"new\"></div>"),
  )
  assert_eq(expand("div[data-$=old data-1]"), Ok("<div data-1></div>"))
  assert_eq(
    expand("div[data-1=old data-$=new]"),
    Ok("<div data-1=\"new\"></div>"),
  )
  assert_eq(expand("p[data-$=x$ data-1=y$]"), Ok("<p data-1=\"y1\"></p>"))
  // 同一原始名字的末次赋值可能跨过另一个编号属性，不能按首次位置判定优先级。
  assert_eq(
    expand("div[data-1=first data-$=middle DATA-1=last]*2"),
    Ok(
      "<div data-1=\"last\"></div><div data-1=\"last\" data-2=\"middle\"></div>",
    ),
  )
  assert_eq(
    expand("ul*2>li[data-$=first title=x][data-1=middle data-$=last$]"),
    Ok(
      "<ul><li data-1=\"last1\" title=\"x\"></li></ul><ul><li data-2=\"last2\" title=\"x\" data-1=\"middle\"></li></ul>",
    ),
  )
  assert_eq(expand("p[data-1 data-$=middle data-1]"), Ok("<p data-1></p>"))
  let snippets = [
    Snippet::new("box", "div", attributes=[("data-1", Some("default"))]),
  ]
  assert_eq(
    expand_with_options(
      "box[data-$=middle data-1=last]",
      Options::new(snippets~),
    ),
    Ok("<div data-1=\"last\"></div>"),
  )
  guard parse("div[data-1=first data-$=middle DATA-1=last]") is Ok(tree) else {
    fail("应当返回紧凑的属性列表")
  }
  assert_eq(tree[0].attributes, [
    ("data-1", Some("last")),
    ("data-$", Some("middle")),
  ])
}

///|
test "编号属性合并后光标只指向最终输出并保留转义" {
  let prefix = "<p>中😀</p><div data-1=\""
  for
    source in [
      "p{中😀}+div[data-$=old data-1='']", "p{中😀}+div[data-1=first data-$=old data-1='']",
    ] {
    guard expand_for_editor(source) is Ok(value) else {
      fail("属性合并应成功")
    }
    assert_eq(value.html, prefix + "\"></div>")
    assert_eq(value.tabstops, [prefix.length(), prefix.length() + 2])
  }
  let overwritten = expand_for_editor("div[data-$='' data-1=new]")
  guard overwritten is Ok(value) else { fail("覆盖空属性应成功") }
  assert_eq(value.html, "<div data-1=\"new\"></div>")
  assert_eq(value.tabstops, [value.html.length() - 6])
  assert_eq(
    expand("p[data-$=old data-1='新<&']"),
    Ok("<p data-1=\"新&lt;&amp;\"></p>"),
  )
}
