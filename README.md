# MjSIP 媒体网关架构图

[Agent 文档](docs/agent/README.md) · [项目约定](AGENTS.md) · [可直接使用的提示词](docs/agent/prompts.md)

在编程工具中打开项目根目录，使用 DeepSeek Flash 等模型时，先让助手读取 `AGENTS.md`。直接阅读架构图、查找源图并验证书签与拨测链接。

[本地架构图](http://127.0.0.1:8080/mjsip-architecture/)已接入 8080 总导航的「工具与看板」。页面外观与总导航共用。Nginx 的 `/opt/homebrew/var/www/mjsip-architecture` 指向本项目 `site/`。

## 只读架构图

单独查看图纸只需运行 `python3 -m http.server 8000 --bind 127.0.0.1 --directory site`，然后访问[临时阅读页](http://127.0.0.1:8000/)。结束时在终端按 Ctrl+C。总导航、拨测和语音服务需要配套环境，独立阅读时无需启动。

[阅读器 CI](.github/workflows/reader.yml) 在空白 Chromium 中逐张解码 SVG，检查键盘、鼠标、主题、双入口参数和目录失败恢复。固定使用 Git 的首版 `c9a7f40` 目录和书签检查升级兼容性，保留完整历史后可在仓库根目录复跑。

~~~sh
deps=$(mktemp -d)
npm install --prefix "$deps" --no-save --no-audit --no-fund --ignore-scripts playwright@1.63.0
"$deps/node_modules/.bin/playwright" install chromium
PLAYWRIGHT_MODULE="$deps/node_modules/playwright/index.mjs" python3 -B tests/check_reader.py
~~~

测试只在临时端口提供静态资源，拨测链接仅验证目标地址和参数。部署文档中的命令需要单独准备媒体中控等项目，测试不会执行这些命令。

## 浏览器双入口 · 2026-11-21

系统总览和浏览器链路并排显示 FreeSWITCH 与 RustPBX 0.5.0。选择任一入口后，可直接打开该入口的同一拨测分机，两条链路均接入语音中控 SIP/UDP 5070。9910、9913 与 9914 继续使用独立语音网关 18120 的对应兼容接口。 [浏览器链路](http://127.0.0.1:8080/mjsip-architecture/#browser) · [双入口验收](../mjsip-call-test/specs/001-dual-switch-probe/results.md)

## 业务清理失败与建呼准入 · 2026-11-20

语音中控本地 `master 5e24a0c` 与运行实例对齐。媒体已关闭且回调已退出时，已结束的业务清理异常释放建呼登记，同时保留失败计数。媒体关闭失败仍保留该通媒体名额。 [SIP 异步建呼与回收](http://127.0.0.1:8080/mjsip-architecture/#sip)

## 共享 UDP 就绪 · 2026-11-20

语音中控本地 `master d8973bd` 和拨测实例已对齐。就绪检查同时观察共享 UDP 轮询、媒体调度分片、SIP 与建呼服务。共享 UDP 调度停止或轮询停顿时，新建 SIP／REST 会话返回 503。 [RTP 分片与就绪](http://127.0.0.1:8080/mjsip-architecture/#rtp)

## SIP 建呼与清理加固 · 2026-11-20

语音中控本地 `master 3a891cd` 收录 ACK 解耦、分片就绪检查、媒体与业务清理隔离和建呼锁优化。ACK 使用该分机的保活配置，入站 RTP 监控按该分机的超时配置执行。页面已记录故障注入和建呼对照的测量范围。 [SIP 时序](http://127.0.0.1:8080/mjsip-architecture/#sip) · [RTP 分片与就绪](http://127.0.0.1:8080/mjsip-architecture/#rtp)

## 单 SIP 入口 · 2026-11-20

语音中控 `ef08a3f`、拨测站 `72209d0` 和语音网关 `0673fde` 已提交到各自的本地 `master`。FreeSWITCH 将九条分机送往同一 SIP/UDP 5070，语音中控按 Request-URI 的被叫选择业务和供应商。更新总览、浏览器拨测、OpenAI 兼容和 SIP 建呼时序。 [拨测拓扑](http://127.0.0.1:8080/mjsip-architecture/#browser) · [SIP 分流时序](http://127.0.0.1:8080/mjsip-architecture/#sip) · [实拨记录](../mjsip-media-gateway/.local/unified-sip.eQVWlX0E/RESULT.md)

## 2026-11-20 更新

本地网关 `master 8f74458` 合入 SIP 异步建呼、有界准入与异步回收、Media Core 调度分片和 RTP／RTCP Selector 均衡。更新 [SIP 异步建呼与回收](http://127.0.0.1:8080/mjsip-architecture/#sip)、[RTP 分片与双向 PCM](http://127.0.0.1:8080/mjsip-architecture/#rtp) 和总览中的联合验收。现行拓扑见 [浏览器拨测链路](http://127.0.0.1:8080/mjsip-architecture/#browser)。九个分机由 FreeSWITCH 发往同一 SIP/UDP 5070，通过 Request-URI 的被叫用户分流。

[联合验收报告](../mjsip-gateway-async-setup-2026-11-19/交付与验收.md) · [160 路媒体长稳日志](../mjsip-media-gateway/.local/media-core-shards-20261119/full.log) · [建呼入口](../mjsip-media-gateway/src/main/java/com/remond/speechgateway/sip/SipUdpServer.java) · [媒体调度](../mjsip-media-gateway/src/main/java/com/remond/speechgateway/media/MediaCoreRuntime.java)

## 2026-11-19 更新

| 视图 | 对照源码 |
| --- | --- |
| [系统总览](http://127.0.0.1:8080/mjsip-architecture/#overview)、[浏览器拨测](http://127.0.0.1:8080/mjsip-architecture/#browser) | [mjsip-call-test · a87aa66](../mjsip-call-test/README.md)、[Nginx 配置](../mjsip-call-test/nginx.conf)、[FreeSWITCH 路由](../mjsip-call-test/freeswitch.xml)、[对照实例配置](../mjsip-call-test/compat-routes.py) |
| [级联与 Live](http://127.0.0.1:8080/mjsip-architecture/#cascade)、[订单查询](http://127.0.0.1:8080/mjsip-architecture/#order)、[MOSS 同传](http://127.0.0.1:8080/mjsip-architecture/#interpretation)、[RTP 与 RTCP](http://127.0.0.1:8080/mjsip-architecture/#rtp) | [mjsip-media-gateway · 8156fde](../mjsip-media-gateway/CONTRACT.md)、[语音后端映射](../mjsip-media-gateway/src/main/java/com/remond/speechgateway/provider/openai/SpeechBackendFactory.java)、[订单查询状态](../mjsip-media-gateway/src/main/java/com/remond/speechgateway/provider/streaming/OrderLookup.java)、[RTCP 修复记录](../mjsip-media-gateway/.local/rtcp-sdes-fix/RESULT.md) |
| [OpenAI 语音兼容](http://127.0.0.1:8080/mjsip-architecture/#compatibility) | [speech-compat-gateway · 8a54f58](../speech-compat-gateway/README.md)、[协议实现](../speech-compat-gateway/src/main/java/com/remond/speechcompat/Gateway.java)、[夹具与实拨验收](../speech-compat-gateway/ACCEPTANCE.md) |

分机表记录启动配置。实际监听和云端拨测结果以运行时检查为准。基础 HTTP 级联仍可从级联页打开。Agent、Realtime 和插话图保留原绘制基线。SIP 和 RTP 图已在 2026-11-20 更新，RTCP SDES 修复说明保留在 RTP 页。原图 ID 继续支持直达。

## 后续更新

- `site/diagrams.json` 维护目录、图片路径和核对的仓库提交。改图名时保留已发布的 ID。
- 新图同时维护 `site/diagrams/*.mmd` 和同名 SVG。原有 Mermaid 图使用 Mermaid 11.12.0。展示用 SVG 内通过 `prefers-color-scheme` 适配深色。路由变化时同步检查总览、拨测图和分机表。
- `site/index.html` 的 `data-figures` 指定每节说明出现在哪些图页。9902 展示的 Prompt 和会话设置对应网关 `LiveSpeechCall.buildStartEvent()`。
- 从 8080 总导航进入验收。桌面和手机视口均检查换图、缩放、平移、深色和资源加载。右侧「打开 SVG」可独立查看图纸。

## 部署方案 · 2026-11-22

[部署方案](http://127.0.0.1:8080/mjsip-architecture/deployment.html) 提供 Apple Silicon macOS 的回声与完整拨测两种启动方式。将配套的四个项目放在同一工作区，在共同父目录运行 `bash mjsip-media-gateway-architecture/site/deploy-voice.sh echo`。目标机准备好完整模式凭据后可改用 `full`。部署器在回环端口运行独立 Nginx，复用两个原生交换机启动器和中控代码。

配套拨测启动器已进入 `mjsip-call-test` 的 `master d2fb2b9`。

## 许可证

本仓库自有站点代码、文档和架构图采用 [Apache License 2.0](LICENSE)。
