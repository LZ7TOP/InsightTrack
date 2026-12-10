# 📜 InsightTrack 版本变更日志 (Changelog)

本项目所有重要变更均记录在此文件中。格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.0.0/) 规范。

---

## 🚀 [v2.0.0] - 2026-12-10

### ✨ Added (新增)

- **智能网站分类与生产力指数**：新增 `src/lib/categories.ts`，内置 80+ 国内外常见域名归类（工作/学习/工具/社交/娱乐/购物/其他），支持行内自定义分类覆写与 0-100 生产力评分。
- **单站每日限时守护**：支持在设置页、网站明细及单站下钻页配置站点每日上限；达到 80% 推送桌面预警，达到 100% 通过 Shadow DOM 在网页内弹出毛玻璃温和提醒（支持关闭标签页 / 延长 5 分钟 / 今日暂停）。
- **Bento 概览大屏与全新图表**：新增上周期环比徽章、智能洞察摘要、今日预算进度环、聚焦实际活跃的面积趋势图、分类占比环形图、24 小时活跃时段分布及自然周 7 列可点击交互的近 30 天专注热力日历。
- **双模式跨段比对**：`CompareTab` 升级为「周期对比（今日 vs 昨日 / 近 7 天 vs 前 7 天 / 近 30 天 vs 前 30 天）」与「双站 PK（支持一键互换）」双模式，独立读取近 30 天全量站点。
- **Vitest 自动化单元测试**：新增 6 个测试文件 27 条核心测试用例并接入 GitHub Actions CI。

### 🔄 Changed (优化)

- **视觉与全局交互升级**：采用 Apple Screen Time × Linear Bento 视觉风格与深空灰暗色分层；全站数字 `tabular-nums` 等宽防抖；`DateRangePicker` 升级为一步直达分段按钮条；大屏头部新增主题一键切换；`Popup` 重构为 `380px` 紧凑无折行布局，突出活跃时长 Hero 卡与实时状态呼吸灯。
- **全局弱化挂机与驻留时长**：移除占半屏的「挂机/后台时长对比」柱图，趋势面积图默认聚焦实际活跃曲线（总驻留改为按需图例叠加），概览与单站 KPI 卡改为展示「活跃站点与页面」并将总驻留降级为轻量参考。
- **明细与详情表格精修**：`SiteListTab` 精简为 7 列 `table-fixed`（图标+标题+域名合并固定首列），`SiteDetailTab` 精简为 5 列，统一表头 `whitespace-nowrap` 与数值右对齐。
- **Portal 通用下拉组件**：`CustomSelect` 升级为 `createPortal` 挂载并支持视口边缘自动翻转与 `sm` 胶囊样式，全面替代全项目原生 `<select>`。
- **按需 ECharts 与设置页拆解**：基于 `echarts/core` 按需引入图表模块并移除 `echarts-for-react`，大屏打包体积显著下降；`SettingsTab` 拆分为 5 个高内聚子卡片。

### 🐛 Fixed (修复)

- **UI 定位与固定列修复**：修复 `CustomSelect` / `TooltipText` 首次打开从屏幕左上角跳动问题（同步计算 Portal 坐标 + 纯透明度淡入），以及 `SiteDetailTab` 展开箭头列与 `sticky left-8` 固定标题列重叠错位问题。
- **后台引擎加固**：修复 SW 休眠重启角标归零、跨午夜缓存未重置、电脑休眠产生虚假巨额时长、多事件并发 flush 竞态及 `chrome.idle` 阈值硬编码问题；落地 5 秒内存缓冲 + 单事务批量写入。
- **子域名归并与目标提醒落地**：`mergeSubdomains` 与 `enableDailyGoal` 通知逻辑正式接入后台与聚合层（新增 `notifications` 权限）。
- **安全与组件 Bug 修复**：ECharts Tooltip 动态内容全面 `escapeHtml` 转义防 XSS；JSON 改用 `getAllVisitLogs()` + `Blob` 真全量导出；CSV 防公式注入；导入新增逐条强校验与去重；修复输入框打字误触 `1-5` 快捷键、`FaviconImg` 切站点不重置状态及 `ConfirmModal` 危险弹窗误触 `Enter` 等问题。

---

## 🚀 [v1.1.1] - 2026-07-29

### 🐛 Fixed (修复)

- **IndexedDB 全量查询性能瓶颈**：`getVisitLogsByDateRange`、`getLogsByDomain`、`clearLogsOlderThan` 从 `db.getAll()` + JS filter 改为 `IDBKeyRange` 索引范围查询，长期使用数据量增长后不再卡顿白屏。`recordVisitTime` 改用 `by-date-domain` 复合索引做 O(1) 查找。
- **Service Worker 定时器竞态条件**：`setInterval` 改为 `setTimeout` 链式调用，多标签页环境下 `flushCurrentTime` 不会重叠执行，消除数据重复累加风险。
- **Badge 角标每秒全量 DB 查询**：新增 `domainActiveCache` 内存缓存 + `seedBadgeCache()` 启动预热，Badge 更新从 O(n) 全量 DB 扫描降为 O(1) 缓存读取。
- **Badge 角标 SW 重启后归零**：Service Worker 休眠后被唤醒时，`seedBadgeCache()` 自动从 IndexedDB 读取今日累计时长预热缓存，角标恢复准确值。
- **非网页 URL 被错误统计**：新增 `isTrackableUrl()` 白名单函数，在 `flushCurrentTime` 入口和 `recordVisitTime` 入口两处检查 11 种浏览器内部协议（`chrome://`、`edge://`、`brave://`、`file://`、`data:` 等），非 `http/https` 页面直接跳过。
- **仪表盘/Popup 打开后不自动刷新**：`chrome.runtime.sendMessage` 回调在 Service Worker 休眠时不触发，新增 `sendFlushAndLoad()` 统一入口，内置 `chrome.runtime.lastError` 检测 + 1.5 秒 fallback 超时 + `loaded` 防重复标志，确保数据始终加载。
- **`chrome.runtime.lastError` 全线缺失**：`getSettings` / `saveSettings` / `sendMessage` 回调全面增加错误检查，静默失败场景全部变为可追踪。
- **消息通道泄漏**：`chrome.runtime.onMessage` 仅对需要异步响应的 `FLUSH_NOW` 返回 `true`，`USER_ACTIVITY` 和 `GET_CURRENT_STATUS` 不再保持通道开放。

### 🔄 Changed (优化)

- **全局 ECharts 图表 useMemo 化**：`OverviewTab` 3 个图表 option + `CompareTab` 图表 + `SiteDetailTab` 聚合逻辑 + `Options` 全部派生数据均用 `useMemo` 包裹，自动刷新时图表零闪烁、零重建。
- **CompareTab O(n\*m) → O(n) 算法**：单站跨段比对的日期聚合从双循环 `filter + reduce` 改为单次遍历 `Map`，近 30 天数据渲染从秒级降至毫秒级。
- **Google Fonts 离线化**：移除 `popup/index.html` 和 `options/index.html` 中 Google Fonts CDN 链接，使用系统字体栈，提升离线可用性与隐私保护。
- **Settings 写入防抖**：`updateField` 增加 300ms debounce，快速连续切换开关时不再多次写 `chrome.storage.local`，消除存储竞争。
- **ClickOutside 按需监听**：`CustomSelect` 和 `DateRangePicker` 的 `mousedown` 全局监听改为仅在 `isOpen=true` 时注册，减少无效事件处理。
- **formatDuration 代码去重**：提取 `src/lib/format.ts` 共享模块，`Popup.tsx` 和 `options/utils.ts` 统一引用 `formatDurationMs`，消除两处 ~15 行重复代码。
- **CSS 设计 Token 规范化**：`index.css` 新增 `:root` CSS 自定义属性（`--color-primary`、`--color-warning` 等），并增加 Firefox `scrollbar-width` 回退支持。
- **TypeScript 类型安全加固**：消除 `(item as any).title`、`val as any` 等 3 处 any 断言，`DomainStats` 增加 `title` 字段，`SiteListTab` 定义 `SortKey` 类型别名。

### ✨ Added (新增)

- **实时自动刷新选项**：偏好设置 → 自动刷新间隔频率新增"实时（每秒）"选项，Popup 与仪表盘均可 1 秒间隔实时更新数据。
- **共享格式化工具库**：新建 `src/lib/format.ts`，提供 `formatDurationMs` / `formatTimestamp` 供全局复用。

### 🔒 Security (安全)

- **导入数据防篡改**：`importVisitLogs` 不再修改入参对象（移除 `delete log.id` 副作用），改用全新对象构建后写入。
- **Badge 缓存错误隔离**：`seedBadgeCache()` 失败不影响 Service Worker 其他功能，独立 try-catch 保护。

---

---

## 🚀 [v1.1.0] - 2026-07-22

### ✨ Added (新增)：项目全局集成官方主页地址 `https://insighttrack.lz7.com.cn` 与 GitHub 开源仓库入口，更新 `manifest.json` 与 `package.json` 的 homepage 规范。

- **单站下钻与跨段比对 Header 大图标重构**：引入 `FaviconImg` 大尺寸网站 Icon（`w-14 h-14 rounded-2xl shadow-sm`）、网站名称标题与蓝框域名 Badge 胶囊，全维度对齐视觉审美。
- **Popup 最常访问媒体列表**：重构插件 Popup「今日最常访问」列表为媒体对象 Flex 排版，最左侧独占独立图标列，右侧第一行展示网站名称与域名及活跃时长，第二行展示全宽比例进度条。

### 🔄 Changed (优化)

- **概览分析图表与布局重构**：
  - 将原单图全量网站使用时长对比柱状图拆分为两个独立的横向条形图（实际活跃时间对比 vs 挂机/后台驻留时间对比），纵轴展示网站标题，柱右展示域名及具体时长。
  - Hover 悬浮卡片图标由 Emoji 升级为工程化内联 SVG 图标。
  - 移除「每日整体时间起伏趋势」与「Top 10 网站占比」图表，重构为「网站使用明细列表」，限制列表最大高度为 360px 支持垂直滚动，吸顶固定 Sticky 表头；实际活跃时间与总驻留时间单元格采用上下结构展示（上方展示时长与占比，下方展示全宽比例进度条）。

---

## 🚀 [v1.0.0] - 2026-07-22

### ✨ Added (新增)

- **智能双维度时间追踪**：毫秒级精准区分浏览器窗口前台焦点交互（实际活跃时间）与后台标签页挂机总时长（页面驻留时间）。
- **无操作空闲检测开关**：支持自定义开启/关闭无操作检测（超时 30s ~ 10min 自动暂停活跃计时）。
- **全维度数据可视化看板**：
  - **双色嵌套胶囊对比柱状图**：外层柔和底柱表示总驻留时间，内层电光蓝渐变柱表示实际活跃时间。
  - **每日起伏趋势折线图**与 **24 小时活跃时段分布热力柱状图**。
  - **Top 10 域名占比饼图**与**全量网站访问明细排行榜**。
- **单站点深度下钻**：支持查看特定域名的 URL 级页面访问统计及全量切页流水日志溯源。
- **历史跨段比对**：针对选定站点，按选择周期（今日 / 近 7 天 / 近 30 天 / 自定义区间）开展逐日对比。
- **自定义时间区间选择器 (`DateRangePicker`)**：预设快捷按钮 + 双日期 Picker 弹窗，同一天智能识别 `00:00:00 - 23:59:59`。
- **吸顶控制与折叠侧边栏**：全局固定吸顶 Header，侧边栏支持平滑收折为极简图标状态。
- **项目介绍页面与 4 字标准导航**：在侧边栏底部集成「项目介绍」面板。
- **偏好设置与数据管理**：支持自定义黑名单、子域名归并、每日专注目标健康提醒、自动刷新频率及 JSON 数据全量备份导出/恢复。
- **工程化流水线**：配置 ESLint v9、Prettier、Commitlint、Husky pre-commit 钩子、`scripts/package.js` 自动化打包与 GitHub Actions CI/CD 流水线。

### 🔒 Security (安全与隐私)

- **100% 本地隐私存储**：所有切页日志与访问数据完全存储在本地 IndexedDB 数据库中，零服务端依赖，绝不上报云端。
