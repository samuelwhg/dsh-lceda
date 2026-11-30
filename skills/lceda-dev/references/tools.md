# 工具用法与坑（按需读：用某个工具之前看它那一条）

## 工具选择
- 环境：`lceda_setup` 探测本机并填补空配置（首次安装、换机器、换 LCEDA 装法、`lceda_route` 报缺 `freeroutingJar`/`sesDirWin` 时）；它只填空字段，写完 profile 重载一次。找不到的东西会被列出来（需要人装/指路径），别自己猜路径硬写。
- 会话：`lceda_session` open/list/close/clean。**动手前先 clean**：zombie headless 会话会让 getAll 返回 null，或让文档永远 `notLoaded`（`openDocument` 还给 tab，状态不前进；就绪探测现在会直接报这个原因）。
- 任意编辑器操作：`lceda_run`（doc=pcb|sch 先用 getDocumentReadyState 探测，就绪即返回；没就绪才 openDocument 重试，整段约 0.6s 而不是 30s）。代码里**自己校验业务结果并 throw**——envelope ok:true 只代表代码跑完。
  返回 `null` 的报错（`Cannot read properties of null`）多半是画布类型不对（原理图页上调 `pcb_*`、板子上调 `sch_*`）或对象已不存在，工具会补这句提示；先 `lceda_session list` 确认当前文档。
- 原理图接线：`lceda_sch_wire`（导线端点必须精确等于引脚 x,y 热点）；连通性以 `lceda_sch_netlist` 编译网表为准，**pin.net 只反映网络标签**。
- 布线前先定规则：`lceda_rules` read 看布线器实际拿到的线宽/间距/过孔，`apply` 写入预设（信号 0.2/电源 0.5/地 0.3mm、间距 0.15mm、过孔 0.6/0.3mm；规则名由数值生成，重跑幂等）。**请求不等于生效**：看 apply 返回的 `applied.after` 和 `saved`，那才是写回后的真实规则状态。只有线宽、间距、过孔 padstack、层类型进 DSN 被 Freerouting 使用，网对网/区域/差分/等长规则只影响 `lceda_check drc`。
  有些构建 headless 下 `pcb_Drc` 根本没有订阅（报「主题消息在对应的画布内没有相关订阅」）：这时 read/apply 返回 `available: false` + hint，不会记 issue——规则得在 GUI 里设（设计 → 规则），或直接用板子现有规则 `lceda_route`；别把它当链路断了。
- 布线：`lceda_route`（clearRouting→DSN→Freerouting→SES）。**预画总线不会被 Freerouting 保留**：先布通再删指定网旧线、重画平行总线；要在已有走线上补布用 `keepExisting: true`（不 clearRouting）。**导入 0 轨是失败**——工具会抛错，别把「导入成功」当布好，按报错里的 log/ses 路径查。
- 铺铜：`lceda_pour` rebuild / connectMode。**create 不填充**，必须 rebuildCopperRegion；connectMode 0=不连接 1=十字 2=实心，持久化只能单参 overwriteCurrentRuleConfiguration(c)。
- 核对：`lceda_check` drc/nets/conn（长列表只回条数+前几行，全量在 `<workDir>/reports/`，需要全量加 `full: true`）。headless 的 pcb_Drc.check 可能崩会话（工具已回退 getDrcResult）；**conn 不计铺铜**，纯铺铜连接的 GND 焊盘读作孤立属预期；headless create 的线/孔网表绑定可能失效→对全部 line/via 跑 modify(id,{net:同名}) 重绑后 DRC 才准。
- 导出：`lceda_export`（CSV 自动 UTF-16LE→UTF-8）。
- 故障：意外报错已自动落进 `<workDir>/issues` 并在错误里给出 id。**先 `lceda_report { "action": "search", "id": ... }`**——本地和上游 Issues 都查一遍，查到带解法的直接照做；没有就自己调，修好后 `{ "action": "solve", "id": ..., "note": "原因+改法" }`；最后 `{ "action": "submit", "id": ... }` 把问题+解法一起反哺（命中同类会折叠成评论，不重复开；先问用户一句）。没装 `gh` 会给预填链接（Windows `winget install --id GitHub.cli` / WSL `sudo apt install gh` / macOS `brew install gh`，再让用户 `gh auth login` 一次——凭据始终在用户手里）。配置类报错（带 README 锚点）不用上报，按提示改配置。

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
