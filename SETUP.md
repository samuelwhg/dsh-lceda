# dsh-lceda 安装与验收

第一次装这个插件的检查表——给用户，也给替用户装的 agent。工具清单、API 面、红线在
[README-zh.md](README-zh.md)；这份只管「装上、配好、验证能跑」。

## 1 前置条件

| 项 | 要求 | 怎么确认 |
| --- | --- | --- |
| DSH | >= 0.2.2（Cordis 4）、Node >= 22.19 | `dsh --version`、`node --version` |
| LCEDA 专业版 | 装在 **Windows** 上；本插件的 API 表按 **4.1.99.7adca3d2** 核对 | `"<exe>" --help` 会打印 `JLCEDA Pro <版本>` |
| DSH 宿主 | Windows 原生桌面端 **或** WSL，都支持 | — |
| 工程 | 一个 `.eprj3` 文件 | 文件存在即可 |

可选，只在用对应功能时需要：

| 项 | 谁需要 | 说明 |
| --- | --- | --- |
| Java | `lceda_route` | `java -version`；本机在 Temurin 25 上验过 |
| Freerouting jar + SES 目录 | `lceda_route` | 见下节「自动化布线的环境」 |
| 已登录的 `gh` | `lceda_report submit` | 没装也能用，只是 submit 返回预填好的 issue 链接 |

插件自身不发网络请求。

### 自动化布线（`lceda_route`）的环境

一次布线是：导出 DSN → `java -jar freerouting.jar -de board.dsn -do board.ses -mp <passes>
--gui.enabled=false` → 把 SES 拷到 Windows 可见目录 → LCEDA 导入。jar 和 SES 目录在两侧，
约束不一样：

- **jar 在 DSH 这一侧读**——WSL 里是 Linux 的 `java` 去读它，所以放在 Linux 文件系统里
  （不要放 `/mnt/*`，跨盘 I/O 慢）。放插件自己的目录，别放别的插件的目录：
  `~/.local/share/dsh-lceda/freerouting/freerouting-<版本>.jar`。宿主是原生 Windows 时
  改成 `D:\tools\freerouting\freerouting-<版本>.jar` 这类本机路径。
  jar 从 [freerouting releases](https://github.com/freerouting/freerouting/releases) 下，
  64MB，不进仓库也不进 npm 包。
- **SES 目录在 Windows 那一侧读**——LCEDA 是 Windows 程序，从它导入 SES，所以必须是
  Windows 可见目录，且单独一个、不和工程混：例 `D:\lceda-ses`（WSL 下插件自动翻译成
  `/mnt/d/lceda-ses`）。
- `javaBin` 默认 `java`。**不要**指成 `java.exe`——那会变成 Windows 进程去读一个 Linux
  路径上的 jar。

配置写进 `<profile>/cordis.patch.yml` 已有的 `id: dsh-lceda` 行：

```yaml
config:
  freeroutingJar: /home/<你>/.local/share/dsh-lceda/freerouting/freerouting-2.5.0.jar
  sesDirWin: D:\lceda-ses
```

jar 放 WSL 侧自己的目录（别放 `/mnt/*`：那是 Windows 文件系统，读起来慢），SES 目录放
Windows 能读到的盘；`lceda_setup` 探测到 jar 时会自动填这个字段。

**第一次验证**：先把工程复制一份备份，在副本上 `lceda_route {"passes":5}`，看返回的
`tracks` / `vias` 是否为正、`unrouted` 是否合理。失败时看返回里 `log` 指向的
`freerouting.log`：起不来是 `javaBin` 指错了；跑超时调 `routeTimeoutMs`（默认 900000，
15 分钟）；导入 0 条线通常是 SES 没落到 Windows 目录。

## 2 安装

```sh
# 从 npm（发行包自带 lib/，安装不跑构建脚本）
dsh plugin --profile <profile> add dsh-lceda

# 或从本地检出（先构建）
cd /path/to/dsh-lceda && pnpm install && pnpm build
dsh plugin --profile <profile> add /path/to/dsh-lceda
```

`dsh plugin` 只是把参数转发给该 profile 目录里的 pnpm，所以 `list`、`why`、`remove` 同样可用。

装完 bundle 自带的 `cordis.patch.yml` 会插入 `id: dsh-lceda` 那一行，十一个 `lceda_*` 工具和
`lceda-dev` / `lceda-init` 两个 skill 随之出现——不要手加第二行。

重启之后说一句「配置 lceda 环境」（见 §4）：模型调随插件装的 `lceda-init` 技能/`lceda_setup` 工具探测本机并补齐配置，多数情况不用手工配。

## 3 重启

宿主插件和 skill 都在**进程启动时**加载，装完必须重启该 profile：

- `dsh web` 起的：前台 `Ctrl+C`，重新执行 `dsh web`
- 桌面端：退出后重新打开

## 4 配置：先说「配置 lceda 环境」，多数情况什么都不用写

重启 profile 后在会话里说「配置 lceda 环境」（也可以说「初始化 lceda」）——**没有 `/lceda-init`
这种命令**，`/` 菜单里只列命令、不列技能，用中文说就行：模型加载随插件安装的
`lceda-init` 技能、调用 `lceda_setup` 工具，探测本机的 LCEDA exe、Java、Freerouting jar、
Windows 可见的 SES 目录和当前工作区的 `.eprj3`，把**仍然为空**的配置字段写进 profile 里
`id: dsh-lceda` 那一行（已填的不动），然后报告结果与待办并带你做四项验收——没问题就到此为止，
下面只是它写不进去时需要手工补的情况。

默认行为：

- 会话开在工程目录 → 自动用那里**唯一**的 `.eprj3`
- `exePath` / `spawnCwd` 留空 → 按各盘 `Program Files{, (x86)}\lceda-pro` 自动探测
- `pcbUuid` / `schUuid` 留空 → 自动取工程里的第一块板 / 第一张原理图页

只有这三种情况要写配置。写进 `<profile>/cordis.patch.yml` 里**已有**的 `id: dsh-lceda` 行
（合并进那一行，绝不要新加一行）：

| 情况 | 键 |
| --- | --- |
| 工作区里有多个工程，或工程不在会话目录之间切换 | `projectPath`（Windows 形式 `D:\...`；只在工作区里没有/有多个工程时生效，不会压过会话工作区） |
| LCEDA 装在非常规位置 | `exePath`（WSL `/mnt/d/...`，原生 `D:\...`） |
| 要用 `lceda_route` | `freeroutingJar`、`sesDirWin`（Windows 可见），可选 `javaBin`（默认 `java`） |

完整键表和默认值见 [README-zh.md 的配置一节](README-zh.md#配置)。

## 5 验收：按顺序，全绿再动设计

| # | 调用 | 期望 |
| --- | --- | --- |
| 1 | `lceda_session {"action":"list"}` | 有回应；失败时错误会列出探测过的每个路径 |
| 2 | `lceda_session {"action":"open"}` | 返回 session id |
| 3 | `lceda_run {"code":"return Object.keys(eda).filter(k=>k.startsWith('pcb_')).length"}` | 正整数（PCB API 面） |
| 4 | `lceda_check {"mode":"conn"}` | 返回 pad / track / via 计数（只读） |
| 5 | `lceda_export {"kinds":["bom"]}` | `<workDir>/exports/` 落地 CSV（只读导出） |

任何一步不过，先 `lceda_session {"action":"clean"}` 再重试一次——残留会话是最常见原因。仍不过就把
原始报错贴出来：所有失败的报错都带下一步该干什么和 README 锚点，不要猜着改。

## 6 三个坑

- **LCEDA 的 GUI 算占用。** GUI 开着这个工程时插件拒绝写（`.eprj3` 双向同步，两边会互相覆盖）。
  关掉 GUI，或自担风险设 `allowGuiConcurrent: true`。
- **写操作会改 `.eprj3`，没有 undo。** `lceda_route`、GUI 里 `importChanges` 这类动手前，先把
  板文件或工程目录复制到 `backup-<日期>/`。
- **headless 会话会残留。** `lceda_session {"action":"list"}` 能看到，`clean` 回收。

## 7 升级 / 卸载

| 安装方式 | 升级 |
| --- | --- |
| npm | `dsh plugin --profile <profile> add dsh-lceda@latest`，然后重启 |
| 本地检出 | `git pull` →（依赖变了）`pnpm install` →（改了 `src/`）`pnpm build` → 重启 |

卸载：`dsh plugin --profile <profile> remove dsh-lceda`，然后重启。

版本核对：`npm view dsh-lceda version` 是最新发布版；已装版本看设置 → 插件里那一行。
