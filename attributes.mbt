///|
fn has_numbered_key(attrs : Array[(String, String?)]) -> Bool {
  attrs.any(attr => attr.0.contains("$"))
}

///|
/// 按声明顺序合并当前轮次的属性，保留首次出现的位置，只渲染最终生效的值。
fn resolve_attributes(
  attrs : Array[(String, String?)],
  index : Int32,
  total : Int32,
) -> Result[Array[(String, String?)], ExpansionError] {
  if !has_numbered_key(attrs) {
    return Ok(attrs)
  }
  let merged = []
  for (key, value) in attrs {
    match numbered(key, index, total) {
      Ok(name) => set_attribute(merged, name, value)
      Err(e) => return Err(e)
    }
  }
  Ok(merged)
}

///|
/// HTML 属性保留首次出现的位置，后续显式值覆盖旧值；class 合并去重。
fn set_attribute(
  attrs : Array[(String, String?)],
  key : String,
  value : String?,
) -> Unit {
  for i in 0..<attrs.length() {
    let (old_key, old_value) = attrs[i]
    if old_key.to_lower() == key.to_lower() {
      if key.to_lower() == "class" {
        let classes : Array[String] = []
        let mut part = ""
        for c in old_value.unwrap_or("") + " " + value.unwrap_or("") + " " {
          if c == ' ' || c == '\t' || c == '\n' || c == '\r' || c.to_int() == 12 {
            if part != "" && !classes.contains(part) {
              classes.push(part)
            }
            part = ""
          } else {
            part += c.to_string()
          }
        }
        attrs[i] = (old_key, Some(classes.join(" ")))
      } else {
        attrs[i] = (old_key, value)
      }
      return
    }
  }
  attrs.push((key, value))
}

///|
fn default_attributes(tag : String) -> Array[(String, String?)] {
  match tag.to_lower() {
    "a" => [("href", Some(""))]
    "img" => [("src", Some("")), ("alt", Some(""))]
    "input" => [("type", Some("text"))]
    "form" => [("action", Some(""))]
    _ => []
  }
}
