---
name: lceda-dev
description: 嘉立创 EDA Pro（LCEDA）headless 开发流程与红线。当用户要在 LCEDA/嘉立创工程上改原理图、改 PCB、布线、铺铜、核对网表、导出生产文件（Gerber/BOM/坐标/装配图）时使用。配套工具 lceda_session/lceda_run/lceda_export/lceda_rules/lceda_route/lceda_check/lceda_pour/lceda_sch_wire/lceda_sch_netlist/lceda_report。
---

# LCEDA 开发（dsh-lceda）

本页只做两件事：告诉你**现在该干哪一步、干到什么算完**，以及**哪些事不能碰**。工具细节不在这里，用哪个再读哪篇，不要一次全读（路径相对本文件所在目录；项目里覆盖了本技能却没带 `references/` 时，用随包那份 `<插件目录>/skills/lceda-dev/references/`）：

- `references/tools.md` — 每个工具的用法、坑，和「重跑语义」（哪些幂等、哪些会叠线/清线）。**用某个工具前**读它对应那条。
- `references/api.md` — 已验证的 `eda.*` 白名单与版本核对办法。**写 `eda.*` 代码前**读。

工程路径不用手配：会话开在工程文件夹里，插件就用那里唯一的 `.eprj3`（有多个时才需要 `projectPath`）；`pcbUuid`/`schUuid` 留空时自动取工程文件里的第一块板 / 第一张原理图页。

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

**同一次改版全程用同一个会话**：一条改动就重开 `open` 要等约 90s，还会留下一份 headless 进程（下次 clean 才收）。会话只在开始时建、失败时重建。

**一步不绿就停下修，别带着坏基底往下做**：网表错着布线等于白布，网表错着铺铜等于白铺。也不许为了凑绿去放宽规则（降线宽/间距、少连一根凑数）——那是让检查变绿，不是让板子变对。

跟用户汇报时结论只说三选一：**全绿** / **哪条没绿**（带 `<workDir>/reports/` 里的具体数字）/ **测不了**（说明为什么、哪一步要他在 GUI 里做）。别把没测过的说成测过了；用户问「是不是好了」时，先把问题复述成可检验的判据（哪块板、哪个指标、阈值），再跑一次同一条命令对比。

导出全绿也只是**交付物生成成功**，不等于可以投产：CAM/工厂 EQ、打样测试是另一道，由用户或工厂确认。

## 什么时候先问用户

- 直接做：只读查询、`lceda_check`、`lceda_export`、建/关会话、规则读取。
- 先备份再动手：`lceda_route`（会清掉旧走线）、GUI 里 importChanges（会重排网表）——**先停下说一句**，并把板文件或整个工程目录复制到 `backup-<日期>/`。这两个操作没有 undo，插件里也没有还原工具。
- 发到外部先问：`lceda_report submit`（写进 GitHub Issue）。
- 工具自己会拒的场景不必再问，按报错处理：用户 GUI 开着时的写操作、跑不了的 headless 操作（返回 handoff 交用户 GUI）。

## 红线
1. **用户 GUI 开着时不做写操作**（.eprj3 双向同步会互相覆盖）；工具默认拒写，除非配置 allowGuiConcurrent。
2. **勿整文件覆盖板文件（.epcb2）**：只在某些 revisions 里存在的对象（约束、封装、手工几何）会丢；合并用行块 splice。
3. **importChanges（从原理图更新PCB）后必须核对全部焊盘网表**（lceda_check nets）：sch 符号脚序错会打乱 PCB 网络；非极性电容 sch/pcb 脚 1/2 相反是 cosmetic，不要为它跑 importChanges。
4. **内层不铺实心铜**当内层有信号走线（会短路）；GND 靠顶/底铺铜+回流孔，TH GND 焊盘若留隔离环需短线桥接到既有 GND 过孔。
5. headless 做不了：符号创建/改封装引用/泪滴/部分 GUI 对话框 → 返回 handoff 说明交用户 GUI，不要假成功。
6. 信号过孔旁补 GND 回流孔；铺铜前泪滴（GUI：工具→泪滴）。
