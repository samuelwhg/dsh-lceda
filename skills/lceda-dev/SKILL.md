---
name: lceda-dev
description: 嘉立创 EDA Pro（LCEDA）headless 开发流程与红线。当用户要在 LCEDA/嘉立创工程上改原理图、改 PCB、布线、铺铜、核对网表、导出生产文件（Gerber/BOM/坐标/装配图）时使用。配套工具 lceda_session/lceda_run/lceda_export/lceda_rules/lceda_route/lceda_check/lceda_pour/lceda_sch_wire/lceda_sch_netlist/lceda_report。
---

# LCEDA 开发（dsh-lceda）

本页只记操作顺序、验收判据与红线；工程路径不用手配：会话开在工程文件夹里，插件就用那里唯一的 `.eprj3`（有多个时才需要 `projectPath`）；`pcbUuid`/`schUuid` 留空时自动取工程文件里的第一块板 / 第一张原理图页。

## 从哪开始

| 现在的状态 | 第一步 | 算完的条件 |
|---|---|---|
| 刚进会话 / 上一轮留了会话 | `lceda_session clean` | 没有 zombie：getAll 不再返回 null、文档不再卡 `notLoaded` |
| 要改原理图 | `lceda_run` doc=sch 取引脚热点 → `lceda_sch_wire` | `lceda_sch_netlist` 对期望网表 0 失配 |
| 要改 PCB 走线/器件 | `lceda_run` doc=pcb（改前后各 `lceda_check nets` 一次） | 0 失配 |
| 要布线 | `lceda_rules` apply → `lceda_route` | tracks>0、unrouted=0、violations=0 |
| 要铺铜 | `lceda_pour` rebuild | `lceda_check drc` 0 违例；conn 孤立只剩纯铺铜 GND（headless DRC 跑不动时以 nets+conn 为准并在答复里说明） |
| 要出板 | `lceda_check all` → `lceda_export` | 上面几条全绿，导出文件非空 |
| 工具报错 | `lceda_report search` | 拿到解法，或自己修好后 `solve` |

一次完整改版走这条线：clean → 改设计 → `lceda_sch_netlist` 核对 →（GUI importChanges 后）`lceda_check nets` → `lceda_rules apply` → `lceda_route` → 重画总线/回流孔/重绑 → `lceda_pour rebuild` → `lceda_check drc/conn` → `lceda_export` → 保存并提交设计变更。

**一步不绿就停下修，别带着坏基底往下做**：网表错着布线等于白布，网表错着铺铜等于白铺。

跟用户汇报时结论只说三选一：**全绿** / **哪条没绿**（带 `<workDir>/reports/` 里的具体数字）/ **测不了**（说明为什么、哪一步要他在 GUI 里做）。别把没测过的说成测过了；用户问「是不是好了」时，先把问题复述成可检验的判据（哪块板、哪个指标、阈值），再跑一次同一条命令对比。

## 重跑语义

| 操作 | 再跑一次会怎样 |
|---|---|
| `lceda_rules apply`（同数值） | 幂等，no-op |
| `lceda_pour rebuild` | 幂等，重新填充 |
| `lceda_check` / `lceda_export` / `lceda_sch_netlist` / `lceda_session list` | 只读 |
| `lceda_run` | 看代码；写操作自己保证幂等（先 getAll 查再改，别盲目 create） |
| `lceda_sch_wire` | **非幂等**：每次新建导线，重跑前先查已有导线，否则叠出重复线 |
| `lceda_route` | **非幂等且破坏性**：默认先 clearRouting 删光旧走线；只在已有走线上补布用 `keepExisting: true` |
| GUI importChanges | **破坏性**：重排全部焊盘网络，做完必须 `lceda_check nets` |

## 什么时候先问用户

- 直接做：只读查询、`lceda_check`、`lceda_export`、建/关会话、规则读取。
- 先说一句再动手：`lceda_route`（会清掉旧走线）、GUI 里 importChanges（会重排网表）、`lceda_report submit`（发到 GitHub）。
- 工具自己会拒的场景不必再问，按报错处理：用户 GUI 开着时的写操作、跑不了的 headless 操作（返回 handoff 交用户 GUI）。

## 工具选择
- 会话：`lceda_session` open/list/close/clean。**动手前先 clean**：zombie headless 会话会让 getAll 返回 null，或让文档永远 `notLoaded`（`openDocument` 还给 tab，状态不前进；就绪探测现在会直接报这个原因）。
- 任意编辑器操作：`lceda_run`（doc=pcb|sch 先用 getDocumentReadyState 探测，就绪即返回；没就绪才 openDocument 重试，整段约 0.6s 而不是 30s）。代码里**自己校验业务结果并 throw**——envelope ok:true 只代表代码跑完。
- 原理图接线：`lceda_sch_wire`（导线端点必须精确等于引脚 x,y 热点）；连通性以 `lceda_sch_netlist` 编译网表为准，**pin.net 只反映网络标签**。
- 布线前先定规则：`lceda_rules` read 看布线器实际拿到的线宽/间距/过孔，`apply` 写入预设（信号 0.2/电源 0.5/地 0.3mm、间距 0.15mm、过孔 0.6/0.3mm；规则名由数值生成，重跑幂等）。只有线宽、间距、过孔 padstack、层类型进 DSN 被 Freerouting 使用，网对网/区域/差分/等长规则只影响 `lceda_check drc`。
- 布线：`lceda_route`（clearRouting→DSN→Freerouting→SES）。**预画总线不会被 Freerouting 保留**：先布通再删指定网旧线、重画平行总线；要在已有走线上补布用 `keepExisting: true`（不 clearRouting）。**导入 0 轨是失败**——工具会抛错，别把「导入成功」当布好，按报错里的 log/ses 路径查。
- 铺铜：`lceda_pour` rebuild / connectMode。**create 不填充**，必须 rebuildCopperRegion；connectMode 0=不连接 1=十字 2=实心，持久化只能单参 overwriteCurrentRuleConfiguration(c)。
- 核对：`lceda_check` drc/nets/conn（长列表只回条数+前几行，全量在 `<workDir>/reports/`，需要全量加 `full: true`）。headless 的 pcb_Drc.check 可能崩会话（工具已回退 getDrcResult）；**conn 不计铺铜**，纯铺铜连接的 GND 焊盘读作孤立属预期；headless create 的线/孔网表绑定可能失效→对全部 line/via 跑 modify(id,{net:同名}) 重绑后 DRC 才准。
- 导出：`lceda_export`（CSV 自动 UTF-16LE→UTF-8）。
- 故障：意外报错已自动落进 `<workDir>/issues` 并在错误里给出 id。**先 `lceda_report { "action": "search", "id": ... }`**——本地和上游 Issues 都查一遍，查到带解法的直接照做；没有就自己调，修好后 `{ "action": "solve", "id": ..., "note": "原因+改法" }`；最后 `{ "action": "submit", "id": ... }` 把问题+解法一起反哺（命中同类会折叠成评论，不重复开；先问用户一句）。没装 `gh` 会给预填链接（Windows `winget install --id GitHub.cli` / WSL `sudo apt install gh` / macOS `brew install gh`，再让用户 `gh auth login` 一次——凭据始终在用户手里）。配置类报错（带 README 锚点）不用上报，按提示改配置。

## API 面（只保证这些）
工具只调用已验证的 `eda.*`：`dmt_EditorControl.openDocument|waitForDocumentReady`、`pcb_Document.save|clearRouting|importAutoRouteSesFile`、`sch_Document.save`、`pcb_PrimitiveComponent/Line/Via/Pour.getAll`、`pcb_PrimitiveComponent.getAllPinsByPrimitiveId`、`sch_PrimitiveWire.create`、`pcb_Drc.check|getDrcResult|getCurrentRuleConfiguration|overwriteCurrentRuleConfiguration`、`sch_Netlist.getNetlist`、`pcb_ManufactureData.getDsnFile`、`sys_FileSystem.readFileFromFileSystem`。
表外 API 不保证存在：先用 `lceda-pro doc api [--class-name <类>]` 查当前构建的真实接口（会话内可 `Object.keys(eda)`）；报 `is not a function` 就是该版本改了接口，handoff 或回报版本，别换名字硬猜。上表已在 LCEDA 4.1.99.7adca3d2 核对。

## 红线
1. **用户 GUI 开着时不做写操作**（.eprj3 双向同步会互相覆盖）；工具默认拒写，除非配置 allowGuiConcurrent。
2. **勿整文件覆盖板文件（.epcb2）**：只在某些 revisions 里存在的对象（约束、封装、手工几何）会丢；合并用行块 splice。
3. **importChanges（从原理图更新PCB）后必须核对全部焊盘网表**（lceda_check nets）：sch 符号脚序错会打乱 PCB 网络；非极性电容 sch/pcb 脚 1/2 相反是 cosmetic，不要为它跑 importChanges。
4. **内层不铺实心铜**当内层有信号走线（会短路）；GND 靠顶/底铺铜+回流孔，TH GND 焊盘若留隔离环需短线桥接到既有 GND 过孔。
5. headless 做不了：符号创建/改封装引用/泪滴/部分 GUI 对话框 → 返回 handoff 说明交用户 GUI，不要假成功。
6. 信号过孔旁补 GND 回流孔；铺铜前泪滴（GUI：工具→泪滴）。
