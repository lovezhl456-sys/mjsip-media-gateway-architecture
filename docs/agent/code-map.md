# MjSIP 架构图 · 源码地图

按 `site/diagrams.json` 中的 `date`、`revisions`、`diagrams[].id` 定位版本与章节。地址中的 `#browser` 指向章节，`?switch=rustpbx` 切换拨测链接参数，它们相互独立。

以浏览器链路为例，先读[源图](../../site/diagrams/browser.mmd)，再读[页面实际显示的 SVG](../../site/diagrams/browser.svg) 与 [viewer.js](../../site/viewer.js) 的 `showFigure`。如果图是对的但文字错位，优先查 `data-figures`，不要先重画。

## 从问题定位文件

| 需求 | 入口和核对点 |
| --- | --- |
| 解释一条链路 | 先看[目录](../../site/diagrams.json)中的日期、`revisions` 与图 ID，再对照[总览](../../site/diagrams/overview.mmd)和[浏览器链路](../../site/diagrams/browser.mmd)。标清信令、WebRTC 媒体和语音服务各走哪一段 |
| 修改图文 | 在[图纸目录](../../site/diagrams/)维护 Mermaid 源图及同名 SVG，页面读取 SVG。例如 `agent.svg` 当前只有 SVG，编辑前核对来源。更新标题、说明、图路径和适用修订。保留已发布 ID、书签与旧目录能引用的资源 |
| 图能打开但说明或跳转错了 | [index.html](../../site/index.html) 用 `data-figures` 关联说明。[viewer.js](../../site/viewer.js) 的 `showFigure` 读取哈希，`updateDialLinks` 只改交换机选项。保留原路径、查询参数与锚点 |
| 深色、缩放、部署页 | 读[主题](../../site/theme.js)、[样式](../../site/styles.css)、[部署页](../../site/deployment.html)和[复制按钮](../../site/deployment.js)。图内文字对比度也要检查。部署脚本会启动服务，普通看图或改图无需执行 |

保留已发布章节 ID、旧书签和两种交换机参数。图上的端口是该版本的设计信息，不能据此认定当前服务正在监听。

[上手示例](usage.md) · [开发与验证](development.md)

[文档目录](README.md) · [项目约定](../../AGENTS.md) · [项目首页](../../README.md)
