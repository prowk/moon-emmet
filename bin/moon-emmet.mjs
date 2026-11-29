#!/usr/bin/env node
import { readFile, stat } from 'node:fs/promises';
import { once } from 'node:events';
import { expandAbbreviation, wrapText } from '../index.mjs';

const LIMIT = 262144;
const fail = error => ({ ok: false, error, offset: 0 });
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const decode = bytes => new TextDecoder('utf-8', { fatal: true }).decode(bytes);
const help = `Moon Emmet v0.1.0 MVP（未发布）
用法: moon-emmet [选项] '缩写'
  --css | --editor       CSS 或 HTML 与光标模式
  --pretty --xhtml       HTML 输出格式
  --context TAG          编辑器父元素上下文
  --config FILE          UTF-8 JSON 默认配置，可包含 snippets
  --stdin                从标准输入读取缩写，或配合 --wrap 读取文本
  --wrap ABBREVIATION    用缩写包裹文本，位置参数或 stdin 提供文本
  --json                 成功结果也输出 JSON
  --jsonl                逐行读取 {id?,source,options?} 并输出结果
  --help                 显示帮助
退出码: 0 全部成功，1 展开或记录失败，2 参数或输入输出错误。
`;

async function write(value) {
  if (!process.stdout.write(value + '\n')) await once(process.stdout, 'drain');
}

async function stdinBytes() {
  let length = 0;
  const chunks = [];
  for await (const chunk of process.stdin) {
    length += chunk.length;
    if (length > LIMIT) throw new Error('stdin 超过 262144 字节');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function jsonLines(defaults) {
  let buffer = Buffer.alloc(0);
  async function record(bytes) {
    if (bytes.length > LIMIT) throw new Error('JSONL 单行超过 262144 字节');
    let id;
    let result;
    try {
      const value = JSON.parse(decode(bytes));
      if (!object(value)) throw new Error('JSONL 记录必须是对象');
      id = value.id;
      if (value.options !== undefined && !object(value.options)) throw new Error('options 必须是对象');
      result = expandAbbreviation(value.source, { ...defaults, ...value.options });
    } catch (error) {
      result = fail(error.message);
    }
    if (!result.ok) process.exitCode = 1;
    await write(JSON.stringify(id === undefined ? result : { id, ...result }));
  }
  for await (const chunk of process.stdin) {
    buffer = Buffer.concat([buffer, chunk]);
    let newline;
    while ((newline = buffer.indexOf(10)) !== -1) {
      await record(buffer.subarray(0, newline));
      buffer = buffer.subarray(newline + 1);
    }
    if (buffer.length > LIMIT) throw new Error('JSONL 单行超过 262144 字节');
  }
  if (buffer.length) await record(buffer);
}

async function main() {
  const args = process.argv.slice(2);
  const flags = {};
  let configFile, input, wrapper;
  let stdin = false, jsonl = false, json = false, css = false, editor = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const value = () => {
      if (i + 1 >= args.length) throw new Error(`${arg} 缺少参数`);
      return args[++i];
    };
    if (arg === '--help' || arg === '-h') { await write(help.trimEnd()); return; }
    else if (arg === '--css') { flags.mode = 'css'; css = true; }
    else if (arg === '--editor') { flags.mode = 'editor'; editor = true; }
    else if (arg === '--pretty') flags.pretty = true;
    else if (arg === '--xhtml') flags.xhtml = true;
    else if (arg === '--context') flags.context = value();
    else if (arg === '--config') configFile = value();
    else if (arg === '--wrap') wrapper = value();
    else if (arg === '--stdin') stdin = true;
    else if (arg === '--jsonl') jsonl = true;
    else if (arg === '--json') json = true;
    else if (arg === '--') {
      if (input !== undefined || args.length - i !== 2) throw new Error('-- 后应当只有一个位置参数');
      input = args[++i];
    } else if (arg.startsWith('-')) throw new Error('未知选项: ' + arg);
    else if (input !== undefined) throw new Error('只接受一个位置参数，请用引号包裹');
    else input = arg;
  }
  if (css && editor) throw new Error('--css 与 --editor 不能同时使用');
  if (css && (flags.pretty || flags.xhtml || flags.context !== undefined)) throw new Error('--css 不能与 HTML 输出选项组合');
  if (wrapper !== undefined && (css || editor)) throw new Error('--wrap 不能与 --css 或 --editor 组合');
  if (jsonl && (stdin || input !== undefined || wrapper !== undefined)) throw new Error('--jsonl 不能与位置参数、--stdin 或 --wrap 组合');
  let defaults = {};
  if (configFile !== undefined) {
    if ((await stat(configFile)).size > LIMIT) throw new Error('配置文件超过 262144 字节');
    defaults = JSON.parse(decode(await readFile(configFile)));
    if (!object(defaults)) throw new Error('配置文件必须包含 JSON 对象');
  }
  const options = { ...defaults, ...flags };
  if (jsonl) { await jsonLines(options); return; }
  if (stdin) {
    if (input !== undefined) throw new Error('--stdin 不能同时提供位置参数');
    input = decode(await stdinBytes());
    // shell 的单行缩写通常带一个行末换行；包裹模式保留原文的全部空白。
    if (wrapper === undefined) input = input.replace(/\r?\n$/, '');
  }
  if (input === undefined) throw new Error('缺少输入，使用 --help 查看用法');
  const result = wrapper === undefined ? expandAbbreviation(input, options) : wrapText(wrapper, input, options);
  if (!result.ok) process.exitCode = 1;
  await write(json || !result.ok || options.mode === 'editor'
    ? JSON.stringify(result) : result.html ?? result.css);
}

// 关闭下游管道属于常见脚本行为；其他 I/O 错误返回明确的非零退出码。
process.stdout.on('error', error => { process.exit(error.code === 'EPIPE' ? 0 : 2); });
try { await main(); } catch (error) {
  process.exitCode = 2;
  await write(JSON.stringify(fail(error.message)));
}
