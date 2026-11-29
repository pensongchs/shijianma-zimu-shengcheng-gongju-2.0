import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {frameRange} from './alignment.mjs';

export const resolveZipPython = () => {
  const candidates = process.platform === 'win32' ? [['py', '-3'], ['python'], ['python3']] : [['python3']];
  return candidates.find(([command, ...args]) => spawnSync(command, [
    ...args, '-c', 'import sys, zipfile, zlib; assert sys.version_info.major == 3',
  ], {stdio: 'ignore'}).status === 0);
};

export const writeSubtitleZip = (zipPath, files, [python, ...pythonArgs]) => {
  const stagingDir = fs.mkdtempSync(path.join(path.dirname(zipPath), '.subtitle-zip-'));
  const stagingZip = path.join(stagingDir, 'subtitles.zip');
  try {
    execFileSync(python, [...pythonArgs, '-c', `
import json
import sys
from zipfile import ZIP_DEFLATED, ZipFile

files = json.loads(sys.stdin.buffer.read())
with ZipFile(sys.argv[1], 'w', compression=ZIP_DEFLATED) as archive:
    for name, content in files:
        archive.writestr(name, content)
with ZipFile(sys.argv[1]) as archive:
    if archive.testzip() is not None:
        raise ValueError('字幕包完整性检查失败')
`, stagingZip], {input: JSON.stringify(files)});
    fs.renameSync(stagingZip, zipPath);
    return zipPath;
  } finally {
    fs.rmSync(stagingDir, {recursive: true, force: true});
  }
};

// Keep the Remotion Caption[] interface; finer spoken units live inside each sentence.
export const createVideoTimeline = ({captions, fineCaptions, report}) => {
  let cursor = 0;
  const videoCaptions = captions.map((caption, index) => {
    const tokens = [];
    while (cursor < fineCaptions.length && fineCaptions[cursor].startMs < caption.endMs) {
      const token = fineCaptions[cursor++];
      if (token.startMs < caption.startMs || token.endMs > caption.endMs) {
        throw new Error(`第 ${index + 1} 句的精细时间超出句子范围，停止交付。`);
      }
      tokens.push({...token, ...(report.fps ? {fps: report.fps, ...frameRange(token.startMs, token.endMs, report.fps)} : {})});
    }
    if (!tokens.length || tokens.map((t) => t.text).join('').trim() !== caption.text) {
      throw new Error(`第 ${index + 1} 句的正文与精细时间不一致，停止交付。`);
    }
    const frames = report.frames?.[index];
    return {...caption, ...(frames ? {
      fps: report.fps, startFrame: frames.startFrame, endFrame: frames.endFrame, durationInFrames: frames.durationInFrames,
    } : {}), tokens};
  });
  if (cursor !== fineCaptions.length) throw new Error('存在未归入句子的精细时间，停止交付。');
  return videoCaptions;
};
