import { spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir, copyFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
function run(command, args, capture = false) {
  const result = spawnSync(command, args, { encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || `${command} 检查失败`);
  return result.stdout?.trim() ?? '';
}
function clean() {
  if (run('git', ['status', '--porcelain'], true)) throw new Error('请先提交项目改动，再生成与提交对应的发行文件');
}
clean();
run(process.execPath, ['scripts/check.mjs']);
const moon = process.platform === 'win32' ? 'moon.exe' : 'moon';
const compiler = process.platform === 'win32' ? 'moonc.exe' : 'moonc';
const coverage = run(moon, ['coverage', 'analyze', '-p', 'prowk/moon-emmet', '--', '-f', 'summary'], true);
console.log(coverage);
const points = /Total:\s*(\d+)\/(\d+)/.exec(coverage);
if (!points || Number(points[2]) === 0) throw new Error('未生成有效的核心覆盖报告');
run(process.platform === 'win32' ? 'python.exe' : 'python3', ['scripts/check-package.py']);
clean();
const version = JSON.parse(await readFile('package.json', 'utf8')).version;
const manifest = await readFile('moon.mod', 'utf8');
if (!manifest.includes(`version = "${version}"`)) throw new Error('MoonBit 与 SDK 版本不一致');
const destination = `_build/release/v${version}`;
await mkdir(destination, { recursive: true });
const artifacts = [];
for (const suffix of ['zip', 'tgz']) {
  const name = `prowk-moon-emmet-${version}.${suffix}`;
  await copyFile(`_build/publish/${name}`, `${destination}/${name}`);
  const bytes = await readFile(`${destination}/${name}`);
  artifacts.push({ name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
}
let count = 0;
for (const name of (await readdir('.')).filter(name => name.endsWith('_wbtest.mbt'))) {
  count += (await readFile(name, 'utf8')).match(/^test\s/gm)?.length ?? 0;
}
const verification = {
  version, commit: run('git', ['rev-parse', 'HEAD'], true),
  compiler: run(compiler, ['-v'], true),
  toolchain: JSON.parse(await readFile('toolchain.json', 'utf8')),
  targets: ['wasm-gc', 'js'], core_test_cases_per_backend: count,
  core_coverage_points: { covered: Number(points[1]), total: Number(points[2]) },
  checks: ['format', 'check-deny-warn', 'core-tests-two-backends', 'CLI', 'SDK', 'TypeScript',
    'upstream-comparison', 'MoonBit-package-consumer', 'SDK-package-consumer', 'license-files'],
  artifacts,
};
const verificationBytes = JSON.stringify(verification, null, 2) + '\n';
await writeFile(`${destination}/verification.json`, verificationBytes, 'utf8');
await writeFile(`${destination}/SHA256SUMS`, [...artifacts.map(item => `${item.sha256}  ${item.name}`),
  `${createHash('sha256').update(verificationBytes).digest('hex')}  verification.json`].join('\n') + '\n', 'utf8');
console.log(`发行文件已验证并生成：${destination}（未执行上传或发布）`);
