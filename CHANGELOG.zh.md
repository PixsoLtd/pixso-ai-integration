# 更新日志

中文 | [English](CHANGELOG.md)

记录插件版本及其对应的 Pixso 版本。

## v1.0.18

Pixso: 3.0.10（2026-11-11）

### 体验优化
- 技能改为面向收敛后的 15 个可发现 Pixso MCP 工具：`get_mcp_server_info`、`get_design_context`、`get_metadata`、`fetch_context`、`query_nodes`、`apply_design`、`eval_script`、`get_node_dsl`、`get_export_image`、`get_screenshot`、`read_component_config_data`、`code_to_design`、`refine_generated_code`、`get_prototype_context` 和 `apply_prototype_interactions`；`design_to_code` 保留为可按名字调用的隐藏兼容工具（运行时共 16 个）。Remote MCP 运行在沙箱无头浏览器中，暴露相同的可发现集合（含握手工具）。设计转代码默认使用 `get_design_context`，在新工具不可用时保留旧版 `design_to_code` 流程作为兜底。设计编辑与读 DSL 改用文档化的 `eval_script` 配方读取变量、样式、组件、页面与评论，不再调用已下架的读取工具。`read_component_config_data` 保留在工具面：其组件族数据来自宿主 DSL/D2C 管线（`componentNormName`/`aliasName`/`propDefMap`/`attr`/`subLayers`），`eval_script` 无法等价重建。
- 明确 `eval_script` 为只读级工具：只读与预览文件可执行读脚本，写 API 在预览下会被宿主拒绝，画布写入仍优先 `apply_design`；配方覆盖切换文件后变量读取瞬时失败的重试与评论读取作用域。
- 将已下架 `load_guidelines`、`list_style_tags`、`get_style_guide` 提供的指导内容随技能以 references 形式落盘；出码细化标签指导仍以静态 references 提供，`refine_generated_code` 保留用于用户明确选择的细化项。
- 订阅库样式值与变量值无需 import 即可读取：`eval_script` 提供 `pixso.getStylesInLibraryAsync` 读取整库样式内容，`pixso.teamLibrary.getAvailableLibraryVariableCollectionsAsync` / `getVariablesInLibraryCollectionAsync` 按模式读取库变量值。两者均为纯读，已在设计模式与预览下真机验证，因此删除旧的“只能 import”说明；import 仅保留为把样式/变量实体引入当前文件的语义。
- 组件配置与设计转代码完成迁移：组件配置以 `read_component_config_data` 为主路径生成解析配置，仅在该接口不可用时回退到 `eval_script` 组件枚举（fallback 脚本在同一 `get_mcp_server_info` 握手后调用 `eval_script` 枚举）。设计转代码改用 `eval_script` 配方解析组件集变体，细化标签指导读取 `references/refine-tags.md`。5 个技能现已全部面向 15 个可发现工具面。

### 其他变更
- 5 个技能与兼容表均要求 `mcpSchema 3`，最低客户端仍为 Pixso 3.0.10。

## v1.0.17

Pixso: 3.0.10（2026-11-10）

### 体验优化
- 技能与收敛后的 Pixso MCP 工具集对齐：资源读取改用 `read_variables` / `read_styles` / `read_components`，截图改用单节点 `get_screenshot` 并重写截图预算，每个技能开头新增 `get_mcp_server_info` 会话握手；缺失 `schemaVersion` 时只告警、不阻断读取。
- 组件配置的 fallback 脚本按新的 `read_components` 返回结构读取组件清单，输出组件集及其变体轴，不再依赖已下架的组件字段。
- 设计编辑写入优先使用单点专用工具与 `apply_design`，`eval_script` 降为兜底，并补充网格样式绑定写法。

### 其他变更
- 在各插件清单中声明 `requires`（`pixso >= 3.0.10`、`mcpSchema 2`），并在根目录与两个分发包新增 `COMPATIBILITY.md`。

## v1.0.16

Pixso: 3.0.9

### 新增功能
- 新增本地、远程 MCP 智能交互技能，支持智能添加、修改、删除、目标确认和有序批处理；远程读取按来源页面对齐，预设缓动由工具生成曲线。

## v1.0.15

Pixso: 3.0.7

### 体验优化
- Remote 设计转代码支持保存内联代码和图片、按需获取代码引用的 SVG/PNG 图层，并记录字体需求，不再要求下载字体。
- 根据实际返回数据选择资源处理流程，保留原有 Desktop 下载流程。

## v1.0.14

Pixso: 3.0.6

### 新增功能
- D2C+ 出码优先使用项目 `.pixso` 工作区中的组件解析配置

## v1.0.13

### 体验优化
- 设计追问后的结果会保留链接，方便跳回生成的设计

## v1.0.12

### 体验优化
- 编辑设计前先确认本地 MCP 意图，避免问错或改错

## v1.0.11

### 新增功能
- 支持读取节点 DSL 以及变量、样式、组件引用；设计转代码失败时可走这条路径回退

## v1.0.10

### 新增功能
- 组件配置支持 props 别名，并可用专用接口读取当前文件的组件数据

## v1.0.9

### 其他变更
- 补充 Codex、Claude Code、Cursor、Gemini CLI 的安装和使用说明

## v1.0.8

### 新增功能
- 可从当前 Pixso 文件生成 Design-to-Code 组件解析配置，并提供 `/pixso-d2c-plus-config`
- 设计创建和编辑改为统一流程：复杂需求先追问，再用 `apply_design` 写画布

## v1.0.2

### 体验优化
- 网页导入必须先在本地采集页面；采集失败不会悄悄改成近似重建

## v1.0.1

### 新增功能
- 支持设计转代码、把网页或 HTML 导入 Pixso，以及在画布上创建和编辑设计

### 体验优化
- 一般设计创建走设计编辑；网页、HTML 或 ZIP 导入才走导入通道
