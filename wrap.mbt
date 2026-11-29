///|
/// 将已有文本放入最后一个叶节点；文本只转义，不执行其中的编号或缩写。
fn attach_text(nodes : Array[Element], text : String) -> Bool {
  if nodes.length() == 0 {
    return false
  }
  let last = nodes[nodes.length() - 1]
  if last.children.length() > 0 {
    return attach_text(last.children, text)
  }
  if last.is_text || (last.tag != "" && !is_void(last.tag)) {
    last.literal_text = text
    true
  } else {
    false
  }
}

///|
pub fn wrap(
  abbreviation : String,
  text : String,
  options? : Options,
) -> Result[String, ExpansionError] {
  match
    render_expansion(
      abbreviation,
      options.unwrap_or(Options::new()),
      false,
      wrap_text=text,
    ) {
    Ok(value) => Ok(value.html)
    Err(e) => Err(e)
  }
}

///|
pub fn wrap_for_editor(
  abbreviation : String,
  text : String,
  options? : Options,
) -> Result[Expansion, ExpansionError] {
  render_expansion(
    abbreviation,
    options.unwrap_or(Options::new()),
    true,
    wrap_text=text,
  )
}
