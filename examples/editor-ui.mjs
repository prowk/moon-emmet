import { expandAbbreviation, applyToTextarea, wrapInTextarea } from '../index.mjs';

const element = id => document.getElementById(id);
const area = element('document');
let stops = [];
let stopIndex = 0;
let previousValue = area.value;
const options = () => element('mode').value === 'css'
  ? { mode: 'css' } : { mode: 'editor', pretty: element('pretty').checked, context: element('context').value };
function syncNext() { element('next').disabled = stopIndex + 1 >= stops.length; }
function show(result) {
  element('output').textContent = result.ok ? result.html ?? result.css : '';
  element('status').textContent = result.ok
    ? `完成。占位位置（UTF-16）：${(result.tabstops ?? []).join(', ') || '无'}`
    : `错误：${result.error}（缩写字符位置 ${result.offset}）`;
}
function preview() {
  show(expandAbbreviation(element('source').value, options()));
}
element('preview').addEventListener('click', preview);
function replace(wrap = false) {
  const config = options();
  if (wrap && config.mode === 'css') return;
  const result = wrap ? wrapInTextarea(area, element('source').value,
    { pretty: config.pretty, context: config.context }) : applyToTextarea(area, config);
  show(result);
  stops = result.ok ? result.tabstops : [];
  stopIndex = 0;
  previousValue = area.value;
  syncNext();
}
element('replace').addEventListener('click', () => replace());
element('wrap').addEventListener('click', () => replace(true));
function moveStop(direction) {
  const target = stopIndex + direction;
  if (target < 0 || target >= stops.length) return false;
  stopIndex = target;
  area.focus();
  area.setSelectionRange(stops[stopIndex], stops[stopIndex]);
  syncNext();
  element('status').textContent = `当前占位 ${stopIndex + 1}/${stops.length}（UTF-16）：${stops.join(', ')}`;
  return true;
}
element('next').addEventListener('click', () => moveStop(1));
area.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault(); replace();
  } else if (event.altKey && event.key === 'Enter' && element('mode').value !== 'css') {
    event.preventDefault(); replace(true);
  } else if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && moveStop(event.shiftKey ? -1 : 1)) {
    event.preventDefault();
  }
});
// 输入、粘贴、撤销或组合输入后，根据实际文本差异平移占位，避免旧偏移失效。
area.addEventListener('input', () => {
  const value = area.value;
  let start = 0;
  while (start < previousValue.length && start < value.length && previousValue[start] === value[start]) start++;
  let suffix = 0;
  while (suffix < previousValue.length - start && suffix < value.length - start &&
    previousValue[previousValue.length - 1 - suffix] === value[value.length - 1 - suffix]) suffix++;
  const end = previousValue.length - suffix;
  const insertedEnd = value.length - suffix;
  const delta = value.length - previousValue.length;
  const shift = point => point < start ? point : point > end ? point + delta : insertedEnd;
  const current = stops.length ? shift(stops[stopIndex]) : undefined;
  stops = [...new Set(stops.map(shift))];
  stopIndex = current === undefined ? 0 : stops.indexOf(current);
  previousValue = value;
  syncNext();
  if (stops.length) element('status').textContent = `编辑已更新。占位位置（UTF-16）：${stops.join(', ')}`;
});
element('mode').addEventListener('change', () => {
  const css = element('mode').value === 'css';
  element('pretty').disabled = css;
  element('context').disabled = css;
  element('wrap').disabled = css;
  preview();
});
area.setSelectionRange(area.value.indexOf('a['), area.value.indexOf('\n结束'));
preview();
