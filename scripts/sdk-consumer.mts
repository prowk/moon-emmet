import { expandForEditor, expandCss, wrapSelection, type HtmlOptions } from '@prowk/moon-emmet';

const options: HtmlOptions = { context: 'ul', snippets: [{ name: 'box', tag: 'article', attributes: { hidden: null } }] };
const result = expandForEditor('.item', options);
if (result.ok) {
  const html: string = result.html;
  const positions: number[] = result.tabstops;
  void html; void positions;
} else {
  const offset: number = result.offset;
  void offset;
}
const css = expandCss('m10');
if (css.ok) { const text: string = css.css; void text; }
const edit = wrapSelection('正文', 0, 2, 'p');
if (edit.ok) { const start: number = edit.selectionStart; void start; }
// @ts-expect-error 类型声明必须阻止错误的配置类型。
expandForEditor('p', { pretty: 'yes' });
// @ts-expect-error CSS 入口不接受 HTML 配置。
expandCss('m1', { pretty: true });
