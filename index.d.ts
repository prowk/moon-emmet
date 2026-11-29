export interface ExpansionError { ok: false; error: string; offset: number }
export interface HtmlExpansion { ok: true; html: string }
export interface CssExpansion { ok: true; css: string }
export interface EditorExpansion extends HtmlExpansion { tabstops: number[] }
export type Result<T> = T | ExpansionError;

export interface Snippet {
  name: string;
  tag: string;
  /** null 表示布尔属性。 */
  attributes?: Readonly<Record<string, string | null>>;
  text?: string;
}
export interface HtmlOptions {
  pretty?: boolean;
  indent?: string;
  xhtml?: boolean;
  context?: string;
  snippets?: readonly Snippet[];
}
export type ExpandOptions = (HtmlOptions & { mode?: 'html' | 'editor' })
  | { mode: 'css' } | (HtmlOptions & { mode: 'wrap'; text: string });
export type SelectionOptions = (HtmlOptions & { mode?: 'html' | 'editor' }) | { mode: 'css' };
export type Expansion = HtmlExpansion | CssExpansion | EditorExpansion;
export type DocumentEdit = (HtmlExpansion | CssExpansion) & {
  text: string;
  insertion: string;
  /** 相对于替换后的整份文档的 UTF-16 索引。 */
  tabstops: number[];
  selectionStart: number;
  selectionEnd: number;
};

export function expandAbbreviation(source: string, options?: ExpandOptions): Result<Expansion>;
export function expandHtml(source: string, options?: HtmlOptions): Result<HtmlExpansion>;
export function expandCss(source: string): Result<CssExpansion>;
export function expandForEditor(source: string, options?: HtmlOptions): Result<EditorExpansion>;
export function wrapText(source: string, text: string, options?: HtmlOptions): Result<EditorExpansion>;
export function expandSelection(text: string, start: number, end: number, options?: SelectionOptions): Result<DocumentEdit>;
export function wrapSelection(text: string, start: number, end: number, abbreviation: string, options?: HtmlOptions): Result<DocumentEdit>;

/** 结构化编辑器接口，无需 Node 使用者依赖 DOM 类型库。 */
export interface TextEditor {
  value: string;
  selectionStart: number;
  selectionEnd: number;
  setRangeText(text: string, start: number, end: number, selectionMode: 'end'): void;
  setSelectionRange(start: number, end: number): void;
  focus(): void;
}
export function applyToTextarea(textarea: TextEditor, options?: SelectionOptions): Result<DocumentEdit>;
export function wrapInTextarea(textarea: TextEditor, abbreviation: string, options?: HtmlOptions): Result<DocumentEdit>;
