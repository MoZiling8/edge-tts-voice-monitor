# 语音与 WhaleLife 守护

## 2027.1.1.3 莉莉三级语音

启用本机 Breeze 配置和 Edge 优先，并另备本地运行资源后，默认先用 Edge 晓晓。短句最多等待 6 秒，合成失败按需启动 ZipVoice，内存不足、CPU 持续繁忙、并发占用或推理失败时尝试绿豆。每次新请求重新尝试 Edge。ZipVoice 出错后退避 30 秒，空闲 90 秒退出。指定本地或指定 Breeze 音色仍走原本地路径。发送失败不换引擎重发。自查区分进程、文件状态与试播结果。

[下载八模块合集](https://github.com/MoZiling8/whalelife-monitor/raw/zip/dist-whalelife-suite.zip)。语音包配套更新核心包后重启鲸鱼。未安装本地资源时继续使用原备用路径。

### 可选的本地运行资源

仅使用自己有权使用且信任的本地资源。包内不附模型权重、参考音、第三方运行库或个人配置。Windows 上需要 Python 3.13、NumPy、FFmpeg 和 Node 24。先应用语音补丁。准备一个资源目录，包含以下内容。

- sh1/sherpa_onnx 目录，使用匹配 Python 架构的 sherpa-onnx 1.13.8。
- sherpa-onnx-zipvoice-distill-int8-zh-en-emilia 目录，含 encoder.int8.onnx、decoder.int8.onnx、lexicon.txt、tokens.txt 和 espeak-ng-data。另在资源目录根部放 vocos_24khz.onnx。
- tune1/b.wav 使用 24 kHz 单声道 PCM16，参考台词为「要不要一起去散散步？」。tune1/lily.mjs 可使用随包的 lily.mjs。tune1/web 下需要绿豆的 js/engine.js、g2p.wasm、lvdou.wasm、models/g2p.zg2u 和 models/lvdou.lvd。

运行 `./install-lily.ps1 -Root D:\whalelife -Lab 资源目录`。安装器不覆盖已有资源。重启鲸鱼后，在鲸鱼根目录运行 `node 补丁目录/test-lily.mjs --idle` 交叉测试，投递使用模拟回执。停用三级模式可将 plugins/voice/data/lily/runtime.json 重命名为 runtime.disabled 后重启。资源独立保存，卸载补丁不会删除它们。


## 2026.12.27.10 QQ 语音投递修复

推荐同时更新核心和语音包，或使用八模块合集。定时、等待与群聊转发指令不会触发私聊即时朗读。需要本地合成时请单独发送「给我发条语音说“你好”，只在本地合成」。语音工具对同一消息的相同内容去重，只有确认送达才静默。成功投递后清理七天前自动生成的 QQ 语音缓存。安装器保留已识别的定制守护脚本，其他未知版本仍会中止。

语音包和合集提供可选的 edge-loopback.py。仅适用于不需要局域网访问的 gevent 版本。运行 python edge-loopback.py 路径/app/server.py 预检，追加 --apply 备份并修改，空闲时重启该服务。还原可使用同目录 server.py.before-loopback。接口限本机不等于离线合成，默认 Edge 仍联网。

## 2026.12.27.9 Edge 晓晓优先与本机语音接管

请一同更新 core-image-routing 和 edge-tts-voice-monitor，或使用八模块合集，更新后重启鲸鱼。

- 在语音设置中选择本机 Breeze，保留本机音色和自动启动，勾选「优先使用 Edge 晓晓」并保存。公开包不会修改私人配置，未开启时沿用原路线。
- 开启后，默认朗读文本将通过本机 127.0.0.1:5050 的 openai-edge-tts 接口交给微软联网合成。请勿用联网语音朗读敏感资料。单次指定本机请用「用本地给我发语音说“你好”」。关闭选项可以恢复原设置。
- Edge 不可达、HTTP 错误、超时或音频无效时仅尝试一次本地合成，下条重新优先 Edge。取消、播放失败或投递失败均不会触发再次合成。指定本机音色及本机试听仍走本地。
- 测试连接只验证接口可达性，自查分别报告主接口与备用语音状态。

## 2026.12.27.8 QQ 私聊语音

请同时安装 core-image-routing、edge-tts-voice-monitor 或直接安装八模块合集，然后重启鲸鱼。

- 给我发语音说“你好” 使用当前配置的音色，保留工具权限和私聊白名单。只有明确的本人私聊指令支持直接合成。
- 用 Edge 给我发语音说“你好” 使用晓晓。需自行安装本机 openai-edge-tts，监听 127.0.0.1 的 5050 端口。引号内文字会经本机接口发往微软联网合成，请勿输入敏感内容。不会自动把 Breeze 请求转给 Edge。
- 普通单条语音私聊核对会话、收件人和语音送达凭据，确认成功后不再附加说明。文字混合要求和提醒仍走常规流程。新请求使用来信标识区分相同内容。
- 本地模型仍按需加载，程序摘要校验可与资源等待并行。回执增加各阶段耗时（毫秒）。

## 2026.12.27.7 语音按需启动与自查

本机 Breeze 在首次合成时启动。已验证的 Windows Vulkan 0.1.7 构建按文件摘要启用 --no-warmup，其他版本保留原参数。并发请求共用启动过程，状态查询不会启动引擎。待机表示本机自动启动已开启、程序和模型文件存在且端口拒绝连接，不保证合成成功。缺少文件或启动失败单独提示。语音补丁适配 voice 0.15.0，更新后重启鲸鱼。建议配套更新 core-image-routing 获取 QQ 自查汇总。

## 2026.12.20.9 Ollama 安装与恢复

启用 Ollama 和共享守护后，WhaleLifeWatch 巡检时启动一个隐藏的 PowerShell 进程，每 1.5 秒检查一次。同一会话只保留一个观察进程，不新增计划任务。关闭共享守护、暂停 Ollama 或卸载后，观察进程自行退出。

- 识别当前会话 %LOCALAPPDATA%\Ollama 下的 OllamaSetup.exe。自动更新需要与启动时间匹配的 upgrade.log。手动覆盖安装还可通过安装器派生的临时向导识别，包括 Windows 短路径。仅有缓存或旧日志不会触发。其他路径的安装包请先手动暂停保活。
- 打开向导即暂停拉起。仅在确认保活服务早于安装器启动，进程身份、回环监听和接口均匹配，且无推理锁占用、已加载模型、活动连接或计算子进程时，才结束旧服务。长连接或模型常驻可能需要手动释放。
- 安装器退出、日志确认安装成功且无需重启，或手动向导启动安装后的桌面端时，等待 3 秒再复查。按安装器 PID 与创建时间记录收尾阶段，保护新启动的服务。端口短时冲突时有限重试，保留原签名校验和每小时启动限制。手动暂停优先。
- 仅在本次更新已由守护释放旧服务、安装器拉起的已签名桌面端在启动后 240 秒内出现至少 5 次近期启动失败、模型 blobs 目录不可访问，且守护的新服务健康、没有加载模型、所有已建立连接均来自该桌面端自身时，守护才会结束这个反复重试的桌面进程。安装期间请勿在自动弹出的窗口编辑内容。不会结束独立启动的桌面端。
- 仅在上述异常恢复后，若同一签名有效的临时安装进程没有主窗口、子进程，且连续 90 秒 CPU 和读写计数不变，守护会再次核对进程身份及新服务健康状态，结束该临时进程，使残留的启动器退出。监测最多持续 5 分钟。可在 logs/ollama-watch.log 查看恢复记录。

## 2026.12.20.7 本地推理内存保护

针对内存不超过 24 GiB 的 Windows 电脑。建议同时更新 vision-plugin、studio-image、edge-tts-voice-monitor、whalelife-monitor 或使用八模块合集。更新后重载视觉、画室和语音插件，并重启显卡闲置守护。无需新计划任务。

- 同一 Windows 会话内，本地 Ollama 的 qwen3.5:2b / 4b 识图、画室回环 ComfyUI 绘图和回环 Breeze 常规语音合成使用同一互斥锁。排队最多 60 秒，等待计入调用超时。独立客户端和其他工作流不受该锁约束。
- 通过系统 PowerShell 检查 Windows 剩余提交额度。4B、2B、语音冷启动分别预留 7168、5120、5632 MiB，检测到已有对应服务进程时预留 2048 MiB。进程检测只是估计。余量不足最多再等 16 秒，仍不足则返回提示。识图模型空闲保留时间缩短到 12 秒，连续调用仍能复用。不会自动重发失败请求。
- 显卡守护在本地推理占用锁或 Ollama 有活动连接时延后卸载。低内存保护可降低并发压力，不能保证消除推理引擎内部的批处理断言。未修改系统分页文件、驱动或 Ollama 程序。

本机 Breeze 适配以 voice 0.15.0 为基准。未安装语音插件时跳过其两个文件，遇到未知版本则停止安装。网络语音不参与排队。

## 2026.12.20.6 Ollama 保活

在鲸鱼目录的 PowerShell 中运行下列命令。使用已有 WhaleLifeWatch 登录和每 5 分钟巡检，不另建任务。首次部署请先安装同版本的 whalelife-monitor 或合集，按说明开启共享守护并启动鲸鱼。安装包默认不替你启用 Ollama，不修改登录快捷方式。

```powershell
.\watch-ollama.ps1 -Action Enable
.\watch-ollama.ps1
```

- 依次查找当前用户的 Programs\Ollama 安装目录和 PATH 中的 ollama.exe。新启动前校验 Ollama Inc. 签名，仅监听 127.0.0.1:11434，禁用云端，使用 4096 上下文。请预先安装 qwen3.5:4b。此脚本不下载、预加载模型或修改鲸鱼的模型设置。
- 手动停止鲸鱼并撤销启动标记后不再拉起服务。端口冲突、服务未就绪或缺少模型时只记录状态，不结束已有进程。每小时最多尝试启动 6 次，见 logs/ollama-watch.log。已有托盘自启时建议只保留一个启动入口。
- 暂停用 `.\watch-ollama.ps1 -Action Pause`，恢复用 Enable。卸载鲸鱼守护.bat 的 8 号项仅移除 Ollama 保活，6 号项卸载全部守护。均保留模型和当前运行的 Ollama。搭配 QQ 保活时请一并升级 qq-keepalive。

## 2026.12.20.2 更新与卸载

安装后请保留本目录和鲸鱼 backups 下的安装记录。双击本包的 **卸载补丁.bat**，按编号选择匹配的安装记录，输入大写 YES 确认。自定义目录使用 PowerShell 运行 `.\remove-module.ps1 -Root '鲸鱼目录' -ComfyRoot 'ComfyUI目录'`。先关闭对应程序和守护任务，保留脚本供校验。多个包共享文件时按安装的逆序恢复。恢复前会再次备份，发现未知修改即停止。合集按整次安装还原。没有安装记录时不能自动还原手工覆盖的文件。

本包包含拆分后的宿主及 Edge TTS 巡检和守护卸载菜单。需要全模块智能恢复时，请配套安装 whalelife-monitor 或使用合集。请勿重复注册计划任务。


whale-watch.ps1 与 whalelife-monitor 同步，检查宿主和本地 Edge TTS。不要重复注册守护任务。voice-idle-watch.ps1 处理 Breeze 闲置释放，核对监听进程并保护活动连接，与 studio-image 同步。Edge TTS 默认目录 D:\openai-edge-tts，端口 5050。安装器不启动任何服务。

定时检查与登录检查共用互斥锁。脚本会将重启失败或达到重启上限的结果返回给计划任务。

## 安装与恢复

2026.12.20 社区修改版，源自 [WhaleLife](https://github.com/iinukami/whalelife)。请保留许可与来源说明。对照版本为 core 0.1.16、gallery 0.1.4、vision 0.5.0、QQ 0.26.0、群聊 0.6.10、Studio 0.2.26。其他版本先手工合并。旧版本可在 before-20261220 标签查看。

下载本仓库 main 或 zip 分支内的模块压缩包，完整解压。在目录中打开 Windows PowerShell。先预检，再停止受影响的程序并应用。默认目录为 D:\whalelife 和 D:\ComfyUI。可用 -Root 和 -ComfyRoot 指定目标，启动器内置路径需另行核对。

```powershell
.\apply.ps1 -DryRun
.\apply.ps1
.\verify.ps1
```

manifest.json 列出源文件、安装位置和已知版本哈希。发现未知版本会停止，不要绕过检查。脚本会备份改动文件到鲸鱼根目录下的 backups 并输出路径。需要回滚时先停止相关程序，再运行 .\apply.ps1 -Restore '对应备份目录'。多模块按安装逆序恢复。校验只能检查一致性，不能证明文件来源。安装后重新启动对应进程。

## 对应文件

| 仓库文件 | 安装位置 |
|---|---|
| voice-idle-watch.ps1 | voice-idle-watch.ps1 |
| whale-watch-once.vbs | whale-watch-once.vbs |
| watch-ollama.ps1 | watch-ollama.ps1 |
| whale-watch.ps1 | whale-watch.ps1 |
| 停止语音引擎.bat | 停止语音引擎.bat |
| 启动语音守护.vbs | 启动语音守护.vbs |
| watch-host.ps1 | watch-host.ps1 |
| watch-edge.ps1 | watch-edge.ps1 |
| remove-watch.ps1 | remove-watch.ps1 |
| 卸载鲸鱼守护.bat | 卸载鲸鱼守护.bat |
| gpu-lease.ts | plugins/voice/gpu-lease.ts |
| voice-shared.ts | plugins/voice/shared.ts |
