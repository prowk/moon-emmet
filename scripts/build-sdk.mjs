import { spawnSync } from 'node:child_process';
import './check-toolchain.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

// 独立 SDK 只包含编译后的核心，使用者无需安装 MoonBit 工具链。
const moon = process.platform === 'win32' ? 'moon.exe' : 'moon';
const result = spawnSync(moon, ['build', 'bridge', '--target', 'js', '--release'], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
const compiled = await readFile(new URL('../_build/js/release/build/bridge/bridge.js', import.meta.url), 'utf8');
await writeFile(new URL('../dist/engine.js', import.meta.url),
  '/*! Includes MoonBit core (Apache-2.0). See THIRD_PARTY_NOTICES.md and licenses/. */\n' + compiled, 'utf8');
