---
name: lceda-init
description: 嘉立创 EDA（LCEDA）插件首次配置：探测本机 LCEDA、Java、Freerouting 并补齐插件配置，然后做验收。用户说「配置 lceda 环境」「初始化」「装完不能用」「lceda_route 报缺 freeroutingJar/sesDirWin」时用。
---

# 首次配置（装完插件、换机器、换 LCEDA 装法之后）

先调 `lceda_setup`：它探测本机的 LCEDA exe、Java、Freerouting jar、SES 目录和当前工程的 `.eprj3`，只填**空着的**配置项，然后告诉 profile 会重载一次。你不用猜路径、不要手工改 `cordis.patch.yml`。

## 按结果往下走

- `wrote` 非空：配置已写入，profile 会重载一次（重启完你手上的会话还在）。告诉用户「已写入 <字段>，重启后直接生效」。
- `wrote` 为空：配置本来就齐，不要重复写、不要重装插件。
- `problems` 里的每一条要**原样转成给人操作的一句话**，别自己发挥：
  - 找不到 LCEDA exe → 确认装的是 LCEDA 专业版（不是标准版），仍找不到就 `lceda_session` `list` 看它搜过哪些路径，再让用户把安装目录告诉你、写 `exePath`。
  - 没 Java / jar 缺失 → 说明 `lceda_route` 要 JRE 17+ 和 freerouting jar，给下载地址（github.com/freerouting/freerouting/releases），其余工具不受影响。
  - 没有 SES 目录 → 在 Windows 侧建一个可见目录（如 `D:\lceda-ses`）写进 `sesDirWin`，别指 WSL 内部路径。
  - 没工程 → 工程由会话工作目录决定：让用户在工程文件夹里开会话，或写 `projectPath`（换工程要跟着改）。

## 验收四项（全绿才算能用）

1. `lceda_session` `{"action":"list"}` → 能回会话列表（不是报找不到 exe）。
2. `{"action":"open"}` → 回 session id（约 90s）。
3. `lceda_run` `{"code":"return Object.keys(eda).filter(k=>k.startsWith('pcb_')).length","doc":"pcb"}` → 正整数。
4. `lceda_check` `{"mode":"conn"}` 或导出 `lceda_export` `{"kinds":["bom"]}` → 有结果。

第 2 步失败就先 `{"action":"clean"}` 再重试一次；仍失败把原始报错贴给用户，别自己改工程文件。到此为止**不要动设计**：`lceda_check`/`lceda_export`/`lceda_sch_netlist` 只读；`lceda_run` 里的写操作、`lceda_pour`、`lceda_sch_wire`、`lceda_route` 会改文件，动手前先问。

配置改完要以新值生效，重启 dsh；之后照常提需求，改版顺序看 `lceda-dev` 技能。
