import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// 直接执行两种后端产物，验证各自的参数偏移、退出码与标准输出协议。
const hosts = [
  { name: 'JS', command: process.execPath, executable: '_build/js/release/build/cmd/emmet/emmet.js' },
  { name: 'Wasm-GC', command: process.platform === 'win32' ? 'moonrun.exe' : 'moonrun',
    executable: '_build/wasm-gc/release/build/cmd/emmet/emmet.wasm' },
];
for (const { name, command, executable } of hosts) {
  function run(args, status) {
    // 分隔运行器与程序参数，防止 --help 被 moonrun 自身截获。
    const forwarded = name === 'Wasm-GC' ? [executable, '--', ...args] : [executable, ...args];
    const result = spawnSync(command, forwarded, { encoding: 'utf8' });
    if (result.error) throw result.error;
    assert.equal(result.status, status, `${name}: ${result.stderr || result.stdout}`);
    assert.equal(result.stderr, '', `${name}: 协议不应向 stderr 输出内容`);
    return result.stdout.trim();
  }
  assert.equal(run(['p'], 0), '<p></p>');
  assert.deepEqual(JSON.parse(run(['--json', 'p{中文😀}'], 0)), { ok: true, html: '<p>中文😀</p>' });
  assert.equal(JSON.parse(run(['--css', '--json', 'm10-20+c#fff'], 0)).css, 'margin: 10px 20px;\ncolor: #fff;');
  assert.deepEqual(JSON.parse(run(['--editor', 'p{中😀}+a[href=""]'], 0)).tabstops, [19, 21]);
  assert.equal(run(['--xhtml', 'br'], 0), '<br />');
  assert.equal(run(['--pretty', 'ul>li*2'], 0), '<ul>\n  <li></li>\n  <li></li>\n</ul>');
  assert.equal(run(['div[data-$=x data-1=y]*2'], 0), '<div data-1="y"></div><div data-2="x" data-1="y"></div>');
  for (const args of [[], ['--unknown'], ['div', 'p'], ['--css', '--pretty', 'm1'],
    ['--css', '--editor', 'm1'], ['--css', '--xhtml', 'm1']]) {
    const result = JSON.parse(run(args, 2));
    assert.equal(result.ok, false);
    assert.equal(result.offset, 0);
    assert.equal(typeof result.error, 'string');
  }
  assert.deepEqual(JSON.parse(run(['--css', 'm10+p-2'], 1)),
    { ok: false, error: '该 CSS 属性不接受负值', offset: 5 });
  assert.equal(JSON.parse(run(['div>'], 1)).offset, 4);
  assert.equal(JSON.parse(run(['p{😀}+'], 1)).offset, 5);
  assert.match(run(['--help'], 0), /用法/);
  console.log(`${name} CLI 输出、错误位置与退出码验证通过`);
}
