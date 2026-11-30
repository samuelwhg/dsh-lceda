# API 面（按需读：写 `eda.*` 代码之前看）

工具只调用已验证的这些方法：

- `dmt_EditorControl.openDocument|waitForDocumentReady|getDocumentReadyState`
- `pcb_Document.save|clearRouting|importAutoRouteSesFile`
- `sch_Document.save`
- `pcb_PrimitiveComponent/Line/Via/Pour.getAll`
- `pcb_PrimitiveComponent.getAllPinsByPrimitiveId`
- `sch_PrimitiveWire.create`
- `pcb_Drc.check|getDrcResult|getCurrentRuleConfiguration|getNetRules|overwriteCurrentRuleConfiguration|overwriteNetRules`
- `sch_Netlist.getNetlist`
- `pcb_ManufactureData.getDsnFile`
- `sys_FileSystem.readFileFromFileSystem`

`dmt_EditorControl.getDocumentReadyState` **必须带文档 uuid**：不带参数恒返回 `notLoaded`，会被误判成「文档没加载」。`readyPrelude` 已经按 uuid 调，手写代码时别漏参。

表外 API 不保证存在：先用 `lceda-pro doc api [--class-name <类>]` 查当前构建的真实接口（会话内可 `Object.keys(eda)`）；报 `is not a function` 就是该版本改了接口，handoff 或回报版本，别换名字硬猜。上表已在 LCEDA 4.1.99.7adca3d2 核对。
