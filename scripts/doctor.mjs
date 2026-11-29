import os from 'node:os';
import {resolveZipPython} from './delivery.mjs';
import {
  minimumNodeMajor,
  modelName,
  modelPath,
  nodeMajor,
  readRuntimeStatus,
  runtimeDir,
} from './runtime.mjs';

console.log(`系统：${process.platform} ${os.arch()}`);
console.log(`Node.js：${process.version} (${process.execPath})`);
console.log(`运行环境：${runtimeDir}`);
console.log(`默认模型：${modelName}`);
console.log(`模型文件：${modelPath}`);

if (nodeMajor() < minimumNodeMajor) {
  console.error(`Node.js 版本过低，需要 ${minimumNodeMajor} 或更高版本。`);
  process.exit(2);
}

const status = readRuntimeStatus();
const python = resolveZipPython();
if (!status.ready || !python) {
  console.error('运行环境尚未完整安装：');
  for (const item of status.missing) console.error(`- ${item}`);
  if (!python) console.error('- Python 3（字幕 ZIP 需要标准库 zipfile 和 zlib）');
  process.exit(2);
}

console.log(`ffmpeg：${status.ffmpegPath}；ffprobe：${status.ffprobePath}`);
console.log(`字幕 ZIP：${python.join(' ')}`);
console.log('运行环境检查通过');
