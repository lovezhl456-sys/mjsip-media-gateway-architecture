# MjSIP 架构图 · 开发与验证

## 示例改动 · 更新浏览器链路说明

1. 核对改动是章节标题、特定图上的补充文字，还是图内连线。前两者分别在目录和页面维护，只有改变图本身才需要重新导出 SVG。
2. 新图同时维护 Mermaid 源文件和同名 SVG。若只找到历史 SVG，先确认来源。目录里旧 `id` 不能随标题改名，旧文件名可能仍被缓存目录使用。
3. 在浅色和深色下检查箭头、文字裁切与端口说明。改变交换机参数后，仍应能打开原章节。只检查部署页面的复制内容，不执行部署脚本。

## 无 Git 历史的检查

准备 Python 3、Node.js 24、Bash。从根执行，三条命令分别检查目录、阅读器和脚本语法，均不会启动语音服务。

~~~sh
python3 -m json.tool site/diagrams.json > /dev/null
node --check site/viewer.js
bash -n site/deploy-voice.sh
~~~

然后按[本地看图](usage.md)实际检查。CLI 无输出且退出码为 0 只说明语法通过。

## 旧版本验证

[浏览器测试](../../tests/check_reader.py)用 Git 取出首版 `c9a7f40` 的目录。完整检出后按[阅读器 CI](../../.github/workflows/reader.yml)准备 Playwright、Chromium 和模块路径，再执行其浏览器检查。对照[断言](../../tests/reader.mjs)逐张解码，验证旧书签、切换参数和目录失败恢复。

[查找源码](code-map.md) · [选择任务提示词](prompts.md)

[文档目录](README.md) · [项目约定](../../AGENTS.md) · [项目首页](../../README.md)
