---
name: lceda-dev
description: 嘉立创 EDA Pro（LCEDA）headless 开发流程与红线。当用户要在 LCEDA/嘉立创工程上改原理图、改 PCB、布线、铺铜、核对网表、导出生产文件（Gerber/BOM/坐标/装配图）时使用。配套工具 lceda_session/lceda_run/lceda_export/lceda_rules/lceda_route/lceda_check/lceda_pour/lceda_sch_wire/lceda_sch_netlist/lceda_report。
---

# LCEDA 开发（dsh-lceda）

本页只有**路由**和**红线**。细节按需读，一次只读一篇（路径相对本文件；项目里覆盖了本技能却没带 `references/` 时，用随包那份 `<插件目录>/skills/lceda-dev/references/`）：

| 什么时候读 | 读哪篇 |
|---|---|
| 开工前（每次改版一次） | `references/workflow.md` — 整体顺序、会话纪律、什么算绿、怎么汇报 |
| 用某个工具前 | `references/tools.md` 里它那一条 — 用法、坑、重跑语义 |
| 写 `eda.*` 代码前 | `references/api.md` — 已验证的白名单与版本核对 |

工程路径不用手配：会话开在工程文件夹里，插件就用那里唯一的 `.eprj3`（有多个时才需要 `projectPath`）；`pcbUuid`/`schUuid` 留空时自动取工程文件里的第一块板 / 第一张原理图页。

环境缺东西（`lceda_route` 报缺 `freeroutingJar`/`sesDirWin`）时调 `lceda_setup`（或让模型加载随插件装的 `lceda-init` 技能，用户说「配置 lceda 环境」也会触发它）：它探测本机并补齐配置。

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

## 红线
1. **用户 GUI 开着时不做写操作**（.eprj3 双向同步会互相覆盖）；工具默认拒写，除非配置 allowGuiConcurrent。
2. **勿整文件覆盖板文件（.epcb2）**：只在某些 revisions 里存在的对象（约束、封装、手工几何）会丢；合并用行块 splice。
3. **importChanges（从原理图更新PCB）后必须核对全部焊盘网表**（lceda_check nets）：sch 符号脚序错会打乱 PCB 网络；非极性电容 sch/pcb 脚 1/2 相反是 cosmetic，不要为它跑 importChanges。
4. **内层不铺实心铜**当内层有信号走线（会短路）；GND 靠顶/底铺铜+回流孔，TH GND 焊盘若留隔离环需短线桥接到既有 GND 过孔。
5. headless 做不了：符号创建/改封装引用/泪滴/部分 GUI 对话框 → 返回 handoff 说明交用户 GUI，不要假成功。
6. 信号过孔旁补 GND 回流孔；铺铜前泪滴（GUI：工具→泪滴）。
7. **不可逆操作前先留一份**：`lceda_route`（清掉旧走线）、GUI importChanges（重排网表）动手前先把板文件或整个工程目录复制到 `backup-<日期>/`——这两个操作没有 undo，插件里也没有还原工具。
