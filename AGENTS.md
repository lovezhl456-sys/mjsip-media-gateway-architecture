# MjSIP 架构图使用与开发指南

这里交付静态阅读器、架构图和部署说明。图中描述的交换机、媒体中控和语音网关是独立工程。用 DeepSeek Flash 等助手解读图时，先给章节 ID 和具体问题。判断线上状态还需要对应服务的证据。

## 本地看图

在仓库根运行以下命令，使用空闲端口。结束后用 Ctrl+C 关闭。

~~~sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
~~~

访问 [浏览器拨测链路](http://127.0.0.1:8000/?switch=rustpbx#browser)。应选中 RustPBX 和 `browser` 图。切到 FreeSWITCH，检查拨测链接的 `switch` 参数和原分机。无需点击拨测链接。直接以 `file://` 打开 HTML 时，目录请求可能失败。

## 先找对文件

| 需求 | 入口和核对点 |
| --- | --- |
| 解释一条链路 | 先看[目录](site/diagrams.json)中的日期、`revisions` 与图 ID，再对照[总览](site/diagrams/overview.mmd)和[浏览器链路](site/diagrams/browser.mmd)。标清信令、WebRTC 媒体和语音服务各走哪一段 |
| 修改图文 | 在[图纸目录](site/diagrams/)维护 Mermaid 源图及同名 SVG，页面读取 SVG。例如 `agent.svg` 当前只有 SVG，编辑前核对来源。更新标题、说明、图路径和适用修订。保留已发布 ID、书签与旧目录能引用的资源 |
| 图能打开但说明或跳转错了 | [index.html](site/index.html) 用 `data-figures` 关联说明。[viewer.js](site/viewer.js) 的 `showFigure` 读取哈希，`updateDialLinks` 只改交换机选项。保留原路径、查询参数与锚点 |
| 深色、缩放、部署页 | 读[主题](site/theme.js)、[样式](site/styles.css)、[部署页](site/deployment.html)和[复制按钮](site/deployment.js)。图内文字对比度也要检查。部署脚本会启动服务，普通看图或改图无需执行 |

## 怎样验收

从仓库根执行。前三条只检查语法。最后一条需要包含首版 `c9a7f40` 的 Git 历史、Node.js 24、Playwright 和匹配的 Chromium。用[安装步骤](README.md)准备浏览器，临时安装时将 `PLAYWRIGHT_MODULE` 指向该包的 `index.mjs`。

~~~sh
python3 -m json.tool site/diagrams.json > /dev/null
node --check site/viewer.js
bash -n site/deploy-voice.sh
python3 -B tests/check_reader.py
~~~

[阅读器测试](tests/reader.mjs)逐张解码、核对旧书签、两种交换机的链接参数、键盘、主题与加载失败后的恢复。改图后再看实际标签是否被裁切、箭头方向和端口是否与资料一致。若缺少真实拓扑版本，标明图纸基线。历史 README 中的同级仓库和本机链接只作线索。

> 示例任务　给 `browser` 图补一个解释。先指出改目录、改 HTML 和改源图各自影响哪里，再说明如何验证旧书签和 `switch=rustpbx`。不要启动拨测环境。
