# 旁证 · Windows 桌面端

本目录包含推演台、文档导入、本机模型服务、检索、复盘、互动实验、导出、原生启动器、打包工具和测试。所有应用功能都在这里。网页的两个复算工具在[仓库根目录](../)。

[Windows x64 下载](https://github.com/yf4251703/pangzheng/releases/latest/download/pangzheng-windows-x64.zip) · [使用说明](使用说明.txt) · [许可](../LICENSE) · [来源声明](../NOTICE)

> 旁证自己的代码采用 MITNA-1.2。使用前请确认你符合 NA-1.2 附加条款。第三方组件各自保留原有许可。
>
> This project involves LLM research.

## 直接使用

将下载的压缩包完整解压到有写入权限的文件夹。双击「旁证.exe」，先选一个例子。程序支持引导推演、语义检索、试算和导出。若要使用本机 AI 生成，在解压后的根目录运行「安装本机模型.cmd」并确认下载。完成后重新启动旁证。

桌面端面向 Windows x64，随附 CPU 推理引擎与 BGE 检索模型。生成模型单独下载，约 2.74 GB。首次加载需要数 GB 可用内存，速度取决于处理器。安装完成后不需要持续联网，无需登录或额外配置 API 密钥。

## 从源码运行

请克隆整个仓库。桌面端的打包脚本会读取根目录的 LICENSE 和 NOTICE。以下操作在 Windows x64、Node.js 24、npm 11、Windows 自带 curl.exe 和 .NET Framework 4 的 64 位 C# 编译器下验证。先进入桌面端目录。

```powershell
git clone https://github.com/yf4251703/pangzheng.git
Set-Location pangzheng\desktop
npm.cmd ci --ignore-scripts
npm.cmd run setup:electron
npm.cmd run typecheck
npm.cmd run test:core
npm.cmd run build
npm.cmd start
```

没有安装推理组件时可以使用引导模式和文本匹配。完成以下步骤后重新启动应用即可使用本机生成和语义检索。先退出正在运行的开发程序。

```powershell
npm.cmd run setup:ai
npm.cmd test
npm.cmd run package
```

构建产物位于 `.build\portable\`。该目录不依赖开发环境。它会保留已安装的模型文件。直接运行 `.build\portable\旁证.exe`，或双击 `.build\portable\先试试看.html` 体验导出后的互动文档。打包分发时，建议从干净目录开始，安装 Python 3.10 或更新版本并运行 `python tools/windows_archive.py`，生成不含 GGUF 权重的 `.build/pangzheng-windows-x64.zip`。该脚本只使用 Python 标准库。修改源码后请重新执行 `npm.cmd run build` 或 `npm.cmd run package`。

开发和正常启动默认使用同一个 Windows 账户数据目录。如果要隔离开发数据，可在运行 `npm.cmd start` 前将 `$env:PZ_TEST_HOME` 设为临时空目录。这也会关闭全局快捷键。自动化测试自行创建独立配置，不使用个人文档。

## 本机模型

[setup-ai.mjs](tools/setup-ai.mjs) 仅在你明确执行命令时联网，按固定版本获取文件，使用 SHA-256 比对后启用。可重复运行，已验证的文件会跳过。运行中的桌面应用不会自动下载权重。

| 需要什么 | 怎样准备 |
| --- | --- |
| 只要 BGE 检索和引擎 | `npm.cmd run setup:ai -- --no-llm` |
| 自动准备全部本机组件 | `npm.cmd run setup:ai` |
| 已有下表四个原始文件 | `npm.cmd run setup:ai -- --offline --from "D:\model-cache"` |
| 只补装生成权重 | 在解压的成品中运行「安装本机模型.cmd」，也可手动放入 models 目录 |

四个文件可以放在同一目录中。多个目录可重复传入 `--from`。离线模式仍需预先准备 npm 依赖与 Electron。备用的 [Python 下载脚本](tools/fetch_models.py) 只负责权重和词表，需要 Python 3.10 以上和 requests，不负责安装引擎。

| 文件及上游版本 | SHA-256 |
| --- | --- |
| [llama-b13797-bin-win-cpu-x64.zip](https://github.com/ggml-org/llama.cpp/releases/download/b13797/llama-b13797-bin-win-cpu-x64.zip) | `aa54c2605ba60148f8060e4cbfd9b2ecdb9592dc1c93f844d154358f718cd7a2` |
| [model_quantized.onnx](https://huggingface.co/Xenova/bge-small-zh-v1.5/resolve/75c43b069aac4d136ba6bc1122f995fedcfd2781/onnx/model_quantized.onnx) | `15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc` |
| [vocab.txt](https://huggingface.co/Xenova/bge-small-zh-v1.5/resolve/75c43b069aac4d136ba6bc1122f995fedcfd2781/vocab.txt) | `45bbac6b341c319adc98a532532882e91a9cefc0329aa57bac9ae761c27b291c` |
| [Qwen3.5-4B-Q4_K_M.gguf](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf) | `00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4` |

直接使用 Windows 压缩包时，如果选择手动下载，把最后一行的文件原名保存到与「旁证.exe」同级的 models 目录，然后运行「安装本机模型.cmd」校验。在「设置 → 本机 AI 与数据」检查两个模型的状态。

## 测试

- `npm.cmd run test:core` 只测试不需要模型的逻辑。
- `npm.cmd test` 在核心测试之外加载 BGE，检查问题路由、原文引用、资料新增与删除。无需 Qwen。
- 完成 `setup:ai` 和 `package` 后，运行 `npm.cmd run test:desktop`。测试会启动真实窗口，验证示例、试算、资料、导出、试读、关闭恢复和本机推理。需要 Windows 桌面和常规安装位置的 Chrome。推理测试会消耗 CPU 和内存。
- `node test/edge.mjs --release --guide` 可在只装 BGE 的独立成品上检查无大模型的流程。可通过环境变量 `PZ_RELEASE_ROOT` 指定成品目录，保留原来的模型文件。

## 源码导航

| 目录 | 作用 |
| --- | --- |
| [native](native/) | Windows 启动器与推理进程托管 |
| [src/desktop](src/desktop/) | Electron 主进程、应用窗口、本地 IPC 和 preload |
| [src/core](src/core/) | SQLite 记录、BGE 检索、推演提示与约束、llama.cpp 服务和导出 |
| [src/shared](src/shared/) | 输入解析、示例、实验、公式与工单数据核对 |
| [src/frontend](src/frontend/) | React 界面与单文件互动文档 |
| [fixtures/reading](fixtures/reading/) | 八份虚构示例及阅读记录，测试不依赖作者个人文件 |
| [test](test/) · [tools](tools/) | 自动化测试、组件准备和打包脚本 |

## 资料与隐私

资料来源默认是安装目录中的「示例阅读」。设置里可以选择自己的文件夹。使用带编号的 Markdown 文件名，例如 `01-排班记录.md`。程序只读最近的 200 篇及可选的学习记录，不改写源文件。

- 初判独立保存，不提供给生成模型。用于推演的选句、邻文和匹配资料只在本机处理。生成结果需要人工核对。
- 推理服务只绑定回环地址。每次启动使用临时访问令牌，随应用退出释放。它没有联网搜索、执行命令或写入文件的工具。
- 记录保存在 `%APPDATA%\Pangzheng\workspace.sqlite3`，正文通过当前账户的 Electron safeStorage 保护。记录类型、键和更新时间仍是数据库元数据。关闭接入不会清除历史里已保存的摘录。
- 导出的 HTML 和 Markdown 可直接阅读。确认选句、附件和计数摘要适合分享后再发给他人。

## 第三方组件

[第三方声明与许可](licenses/) 包含 ONNX Runtime、BGE、Qwen、llama.cpp 及 LLVM OpenMP 的文本。Electron 和 Chromium 的许可随运行时分发。打包时 [notices.mjs](tools/notices.mjs) 会合并 React、PDF.js、fflate、Lucide 与字体的许可，并把本项目和相关 JavaScript 库的许可放进导出的互动 HTML。Qwen 权重由用户从固定版本的上游单独下载。
