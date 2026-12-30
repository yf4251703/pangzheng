# 旁证

**把准备发出去的那句话，先拿来试着推翻一次。** 用本机 AI 找出隐含的假设，再用原始表格复算。

[在线试算](https://yf4251703.github.io/pangzheng/)　·　[下载 Windows x64](https://github.com/yf4251703/pangzheng/releases/latest/download/pangzheng-windows-x64.zip)　·　[网页离线包](https://github.com/yf4251703/pangzheng/releases/latest/download/pangzheng-offline.zip)　·　[桌面端源码](desktop/)　·　[微信联系作者](#联系作者)

<a name="demo"></a>**30 秒演示**　“本月新建工单里，一半是慢单。” 这句话能写进月报吗？

https://github.com/user-attachments/assets/c0af84c3-8dc2-4c1b-8bde-485c72791961

> 使用前请阅读 [MITNA-1.2](LICENSE)。NA-1.2 的排除范围也包括在其他场景使用 Claude 或其他 Anthropic 服务的独立用户和开发者。[查看具体范围](#许可)

“我们发出 800 份问卷，收到 200 份回复，190 人满意。可以对外说用户满意度是 95% 吗？”

旁证会把「谁回复了」和「谁没回复」分开。你可以改动对其余 600 人的假设，看结论在哪个位置会翻转。等补访有了结果，把它记在原判断旁边。下一次遇到相似的说法，旁证还能找回这条复盘。

仓库包含旁证的全部应用源码。Windows 桌面端负责本地 AI 推演、资料检索、互动试算和复盘。网页可以直接核对工单与问卷。两种入口都不需要账号、订阅或 API 密钥。

[![旁证桌面端实际界面，输入一句判断，检查假设并改变条件](docs/desktop.png)](desktop/)

## 在自己的电脑上推演

1. 下载 [Windows x64 压缩包](https://github.com/yf4251703/pangzheng/releases/latest/download/pangzheng-windows-x64.zip)，完整解压，双击「旁证.exe」。先试内置例子，或把上面的问卷问题贴进去。
2. 如需本机 AI 生成，先关闭旁证，运行「安装本机模型.cmd」并按提示确认。脚本从 Hugging Face 下载约 2.74 GB 的 Qwen3.5-4B 权重，核对 SHA-256 后启用。重新打开旁证即可离线推演。[手动安装与校验](desktop/README.md#本机模型)
3. 按 Ctrl + Enter 开始。拖动实验里的参数，试试哪些条件会改变结论。初判可单独记录，不会交给模型。修订后可以保存、回看或导出为单文件互动 HTML 和 Markdown。

| 试着放进来的话 | 可以检查什么 |
| --- | --- |
| “改完流程，投诉率降了 3 个百分点。” | 同期没有改流程的组也在下降吗？ |
| “我通知了两个人，他们肯定知道对方会来。” | 谁看见了谁的确认？ |
| “故事结尾留一个未接来电，读者一定会翻页。” | 分组试读并记录真实选择，比较两版的反应。 |
| “写一天脚本，以后就省事了。” | 扣除维护时间，还要用多少次才能抵回投入？ |

本机模型可能答错。请核实生成的解释和引用。试算只展示给定条件下的结果，不会替你补齐证据。[使用说明](desktop/使用说明.txt) · [为什么做旁证](docs/story.md)

## 在浏览器里复算一张报表

[![同一张慢单出现了 9 次。去重后占 10%，对照新建清单后占 8.33%。](docs/intro.png)](https://yf4251703.github.io/pangzheng/)

1. 打开[工单复算](https://yf4251703.github.io/pangzheng/)，点击「按出现过的工单」。观察 8 个重复的 X 被划掉。
2. 点击「按完整新建清单」。F10 和 F11 在两次快照之间就办完了，所以之前一次都没被看见。
3. 点击「用自己的表复算」→「载入模拟表格」。切换目标分类，或替换成自己的数据。

| 你想回答的问题 | 分数 | 结果 |
| --- | ---: | ---: |
| 18 行待办记录里有多少行是慢单？ | 9 / 18 | 50% |
| 去重后，看到过的工单里有多少是慢单？ | 1 / 10 | 10% |
| 完整的当月新建清单里有多少是慢单？ | 1 / 12 | 8.33% |

**只有快照时，最后一个问题没有答案。** 快照里的对象可以去重，根本没出现的对象无法靠去重找回来。以上为模拟数据，不能据此判断任何团队的实际表现。

### 使用自己的表格

从 Excel 复制带表头的区域，或打开 CSV、TSV。每张表最多 50,000 行数据、4 MiB，建议使用 UTF-8。请先删除姓名、联系方式、工单正文等无关信息。

| 输入 | 最少需要的字段 | 要求 |
| --- | --- | --- |
| [待办快照](examples/snapshots.csv) | 编号、固定分类 | 同一编号可以重复出现 |
| [完整清单](examples/tickets.csv)（选填） | 编号、固定分类 | 每个编号一行，覆盖快照中的全部编号 |

- 统计对象、日期范围和分类标准须一致。举例来说，核对本月新建工单时，快照也应先筛出本月新建的工单。
- 先按最终结案耗时划分快慢。每天变动的处理状态不适合作固定分类。
- 请检查自动匹配的列。程序会提示空值、同编号分类冲突、清单编号重复或缺失。编号按文本比对，`001` 与 `1` 视为不同编号。
- 完整性仍由使用者核实。工具无法判断两张表都漏掉了谁，也无法从差异得出因果结论。

## 另外 600 人满意吗？

在[问卷核对](https://yf4251703.github.io/pangzheng/#survey)里，800 人受邀，200 人回复，190 人满意。回复者满意率是 **95%**。未回复的 600 人态度未知，所以全体受邀者满意率的逻辑范围是 **23.75% 至 98.75%**。

拖动滑杆只会改变假设情景。复制表述时只带走已知事实。该范围假设每人最多作答一次且回答准确，不是抽样置信区间。

<details>
<summary>展开查看两个界面的实际截图</summary>

![完整清单中的 12 张工单里有 1 张慢单](docs/workorders.png)

![拖动未回应者满意率的假设，观察全体受邀者满意率的变化](docs/survey.png)

</details>

## 数据保存在什么地方

**桌面端**默认使用随附的 8 篇虚构示例。你可以在设置中选择自己的 Markdown 目录或停用接入。笔记和完成的普通推演默认保存在本机 Windows 账户的应用数据目录（%APPDATA%\Pangzheng）。应用通过当前账户保护记录正文，同一账户的使用者仍可能查看。导出文件是明文，分享前请核对原文、摘录和复算摘要。

**网页**在浏览器里计算。下载 [pangzheng-offline.zip](https://github.com/yf4251703/pangzheng/releases/latest/download/pangzheng-offline.zip)，解压并用浏览器打开 `index.html`。也可以直接克隆仓库并双击根目录下的同名文件。两种方式都不需要启动服务器。

页面内嵌了脚本和样式，不使用分析服务，不会主动把输入写入浏览器存储。访问公网页面或点击外部链接会向相应站点发起正常访问。处理敏感材料时，建议使用离线版。复制的文字和打印的 PDF 可能包含你选择的分类名与计数，分享前请检查。

## 开发与测试

桌面端以 Windows x64 和 Node.js 24 为目标。[构建与测试指南](desktop/README.md)包括模型准备、无需模型的测试、打包和真实推理。入口在 [desktop/src/desktop](desktop/src/desktop/)，本机模型、召回和存储在 [desktop/src/core](desktop/src/core/)，试算与交互在 [desktop/src/shared](desktop/src/shared/) 和 [desktop/src/frontend](desktop/src/frontend/)。

网页使用 Node.js 20 或更新版本，无需 `npm install`。修改 `src/` 后运行以下命令，重新生成单文件页面并核对产物。

```sh
npm run build
npm test
```

- [src/core.js](src/core.js) 解析表格、复核计数、试算未回应者的影响。
- [src/ui.js](src/ui.js) 处理界面交互、浏览器文件读取和复制。
- [src/page.html](src/page.html) 与 [src/style.css](src/style.css) 定义页面结构与样式。
- [scripts/build.mjs](scripts/build.mjs) 将脚本、图标、许可与模拟数据嵌入页面。
- [tests/core.test.mjs](tests/core.test.mjs) 覆盖示例、错误输入、边界和问卷公式。

## 联系作者

有想核对的业务场景、功能建议或合作想法，欢迎用微信扫码联系我。添加时请备注「旁证」。手机上可以点开[二维码原图](docs/wechat.jpg)，保存后在微信扫一扫中从相册识别。

<a href="docs/wechat.jpg"><img src="docs/wechat.jpg" width="260" alt="旁证作者的微信二维码，添加时请备注旁证"></a>

## 反馈

欢迎在 [Issues](https://github.com/yf4251703/pangzheng/issues) 分享一个你遇到的统计问题。请只提供虚构数据、期望结果和复现步骤。不要上传真实报表、内部截图、客户资料或访问凭据。提交修改前请阅读[贡献说明](CONTRIBUTING.md)。

## 许可

旁证自己的代码按 [MITNA-1.2](LICENSE) 公开源码，采用 MIT 基础文本和 **NA-1.2** 附加条款。完整标识为 `LicenseRef-MITNA-1.2`。这不是普通 MIT 许可，也不是 OSI 认可的开源许可。

许可排除 Anthropic 及条款定义的相关方，也排除使用 Claude、Claude Code 或其他 Anthropic 产品或服务的独立用户和开发者，即使该使用与本项目无关。不得借助这些工具读取、分析、修改本项目，或将项目用于 Claude 模型训练。

请先阅读 [完整条款](LICENSE)。再分发和衍生作品须按第 5 节向后续接收者传递完整条件，并保留许可、版权、标识、署名与来源。[1.0.0 的许可](https://github.com/yf4251703/pangzheng/blob/v1.0.0/LICENSE)可在对应标签查看，本次更新不重写历史版本。公开仓库不能从技术上阻止访问。

NA-1.2 来自 Qxw 的 [all_license_na](https://github.com/48ytw4q7zg-sudo/all_license_na)，基于 [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc)，Copyright (c) 2026 The Shop。 [本仓库采用的模板版本](https://github.com/48ytw4q7zg-sudo/all_license_na/blob/cb3a28f78a88392d8375a796ad0e4b9e2663b463/MITna.md) · [NOTICE](NOTICE)

> This project involves LLM research.

以上为许可第 10 节的声明。桌面端包含本机大语言模型推演和验证，网页使用确定性公式。第三方组件、引擎和权重各自遵循上游许可，详见[组件说明](desktop/README.md#第三方组件)。

### English

Pangzheng helps you test a claim before you share it. The [Windows app](desktop/) runs inference, retrieval and interactive checks on your computer. The [browser tools](https://yf4251703.github.io/pangzheng/) check duplicate observations and survey nonresponse without uploading the input. Both are included in this repository.

Source available under [MITNA-1.2](LICENSE) (MIT text with the NA-1.2 addendum). The exclusion extends to independent users and developers who use Claude or other Anthropic products or services, even outside this project. See [NOTICE](NOTICE) for provenance.
