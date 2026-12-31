import { spawnSync } from 'node:child_process';

// 在正式检查和构建前拒绝低于最低版本的编译器，避免旧环境产生发布物。
const compiler = process.platform === 'win32' ? 'moonc.exe' : 'moonc';
const result = spawnSync(compiler, ['-v'], { encoding: 'utf8' });
if (result.error) throw result.error;
if (result.status !== 0) throw new Error(result.stderr || '无法读取 moonc 版本');
const version = result.stdout.trim();
const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([^+\s]+))?(?=[+\s]|$)/.exec(version);
const rc = /^rc\.?(\d+)$/.exec(match?.[4] ?? '');
const minimum = match && (Number(match[1]) > 1 || (Number(match[1]) === 1 &&
  (Number(match[2]) > 0 || Number(match[3]) > 0 || !match[4] || (rc && Number(rc[1]) >= 3))));
if (!minimum) throw new Error(`需要 moonc >= 1.0.0-rc3，当前为 ${version}`);
console.log(`MoonBit compiler: ${version}`);
