# 整体顺序与纪律（每次改版开工前读一次）

完整改版走这条线：clean → 改设计 → `lceda_sch_netlist` 核对 →（GUI importChanges 后）`lceda_check nets` → `lceda_rules apply`（headless 不可用时在 GUI 设规则） → `lceda_route` → 重画总线/回流孔/重绑 → `lceda_pour rebuild` → `lceda_check drc/conn` → `lceda_export` → 保存并提交设计变更。

**同一次改版全程用同一个会话**：一条改动就重开 `open` 要等约 90s，还会留下一份 headless 进程（下次 clean 才收）。会话只在开始时建、失败时重建。

**一步不绿就停下修，别带着坏基底往下做**：网表错着布线等于白布，网表错着铺铜等于白铺。也不许为了凑绿去放宽规则（降线宽/间距、少连一根凑数）——那是让检查变绿，不是让板子变对。

**汇报结论只说三选一**：全绿 / 哪条没绿（带 `<workDir>/reports/` 里的具体数字）/ 测不了（说明为什么、哪一步要用户 GUI 做）。别把没测过的说成测过了；用户问「是不是好了」时，先把问题复述成可检验的判据（哪块板、哪个指标、阈值），再跑同一条命令对比。

**导出全绿只是交付物生成成功**，不等于可以投产：CAM/工厂 EQ、打样测试是另一道，由用户或工厂确认。

**直接做 vs 先说一句**：只读查询、`lceda_check`、`lceda_export`、建/关会话、读规则——直接做；`lceda_route`（清除走线）、GUI importChanges（重排网表）、`lceda_report submit`（发到 GitHub）——先说一句。工具自己会拒的场景（用户 GUI 开着时写、跑不了的 headless）不用再问，按报错处理。
