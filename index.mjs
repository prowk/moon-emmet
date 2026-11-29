import { expand as engineExpand } from './dist/engine.js';

const failure = message => ({ ok: false, error: message, offset: 0 });
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function run(source, options, mode, text) {
  if (typeof source !== 'string') return failure('缩写必须是字符串');
  if (!isObject(options)) return failure('配置必须是对象');
  try {
    const config = { ...options, mode: mode ?? options.mode ?? 'html' };
    if (mode === 'wrap') config.text = text;
    if (config.snippets !== undefined) {
      if (!Array.isArray(config.snippets)) return failure('snippets 必须是数组');
      config.snippets = config.snippets.map(snippet => {
        if (!isObject(snippet)) throw new TypeError('snippet 必须是对象');
        const result = { ...snippet };
        if (snippet.attributes !== undefined) {
          if (!isObject(snippet.attributes)) throw new TypeError('模板属性必须是名称到字符串或 null 的对象');
          result.attributes = Object.entries(snippet.attributes).map(([name, value]) => {
            if (value !== null && typeof value !== 'string') throw new TypeError('模板属性值必须是字符串或 null');
            return value === null ? { name } : { name, value };
          });
        }
        return result;
      });
    }
    return JSON.parse(engineExpand(source, JSON.stringify(config)));
  } catch (error) {
    return failure(error instanceof TypeError ? error.message : '配置无法序列化为 JSON');
  }
}

export const expandAbbreviation = (source, options = {}) => run(source, options);
export const expandHtml = (source, options = {}) => run(source, options, 'html');
export const expandCss = source => run(source, {}, 'css');
export const expandForEditor = (source, options = {}) => run(source, options, 'editor');
export const wrapText = (source, text, options = {}) => {
  if (typeof text !== 'string') return failure('待包裹文本必须是字符串');
  return run(source, options, 'wrap', text);
};

// JS 和 textarea 使用 UTF-16 索引，选区不能切开一个完整的代理对。
function validBoundary(text, index) {
  return Number.isInteger(index) && index >= 0 && index <= text.length && !(
    index > 0 && index < text.length &&
    text.charCodeAt(index - 1) >= 0xd800 && text.charCodeAt(index - 1) <= 0xdbff &&
    text.charCodeAt(index) >= 0xdc00 && text.charCodeAt(index) <= 0xdfff
  );
}

function edit(text, start, end, expand) {
  if (typeof text !== 'string' || !validBoundary(text, start) ||
      !validBoundary(text, end) || end < start) {
    return failure('选区必须是有效的 UTF-16 字符边界');
  }
  const result = expand(text.slice(start, end));
  if (!result.ok) return result;
  const insertion = result.html ?? result.css;
  const tabstops = (result.tabstops ?? []).map(index => start + index);
  const caret = tabstops[0] ?? start + insertion.length;
  return { ...result, text: text.slice(0, start) + insertion + text.slice(end), insertion,
    tabstops, selectionStart: caret, selectionEnd: caret };
}

export function expandSelection(text, start, end, options = {}) {
  if (!isObject(options)) return failure('配置必须是对象');
  return edit(text, start, end, source => run(source, { mode: 'editor', ...options }));
}

export function wrapSelection(text, start, end, abbreviation, options = {}) {
  return edit(text, start, end, selected => wrapText(abbreviation, selected, options));
}

// 错误时不修改编辑器；只有有效结果才执行替换和光标移动。
export function applyToTextarea(textarea, options = {}) {
  const { selectionStart: start, selectionEnd: end } = textarea;
  const result = expandSelection(textarea.value, start, end, options);
  return applyResult(textarea, start, end, result);
}

export function wrapInTextarea(textarea, abbreviation, options = {}) {
  const { selectionStart: start, selectionEnd: end } = textarea;
  const result = wrapSelection(textarea.value, start, end, abbreviation, options);
  return applyResult(textarea, start, end, result);
}

function applyResult(textarea, start, end, result) {
  if (result.ok) {
    textarea.setRangeText(result.insertion, start, end, 'end');
    textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
    textarea.focus();
  }
  return result;
}
