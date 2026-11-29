import { spawnSync } from 'node:child_process';
import { mkdir, copyFile } from 'node:fs/promises';

// 独立 SDK 只包含编译后的核心，使用者无需安装 MoonBit 工具链。
const moon = process.platform === 'win32' ? 'moon.exe' : 'moon';
const result = spawnSync(moon, ['build', 'bridge', '--target', 'js', '--release'], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
await copyFile(new URL('../_build/js/release/build/bridge/bridge.js', import.meta.url),
  new URL('../dist/engine.js', import.meta.url));
