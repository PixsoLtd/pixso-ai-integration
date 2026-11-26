# 更新日志

中文 | [English](CHANGELOG.md)

记录插件版本及其对应的 Pixso 版本。

## v1.0.18

Pixso: 3.0.10

### 体验优化
- 「读取 DSL」技能补充了下载示例：临时链接没有后缀时，按实际导出格式指定文件名。

## v1.0.17

Pixso: 3.0.10（2026-11-12）

### 体验优化
- 技能改为面向收敛后的 14 个可发现 Pixso MCP 工具：`get_mcp_server_info`、`get_design_context`、`get_metadata`、`fetch_context`、`query_nodes`、`apply_design`、`eval_script`、`get_node_dsl`、`get_export_image`、`get_screenshot`、`read_component_config_data`、`code_to_design`、`get_prototype_context` 和 `apply_prototype_interactions`。旧版 `design_to_code` 与 `refine_generated_code` 已下架，技能与随包参考不再指向它们或其旧版文件。设计转代码仅以 `get_design_context` 为入口，只有该工具确实不可用（未提供、未注册、`Method not found`、未实现）或返回不可用结果时，才用 `pixso-read-dsl` 的节点 DSL 结合 `get_screenshot` 兜底；节点转换失败、权限错误或资源下载失败不触发兜底。Remote MCP 运行在沙箱无头浏览器中，暴露相同的可发现集合（含握手工具）。设计编辑与读 DSL 改用文档化的 `eval_script` 配方读取变量、样式、组件、页面与评论，不再调用已下架的读取工具。`read_component_config_data` 保留在工具面：其组件族数据来自宿主 DSL/D2C 管线（`componentNormName`/`aliasName`/`propDefMap`/`attr`/`subLayers`），`eval_script` 无法等价重建。
- 明确 `eval_script` 支持读写：只读与预览文件可执行读脚本，写 API 在只读/预览下会被宿主拒绝；画布编辑优先 `apply_design`，DSL 无法表达时才使用 `eval_script`；配方覆盖切换文件后变量读取瞬时失败的重试与评论读取作用域。
- 将已下架 `load_guidelines`、`list_style_tags`、`get_style_guide` 提供的指导内容随技能以 references 形式落盘；细化标签指南与纯旧版出码参考（旧版流程、资源处理、cleanup、HTML 框架中转、DSL 兜底配方）随 `design_to_code`/`refine_generated_code` 一并下架并删除。
- 订阅库样式值与变量值无需 import 即可读取：`eval_script` 提供 `pixso.getStylesInLibraryAsync` 读取整库样式内容，`pixso.teamLibrary.getAvailableLibraryVariableCollectionsAsync` / `getVariablesInLibraryCollectionAsync` 按模式读取库变量值。两者均为纯读，已在设计模式与预览下真机验证，因此删除旧的“只能 import”说明；import 仅保留为把样式/变量实体引入当前文件的语义。
- 组件配置与设计转代码完成迁移：组件配置以 `read_component_config_data` 为主路径生成解析配置，仅在该接口不可用时回退到 `eval_script` 组件枚举（fallback 脚本在同一 `get_mcp_server_info` 握手后调用 `eval_script` 枚举）。5 个技能现已全部面向 14 个可发现工具面，设计转代码不再包含旧版出码流程。

### 其他变更
- 5 个技能与兼容表均要求 `mcpSchema 3`，最低客户端仍为 Pixso 3.0.10。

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
