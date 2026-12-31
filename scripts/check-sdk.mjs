import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { expandHtml, expandCss, expandForEditor, wrapText, wrapSelection,
  expandSelection, expandAbbreviation } from '../index.mjs';

// 覆盖实际集成约定：对象配置、纯文本包裹、选区偏移及失败时无替换结果。
assert.equal(expandHtml('box', { snippets: [{ name: 'box', tag: 'section', attributes: { class: 'card', hidden: null } }] }).html,
  '<section class="card" hidden></section>');
assert.equal(expandForEditor('.row', { context: 'tr' }).html, '<td class="row"></td>');
assert.deepEqual(expandForEditor("div[data-1=first data-$=middle DATA-1='']"),
  { ok: true, html: '<div data-1=""></div>', tabstops: [13, 15] });
assert.equal(wrapText('p', '价格 $5 < 10').html, '<p>价格 $5 &lt; 10</p>');
const wrapped = wrapSelection('中😀正文结尾', 3, 5, 'a');
assert.equal(wrapped.text, '中😀<a href="">正文</a>结尾');
assert.deepEqual(wrapped.tabstops, [12]);
assert.equal(expandSelection('😀p', 1, 3).ok, false);
assert.equal(expandCss('m1-2').css, 'margin: 1px 2px;');
for (const result of [expandHtml(null), expandHtml('div', null),
  expandHtml('x', { snippets: [{ name: 'x', tag: 'p', attributes: { hidden: true } }] }),
  expandAbbreviation('p', { mode: 'wrap' }), wrapText('img', 'text'),
  expandHtml('p', { pretty: 42 }), expandAbbreviation('x', { mode: 'css', context: 'ul' })]) {
  assert.equal(result.ok, false);
}
const circular = {}; circular.self = circular;
assert.equal(expandHtml('p', circular).ok, false);

function cli(args, input, status) {
  const result = spawnSync(process.execPath, ['bin/moon-emmet.mjs', ...args], { input, encoding: 'utf8' });
  if (result.error) throw result.error;
  assert.equal(result.status, status, result.stderr || result.stdout);
  return result.stdout.trimEnd();
}
assert.equal(cli(['--stdin', '--context', 'ul'], '.item\r\n', 0), '<li class="item"></li>');
assert.equal(cli(['--wrap', 'p', '--stdin'], '字$\n', 0), '<p>字$\n</p>');
assert.equal(JSON.parse(cli(['--editor', 'a'], undefined, 0)).ok, true);
assert.equal(JSON.parse(cli(['--css', '--pretty', 'm1'], undefined, 2)).ok, false);
const input = ['{"id":1,"source":"m1","options":{"mode":"css"}}', 'invalid',
  '{"id":"last","source":".item","options":{"mode":"editor","context":"ul"}}'].join('\r\n');
const records = cli(['--jsonl'], input, 1).split('\n').map(line => JSON.parse(line));
assert.equal(records.length, 3);
assert.equal(records[0].css, 'margin: 1px;');
assert.equal(records[1].ok, false);
assert.equal(records[2].id, 'last');
assert.equal(records[2].html, '<li class="item"></li>');
const configDir = mkdtempSync('_build/sdk-config-');
writeFileSync(`${configDir}/options.json`, JSON.stringify({ snippets: [{ name: 'box', tag: 'article' }] }), 'utf8');
assert.equal(cli(['--config', `${configDir}/options.json`, 'box'], undefined, 0), '<article></article>');
for (const args of [[], ['--config'], ['--unknown'], ['--css', '--editor', 'p'],
  ['--stdin', 'p'], ['--jsonl', 'p'], ['--wrap', 'p', '--css', 'text']]) {
  assert.equal(JSON.parse(cli(args, '', 2)).ok, false);
}
assert.equal(JSON.parse(cli(['--stdin'], Buffer.from([255]), 2)).ok, false);
assert.equal(JSON.parse(cli(['--jsonl'], 'x'.repeat(262145), 2)).ok, false);
writeFileSync(`${configDir}/bad.json`, '[]', 'utf8');
assert.equal(JSON.parse(cli(['--config', `${configDir}/bad.json`, 'p'], undefined, 2)).ok, false);
const invalidRecords = cli(['--jsonl'], '{"id":0,"source":1}\n{"source":"p","options":[]}', 1).split('\n').map(JSON.parse);
assert.equal(invalidRecords.length, 2);
assert.equal(invalidRecords[0].id, 0);
assert.equal(invalidRecords[1].ok, false);
let nested = {};
for (let i = 0; i < 129; i++) nested = { nested };
assert.equal(expandHtml('p', nested).ok, false);
assert.equal(expandHtml('p', { snippets: [{ name: 'x', tag: 'p', text: '"' + '{'.repeat(1000) }] }).ok, true);

// 用真正的外部 TypeScript 消费者验证公开类型和错误分支收窄。
const types = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '--strict',
  '--module', 'nodenext', '--target', 'es2022', '--lib', 'es2022', 'scripts/sdk-consumer.mts'], { stdio: 'inherit' });
if (types.error) throw types.error;
assert.equal(types.status, 0);
console.log('公共 SDK、类型声明、stdin/JSONL 与配置文件验证通过');
