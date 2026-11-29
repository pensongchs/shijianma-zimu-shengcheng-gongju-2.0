---
name: generate-timestamped-subtitles
description: Generate or read a Chinese timecoded subtitle ZIP for video editing. The ZIP contains an SRT, a Remotion caption timeline, and source alignment metadata with the full duration and frame positions. Use for subtitle extraction, reading a timestamped subtitle bundle, or matching video animation to recorded speech.
---

# 时间码字幕生成工具3.0

默认交付 `{当期中文主题}_时间码字幕包.zip`。包内有句级 SRT、带词元和绝对起止帧的 Remotion `Caption[]` JSON，以及含完整时长、目标帧率、总帧数、停顿与复核位置的对齐信息。

## 执行

1. 优先复用用户当前项目的同版本字幕工具及其现有模型。没有现有入口时，从本 Skill 的 `scripts/doctor.mjs` 检查 Node.js、Python 3、音视频工具和现有模型。缺失项按检查结果报告，不把目录存在当成可用。
2. 完整环境可直接运行，不安装、不重复下载：

   ```bash
   node "<本 Skill 目录>/scripts/run.mjs" "<音频或视频完整路径>" "当期中文主题" "可选输出目录" [--fps 30]
   ```

   输出目录可省略，默认位于输入文件旁的 `字幕文件/`。仅当输入文件名本身就是当期中文主题时，才可省略主题参数；英文名或随机编号的输入必须传入中文主题。视频用于原画面替换时默认沿用可确认的源帧率；用户已有目标工程帧率时用 `--fps` 明确指定，可填写 `30000/1001`。纯音频和可变帧率源默认目标 30fps，并在对齐信息记录。
3. 环境缺失时先核对现有程序和模型，按 README 的环境变量引用实际位置。确需安装时读取 `scripts/runtime-package.json`；`setup.mjs --model-path "<已有模型>"` 可复用模型。需下载模型或系统安装且尚无授权时，说明用途、来源、缓存位置和体积后再询问。模型约 466MB，完整运行环境通常需 0.7–1GB 以上；只在用户授权时加 `--download-model` 或 `--install-system-deps`。
4. 等待退出，直接用 Python 3 标准库 `zipfile` 回读包内文件。核对 SRT 与 Caption JSON 的句数、正文、顺序、起止一致，词元拼接与句子一致，区间在句内、不重叠、不越源时长；核对对齐信息中的完整时长和总帧数。
5. 核对明显同音字、姓名和专业词，修改时同步 SRT、JSON 正文与词元。仅改文字时保持时间和帧数。无法从原音频或用户文案确定的词不要编造。
6. 交付 ZIP 的绝对路径，简要说明源时长与帧率。

## 字幕包

ZIP 内三份文件放在根目录，文件名固定。

- `自动时间码字幕.srt`：剪映可导入的句级字幕。
- `自动动效时间轴.json`：Remotion `Caption[]`，含句子、词元及绝对起止帧。
- `视频对齐信息.json`：完整时长、帧率、总帧数、停顿间隙及复核位置。

收到字幕包时，直接用 Python 3 标准库 `zipfile` 读取包内所需文件，不要求用户手动解压。做整片先读视频对齐信息，再读动效时间轴。剪映用的 SRT 可从包内取出。

压缩包名优先沿用当期已确认的标题或期名，否则从文案概括中文主题。仅当输入文件名就是当期中文主题时可省略主题参数。同一期修改更新同名字幕包。

只有媒体且无法提前确定主题时，将“本期文案”和系统临时输出目录作为第二、第三个位置参数，生成临时 ZIP。读取包内 SRT 后确定中文主题，只改 ZIP 文件名并归档到用户当前项目的 `outputs/字幕文件/`，没有项目目录时归档到输入文件旁的 `字幕文件/`。清理临时输出。包内文件名保持固定。

## 下游视频必须遵守

- 完整视频长度取 `视频对齐信息.json` 的 `composition.fps` 与 `composition.durationInFrames`。字幕末尾不等于视频结尾；不得拉长字幕来凑总时长。
- 所有时间以原文件播放起点为零。字幕、动效直接放到绝对起止位置，保留开头、句间、尾部静音与原时间戳间隙。不能把各段时长相加后连续拼接。
- 独立片段的所有时间统一减去同一个已确认片段起点。结束帧为不包含该帧的边界。各段绝对帧分别取整，不累计取整后的段时长。
- 关键词用 `tokens.startMs` 或 `tokens.startFrame`；`timestampMs` 只是单个对齐点。不要按字数均分时间。
- 当前 Whisper.cpp DTW 网格为 20ms，自动词元仍是估计。正式使用前核对原视频开头、中间、结尾及 `alignment.review` 标记；没有听音或人工参照时，不声称逐帧准确或音画同步已验收。
- 可变帧率源按播放时间对应固定帧率目标，不保证源视频逐帧一一对应；输出帧率必须与实际制作工程一致。

## 实现与检查

`pipeline.mjs` 保留完整时间线，以静音为可选切点进行短段识别，再还原绝对时间；`media-clock.mjs` 负责源视频时钟和帧率，`alignment.mjs` 还原完整中文词元并估计边界，`delivery.mjs` 输出兼容数组和字幕 ZIP。

输入只读，模型只引用已有路径。临时 WAV、原始识别 JSON 与日志在系统临时目录内创建并自动清理。程序、模型、运行包和用户媒体不纳入公开仓库。

改动后运行 `node --test "<Skill目录>/scripts/alignment.test.mjs" "<Skill目录>/scripts/media-clock.test.mjs"`，并用真实媒体验证。安装说明、配置参数与时间线字段见 [README.md](README.md)。
