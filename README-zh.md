# dsh-lceda

[English](https://github.com/samuelwhg/dsh-lceda/blob/main/README.md) | 中文

DeepSeek Harness 的 **嘉立创 EDA（LCEDA 专业版）** 无头开发插件：让 agent 在真实
`.eprj3` 工程上执行编辑器 JavaScript、用 Freerouting 自动布线、核对 DRC / 焊盘网表 /
连通性、铺铜、画原理图导线、导出生产文件。

封装 LCEDA 专业版 CLI（`invoke --code-file -` 走 stdin，不落 UNC 临时文件）。
内置护栏：用户 GUI 占用工程时拒绝写操作（`.eprj3` 双向同步）、回收僵尸无头会话、
等待文档就绪、UTF-16LE CSV 导出自动解码，且绝不把 `ok:true` 当作业务成功。

## 安装

需要 DSH >= 0.2.2（Cordis 4）、Node >= 22.19，以及 Windows 上的 LCEDA 专业版（DSH 桌面端原生
运行和 WSL 里运行都支持：exe 路径自动探测，`sesDirWin` 只在 WSL 下翻译成 `/mnt/<盘>`）。发行包已带构建产物 `lib/`，安装时不跑构建脚本。

```sh
# 从 npm 安装
dsh plugin --profile <profile> add dsh-lceda
# 从本地检出安装（先 pnpm install && pnpm build）
dsh plugin --profile <profile> add /path/to/dsh-lceda
```

重启该 profile。bundle 的 `cordis.patch.yml` 会插入 `dsh-lceda` 这一行，十一个 `lceda_*`
工具与 `lceda-dev` / `lceda-init` 两个 skill 自动出现，无需手改配置。首次安装的完整检查表见 [SETUP.md](SETUP.md)。

### 预设

插件还会注册一个 **LCEDA hardware** 预设。预设之间没有继承，所以插件在激活时读宿主
`standard` 预设的子插件列表，换进 LCEDA 人格——这样预设跟着你装的 DSH 版本走，而不是
自带一份会过期的插件清单。做板子的会话在预设列表里选它即可，其它预设不受影响。宿主没有
`standard` 预设时，插件会打印原因，只注册工具和 skill。

## 让 DSH 自己装

整段复制给 DeepSeek Harness（它需要有这台机器的命令执行权限）：

```text
安装 DSH 插件 dsh-lceda（嘉立创 EDA 专业版无头开发），装完让我能直接开板。

1. 先问清装进哪个 DSH profile（不确定就 `ls ~/.dsh/profiles` 列给我看）。
2. 按 https://github.com/samuelwhg/dsh-lceda/blob/main/SETUP.md 逐步做：前置条件 → 安装
   （`dsh plugin --profile <profile> add dsh-lceda`）→ 重启该 profile。
3. 重启后直接跑 `lceda_setup` 补齐环境（这是随插件装的技能，由你自己调，不用我敲命令），
   再把 SETUP.md「验收」里的 5 项检查逐条跑一遍，把实际输出原样贴给我。
4. 验收不过先 `lceda_session {"action":"clean"}` 重试；仍不过就停下贴原始报错，不要猜着改。
5. 到这一步为止别动设计：写操作（lceda_run 改文件、lceda_pour、lceda_sch_wire、
   lceda_sch_netlist、lceda_route、importChanges）一律先问我。
```

完整的检查表（前置条件、配置、验收、升级卸载）在 [SETUP.md](SETUP.md)。

## 环境

硬性要求——缺了就跑不起来：

| 项 | 要求 | 怎么确认 |
| --- | --- | --- |
| DSH | >= 0.2.2（Cordis 4）；Node >= 22.19 | `dsh --version`、`node --version` |
| LCEDA 专业版 | 装在 Windows 上；本插件的 API 表按 **4.1.99.7adca3d2** 核对 | `"<exe>" --help` 会打印 `JLCEDA Pro <版本>` |
| DSH 宿主 | WSL **或** Windows 原生桌面端，都支持 | `lceda_session {"action":"list"}` 有回应 |
| 工程 | 会话工作区里有 `.eprj3`（项目级，零配置）或配置 `projectPath` | `lceda_run {"doc":"pcb","code":"Object.keys(eda).length"}` |

可选项，只在你用那个功能时需要：

| 项 | 谁需要 | 说明 |
| --- | --- | --- |
| Java（`javaBin`，默认 `java`） | `lceda_route` | `java -version`；JRE 17+ 就能跑 Freerouting |
| `freeroutingJar` + `sesDirWin` | `lceda_route` | jar 自己下载；`sesDirWin` 必须是 Windows 可见目录—放法见 [SETUP.md](SETUP.md) 的「自动化布线的环境」 |
| `gh`（已登录） | `lceda_report submit` | 没装时 `submit` 返回预填 issue 链接 |
| 网络 | 不需要 | 插件从不发请求；只有你自己的 `gh` 会连 GitHub |

两个最容易踩的点：

- **LCEDA 的 GUI 算占用。** GUI 开着这个工程时插件拒绝写（`.eprj3` 双向同步，两边互相覆盖）。
  关掉 GUI，或接受风险设 `allowGuiConcurrent: true`。
- **Windows 路径。** exe 要 `D:\...` 形式；WSL 下插件会替你翻译 `sesDirWin` 的拷贝，
  但 `projectPath` / `freeroutingJar` 得是本机真实存在的路径。`exePath` 自动探测，
  装在 D: 或 E: 盘都没关系。

## 首次配置：说一句「配置 lceda 环境」

装完、重启 profile，然后在**任意一个会话**里说：

```text
帮我配置 lceda 环境
```

> **不是命令。** 没有 `/lceda-init` 这样的斜杠命令，`/` 菜单里也不会出现 `lceda-init`——
> 斜杠菜单只列命令，技能不进菜单。用中文说「配置 lceda 环境」「初始化 lceda」即可；模型命中
> 技能后自己去调 `lceda_setup`。

模型会加载随插件安装的 `lceda-init` 技能并调用 `lceda_setup` 工具，做三件事：

1. 探测本机：LCEDA 的 `lceda-pro.exe`、Java（`javaBin`）、Freerouting jar、Windows 可见的
   SES 目录、当前工作区里的 `.eprj3`；
2. 把**仍然为空**的配置字段写进 profile 里 `id: dsh-lceda` 那一行（已经填过的不动），写完插件
   重载一次，随即生效；
3. 报告探测结果、需要你处理的问题，然后按技能里的四项验收逐条确认。

它找不到的东西（比如本机根本没有 jar）列在 `problems` 里并附下载地址，照做后再让它跑一次即可。
jar 该放哪、SES 目录为什么必须在 Windows 侧，见 [SETUP.md](SETUP.md)。

**技能随插件安装**，装一次整个 profile 都能用，不依赖工程目录；工程仍由「会话在哪里跑」决定。
只用只读工具、或已经手工配好环境时，这步可以跳过。

## 配置

先让它跑一次 `lceda_setup`（见「首次配置」）——它把本机能探到的字段填好，下面手工配置只补它填不进去的。
多数工程**什么都不用配**：在工程文件夹里开会话，插件就用那里唯一的 `.eprj3`（最多向下找两层），
并从它推导文档 id。只有一个工作区里放着多个工程时才需要设 `projectPath`；自动布线还要
`freeroutingJar` / `sesDirWin`。这些值写在装插件的那条 profile 行上，`id` 与 bundle 插入的相同
（`pcbUuid` / `schUuid` 留空会从工程文件里自动取，多板 / 多页时再显式指定）：

```yaml
# <profile>/cordis.patch.yml
- id: dsh-lceda
  name: dsh-lceda
  config:
    projectPath: D:\work\board.eprj3                       # Windows 路径，无头打开
    # pcbUuid / schUuid：可选，留空即从 projectPath 取第一块板 / 第一张原理图页
    freeroutingJar: /home/me/freerouting/freerouting.jar   # 仅 lceda_route 需要
    sesDirWin: D:\work\autoroute                           # 仅 lceda_route 需要
```

| 键 | 默认值 | 含义 |
| --- | --- | --- |
| `exePath` | *（空）* | `lceda-pro.exe` 的路径：WSL `/mnt/d/Program Files/…`，或 Windows 原生 `D:\Program Files\…`。留空即自动探测：各盘的 `Program Files{, (x86)}`（WSL 扫 `/mnt/<盘>`，Windows 扫存在的 `C:`–`Z:`），装在 D:/E: 也能找到 |
| `spawnCwd` | *（空）* | 启动 Windows exe 的 cwd；留空取 `exePath` 所在盘根（盘根可避开 UNC cwd 问题） |
| `projectPath` | *（空）* | 无头打开的 Windows `.eprj3`。留空即用会话工作区里唯一的那个；确认了也只在「工作区里没有工程 / 有多个工程」时生效，不会压过会话工作区 |
| `pcbUuid` | *（空）* | `openDocument` 前奏用的 PCB 文档 id；留空即取当前工程里的第一块板 |
| `schUuid` | *（空）* | `openDocument` 前奏用的原理图页 id；留空即取当前工程里的第一张原理图页 |
| `freeroutingJar` | *（空）* | Freerouting jar，`lceda_route` 必需 |
| `javaBin` | `java` | Freerouting 用的 Java |
| `sesDirWin` | *（空）* | 导入用的 `board.ses` 落盘目录（Windows 可见），`lceda_route` 必需 |
| `workDir` | `.dsh-lceda` | DSN/SES/导出产物的本地目录，相对会话工作区；拿不到会话目录时放在工程目录旁 |
| `invokeTimeoutMs` | `120000` | 单次 invoke 默认预算 |
| `routeTimeoutMs` | `900000` | Freerouting 预算 |
| `reportRepo` | `samuelwhg/dsh-lceda` | `lceda_report submit` 上报到的 GitHub `owner/name`；留空即关闭上报 |
| `allowGuiConcurrent` | `false` | 允许 GUI 会话存在时写操作（危险） |

文档 id 就是 `eda.dmt_EditorControl.openDocument` 要的 id，无头 CLI 无法凭空生成——但
`.eprj3` 是纯 JSON，不用开 GUI 也能读：文件里 `profile.pcbs` / `profile.sheets` 的键名就是
这两个 id（有多块板 / 多页时取第一个）。配置非法会在加载时报出字段路径，例如
`$.invokeTimeoutMs expected number but got nope`。

### 配置放在哪

| 内容 | 项目级 | 全局（profile） |
| --- | --- | --- |
| 用哪个工程 | 会话工作区里唯一的 `.eprj3`（**优先**，换工程只需换会话目录） | bundle 行上的 `projectPath`（工作区里没有或有多个工程时的兜底） |
| 两个技能（`lceda-dev` / `lceda-init`） | `<工程>/.dsh/skills/<名>/SKILL.md`（或 `.agents/skills/…`）优先，盖过随包那份 | 装在包里，安装时注册进内存 |
| 十一个工具 | — | profile |
| MCP server | 不用：插件直接调 `lceda-pro` 自己的 CLI，不写 `.dsh/mcp.json` | — |

DSH 没有「项目级插件配置」这种文件：工程靠「会话在哪里跑」选定，其余都在上面那条 profile 行里。
也没有随包发预设：装好 bundle 就把工具和技能注册到整个 profile，任何 agent 都能直接用。

## 5 分钟首次跑通

1. 先按上一节补齐环境（对模型说「配置 lceda 环境」），然后在工程文件夹里开会话——工作区里只有一个 `.eprj3` 就不用配；有多个再按上面设 `projectPath`（`exePath` 留空即可，除非 LCEDA 装在非常规位置——找不到 exe 时 `lceda_session list` 会把搜过的路径全列出来）。
2. `lceda_session` `{ "action": "list" }` —— 确认 CLI 握手，此时还没开会话。
3. `lceda_session` `{ "action": "open" }` —— 无头打开工程，返回 `sessionId`。
4. `lceda_run` `{ "code": "return Object.keys(eda).filter(k => k.startsWith('pcb_'))" }` —— 看你装的编辑器版本的 PCB API 面。
5. `lceda_run` `{ "doc": "pcb", "code": "<真正要做的>" }` —— 之后按 skill 的工作流走。

若第 4 步返回空列表：编辑器版本与预期不同，先 `lceda_session` `{ "action": "clean" }`
再试（僵尸会话会让 `getAll` 返回 `null`）。

## 工具

| 工具 | 作用 |
| --- | --- |
| `lceda_setup` | 探测本机 LCEDA / Java / Freerouting / SES 目录 / 工程，把仍为空的配置字段填好（首次安装、换机器时跑；随插件的 `lceda-init` 技能会调它） |
| `lceda_session` | 无头会话 `open` / `list` / `close` / `clean`；从不碰用户 GUI 会话 |
| `lceda_run` | 跑编辑器 JavaScript（`doc=pcb\|sch` 先打开并等待文档就绪） |
| `lceda_export` | 导出 Gerber / BOM / 坐标 / 装配图（UTF-16LE CSV 已解码） |
| `lceda_rules` | 读布线器实际看到的规则，或写入「布线就绪」预设（按网络类别的线宽、间距下限、过孔盘径/孔径）；规则名由数值生成，重跑不会重复建 |
| `lceda_route` | `clearRouting`（`keepExisting` 时跳过）→ DSN → Freerouting → 导入 SES → 保存；导入 0 轨直接报错，不算成功 |
| `lceda_check` | `drc`、与期望 JSON 比对焊盘网表、焊盘/走线/过孔连通性（`full: true` 返回全量） |
| `lceda_pour` | 重建铺铜或设置连接方式 |
| `lceda_sch_wire` | 在精确引脚热点上画原理图导线 |
| `lceda_sch_netlist` | 编译原理图网表 |
| `lceda_report` | `list` 看已记录故障、`submit` 用你自己的 `gh` 上报、`solve` 记下解决办法 |

真正传给 Freerouting 的只有四样：每个网络类的线宽、间距、过孔焊盘/孔径、层类型（都装在
DSN 里）。网对网规则、区域规则、差分对、等长组只影响 LCEDA 自己的 DRC，所以 `lceda_rules`
只写线宽/间距/过孔，其余留给 GUI。默认预设：信号 0.2 mm、电源 0.5 mm、地 0.3 mm、间距
0.15 mm、过孔 0.6/0.3 mm。有些构建在 headless 下 `pcb_Drc` 没有画布订阅：这时 read/apply 返回
`available: false` 而不是报错，规则改到 GUI 里设（设计 → 规则），或用板子现有规则直接布线。

长列表只回「条数 + 前几行」，全量落在 `<workDir>/reports/`；前几行不够时加
`full: true`。每次写完都要读回核对：导入没有落地任何走线是错误，不是部分成功。

出厂 `lceda-dev` skill 带工作流顺序与红线（GUI 占用工程时不做写操作、勿整文件覆盖
板文件（`.epcb2`）、内层有信号时不铺实心铜、`importChanges` 后必核对全部焊盘网表、
符号/泪滴/对话框交回 GUI）。

## API 面与能力范围

LCEDA Pro 没有完整公开插件 SDK，本插件是通过 JavaScript 驱动编辑器内的 `eda` 对象，
只保证下列 API 家族可用——已在 **LCEDA Pro 4.1.99.7adca3d2** 上逐个核对存在。编辑器自带
权威查询，比这张表更准：`lceda-pro doc api` 列类、`lceda-pro doc api --class-name PCB_Drc`
列某类方法、`lceda-pro --search <词>` 模糊找命令，见
<https://prodocs.lceda.cn/storage/texts/api/guide/cli-for-ai.md>。本表只列插件实际用到的：

| 家族 | 用到的调用 |
| --- | --- |
| 编辑器 / 文档 | `dmt_EditorControl.openDocument`、`waitForDocumentReady`；`pcb_Document.save` / `clearRouting` / `importAutoRouteSesFile`；`sch_Document.save` |
| 图元 | `pcb_PrimitiveComponent.getAll` / `getAllPinsByPrimitiveId`、`pcb_PrimitiveLine.getAll`、`pcb_PrimitiveVia.getAll`、`pcb_PrimitivePour.getAll`、`sch_PrimitiveWire.create` |
| 检查 | `pcb_Drc.check` / `getDrcResult` / `getCurrentRuleConfiguration` / `overwriteCurrentRuleConfiguration` |
| 网表 / 制造 / 文件 | `sch_Netlist.getNetlist`、`pcb_ManufactureData.getDsnFile` 及导出入口、`sys_FileSystem.readFileFromFileSystem` |

其余都不在范围内：符号创建、改封装引用、泪滴和部分对话框只能在 GUI 做，工具会返回
handoff 而不是假装成功。`lceda_run` 能执行任意编辑器 JS，所以表外的调用在你的构建上
也许能跑，但没有任何保证——先探测
（`lceda_run {"doc":"pcb","code":"Object.keys(eda)"}`），方法不存在就当不可用。
LCEDA Pro 升级可能改名或移除这些调用；工具开始报 `... is not a function` 就是这个信号。

## 红线

这些不是风格建议，违反一条就会毁掉真实板子。同一份清单也随 `lceda-dev` skill 下发，
模型动手前就能看到。

1. **GUI 开着工程时不做写操作。** `.eprj3` 是双向同步的——编辑器和插件会互相覆盖对方的保存。
2. **勿整文件覆盖板文件（`.epcb2`）。** 只在部分 revision 里存在的对象（约束、封装、
   手工几何）会随整文件写丢掉；要改就按行块 splice。
3. **`importChanges`（原理图更新 PCB）后必须用 `lceda_check nets` 核对全部焊盘网表。**
   符号脚序错会打乱 PCB 网络；非极性电容 sch/pcb 脚 1/2 相反只是外观问题，别为它跑
   `importChanges`。
4. **内层有信号走线时不铺实心铜**（会短路）。GND 靠顶/底铺铜 + 回流孔；TH GND 焊盘若留了
   隔离环，需要一小段走线桥接到既有 GND 过孔。
5. **headless 做不了全部**：符号创建、改封装引用、泪滴、部分 GUI 对话框——工具会返回说明
   交给 GUI，不会假成功。
6. **每个信号过孔旁边补 GND 回流孔**；铺铜前先做泪滴（GUI：工具→泪滴）。

## 权限

声明能力：`tools:register`、`fs:read`、`fs:write`、`subprocess`。

- 读工程文件；写 `workDir` 下的产物（DSN、SES、导出的 CSV 与生产文件）以及
  `sesDirWin` 下的 `.ses` 副本。
- 启动 LCEDA 专业版 exe；`lceda_route` 还会起 `java -jar freerouting.jar`。二者都用
  argv 数组（不经 shell）启动，带超时，超时即杀。
- 会改设计：`lceda_run`、`lceda_route`、`lceda_pour`、`lceda_sch_wire` 都会保存文档。
  工程请放版本管理。
- 无网络收发、不读凭据、不改 prompt：`dsh.labels` 故意为空。`lceda_report submit`
  调的是**你自己**已登录的 `gh`，插件从不持有 GitHub token。
- 收回权限：卸载插件，或在 profile 里禁用该行。

## 问题上报

顺序是「先借鉴，再把问题+解法一起反哺」，且不会自己外发任何东西。

1. **自动记录。** 每个 `lceda_*` 工具都套了故障记录器。失败原因不属于配置问题（自带
   修法的报错，例如缺 `projectPath`，不会被记成噪音）时，会在 `<workDir>/issues/<id>.json`
   落一条记录，工具报错里同时给出这个 id。落盘前先脱敏：家目录变 `~`、绝对路径变
   `<path>`、`ghp_*` / `github_pat_*` 变 `<token>`；入参同样截断并脱敏。
2. **先查再调。** `lceda_report { "action": "search", "id": ... }` 两边都查：本地记录
   （连同别人已记下的解法）和上游 Issues（`gh issue list --search <工具名+报错关键词>`）。
   查到带解法的就用它，别重复踩。
3. **再解决。** `{ "action": "solve", "id": ..., "note": "原因 + 怎么修好的" }` 把解法
   存回这条记录。
4. **最后只反哺一次。** `{ "action": "submit", "id": ... }` 先在上游搜同类：命中就把你的
   解法作为评论贴到那个 issue（不重复开），没命中才新建一条，正文同时带报错、调用、
   环境**和**有效解法。两种情况记录里都会留下 issue URL。

没装 `gh` 也不会坏——安装提示第 2 步就是为这个准备的：Windows 用
`winget install --id GitHub.cli`，WSL/Linux 用 `sudo apt install gh`（或把 release tarball
放进 `~/.local/bin`），macOS 用 `brew install gh`，然后执行一次 `gh auth login`；插件在缺
`gh` 时给出的提示也会带上当前平台该跑的那条命令。除此之外：`search` 返回浏览器搜索链接，`submit` 返回预填好的
`github.com/.../issues/new?title=…` 链接——不用 token，插件自己不发任何网络请求。装了
`gh` 就走你已登录的身份，插件从不持有凭据。

`reportRepo`（默认 `samuelwhg/dsh-lceda`，留空即关闭上游那半）决定第 2、4 步去哪里查。

给 agent 的习惯：遇到故障先 `search`；确定解法、或同一故障出现两次，就提议 `submit`。

## 升级、回滚、卸载

```sh
dsh plugin --profile <profile> add dsh-lceda            # 升级到最新版
dsh plugin --profile <profile> add dsh-lceda@<版本号>   # 锁定 / 回滚
dsh plugin --profile <profile> remove dsh-lceda                                  # 卸载
```

卸载不会删你的产物：`workDir`（默认 `.dsh-lceda`）与 `sesDirWin` 下的副本仍在，自行清理。
先关会话（`lceda_session` `{ "action": "clean" }`）；重新加载插件也会关掉它自己开的会话。

## 排错

| 现象 | 下一步 |
| --- | --- |
| `LCEDA Pro not found: install it, or set config exePath ...` | 装 LCEDA 专业版，或把 `exePath` 指到 `lceda-pro.exe`（WSL `/mnt/d/…`，Windows `D:\…`）；报错里会列出探测过的每个盘根 |
| `cannot start "<exePath>" ... ENOENT` | 配置的路径不存在——改 `exePath`，或清空它回退自动探测 |
| `no single .eprj3 was found in the session workspace` / `found N .eprj3 files` | 把会话开到工程目录里，或传 `.eprj3` 路径；工作区确实有多个时设 `projectPath` |
| `config pcbUuid is not set` / `schUuid` | 为对应板/页设置文档 id（见「配置」） |
| `user GUI session open (...)` | 关 GUI，或明知 `.eprj3` 同步会覆盖再设 `allowGuiConcurrent: true` |
| 工具报 `... is not a function` | 你的 LCEDA Pro 版本改名或移除了该调用：先用 `lceda_run {"code":"Object.keys(eda)"}` 探测，见「API 面与能力范围」 |
| `getAll` 返回 `null` 或会话直接挂 | `lceda_session` `{ "action": "clean" }` 后重试；无头 canvas 订阅很脆 |
| DRC 把会话搞崩 | `lceda_check` 会回退到 `getDrcResult`；要权威报告在 GUI 里跑 `drc` |
| `lceda_rules` 返回 `available: false` | 这个构建 headless 下没有 `pcb_Drc` 订阅：规则去 GUI 设（设计 → 规则），或直接用板子现有规则 `lceda_route` |
| `lceda_route` 报 jar/java 缺失 | 设 `freeroutingJar`、`javaBin`，同一 shell 里 `java -version` 要能跑 |
| Freerouting 跑完仍有未布通网 | 调大 `routeTimeoutMs` / `passes`，或先手工布；Freerouting 不保留手画总线 |
| `board.ses` 没导入 | `sesDirWin` 必须是 Windows 编辑器能读到的路径（`D:\...` 或 `/mnt/d/...`，不能只在 WSL 里） |
| 写操作被拒 | 有 GUI 会话占着工程——这是护栏，不是 bug |

## 开发

```sh
pnpm install
pnpm build        # tsdown → lib/（不入库，npm publish 前由 prepublishOnly 构建）
pnpm test         # vitest
npx tsc --noEmit
npm_config_cache="$PWD/.npm-cache" npx -y dsh-standards@1.6.12 check . --scope entry --entry-claim static --no-exec --host-version 0.2.2-rc.3
```

## 能力声明说明（DSC-11.5）

`fs:read`、`fs:write`、`subprocess` 是真在用才声明，但走的是 `node:fs` /
`node:child_process` 直连（导出解码到 WSL 目录、启动 Windows LCEDA CLI 与 Freerouting
JVM），不是静态扫描认的 `ctx.fs` / `ctx.subprocess` 缝。缝可见的触发点是 `tools:register`
与 skill 注册。声明保留：它是准确的，DSH 的权限预检也依赖它。
