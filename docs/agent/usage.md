# MjSIP 架构图 · 上手与示例

## 单仓看图

在项目根运行 Python 3，保留 `--directory site`。无需其他语音仓库、Nginx 或云账号。

~~~sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
~~~

打开[浏览器拨测链路](http://127.0.0.1:8000/?switch=rustpbx#browser)。应选中 RustPBX 和 `browser` 章节。切到 FreeSWITCH，观察拨测链接中的 `switch` 参数改变，分机和锚点保留。只需查看链接，不要拨打电话。

试着用键盘进入另一个章节，放大、恢复适应、切换明暗并刷新。若页面提示无法加载目录，先确认 [diagrams.json](../../site/diagrams.json) 可通过 HTTP 读取。章节能打开但图像为空时，核对 `image` 路径与对应 SVG。

完成后按 Ctrl+C 停止临时服务。端口冲突时改用空闲端口。README 中引用的同级源码、本机导航和实拨记录是特定工作区的资料，独立看图不依赖它们。

[查找源码](code-map.md) · [继续验证](development.md)

[文档目录](README.md) · [项目约定](../../AGENTS.md) · [项目首页](../../README.md)
