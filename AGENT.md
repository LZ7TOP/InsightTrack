# AGENT.md — InsightTrack 项目开发指南

本文档面向 AI Agent 与项目协作者，提供 **InsightTrack** 项目的完整目录结构、核心架构、工程规范与关键开发约束。

---

## 1. 项目简介与技术栈

- **项目名称**：InsightTrack（LZ7 工作室）
- **当前版本**：`v2.0.0`
- **项目定位**：基于 Chrome Manifest V3 的网页注意力与时间分析浏览器扩展。核心能力在于精准区分**「页面驻留时间 (`openTimeMs`)」**与**「实际活跃时间 (`activeTimeMs`)」**，通过多维可视化图表洞察真实浏览习惯。
- **隐私原则**：100% 本地存储（IndexedDB + `chrome.storage.local`），零后端请求、零数据上传、不引入外部字体 CDN。

| 层面       | 技术选型                                                 |
| ---------- | -------------------------------------------------------- |
| 扩展规范   | Chrome Manifest V3                                       |
| 前端框架   | React 18 (`react@^18.2.0`) + TypeScript 5.3              |
| 构建工具   | Vite 5 (多入口 Rollup 打包)                              |
| 样式方案   | TailwindCSS 3 (`darkMode: 'class'`) + PostCSS            |
| 数据可视化 | ECharts 5 (`echarts/core` 按需引入)                      |
| 图标库     | Lucide React (`lucide-react`)                            |
| 本地存储   | IndexedDB (`idb@^8.0.0`) + `chrome.storage.local`        |
| 单元测试   | Vitest 2 (`vitest@^2.1.9`)                               |
| 质量工具   | ESLint 9 + Prettier 3 + Husky + lint-staged + commitlint |

---

## 2. 完整目录结构

```text
LZ7_InsightTrack/
├── .github/
│   └── workflows/
│       ├── ci.yml                  # CI 流程：format:check -> lint -> tsc -> test -> build -> package
│       └── release.yml             # Tag (v*.*.*) 自动构建并发布 GitHub Release
├── .husky/
│   ├── commit-msg                  # commitlint 校验提交信息
│   └── pre-commit                  # lint-staged 校验暂存文件
├── changelogs/                     # 各版本发布说明（Release 工作流会自动读取对应版本文件）
│   ├── v1.0.0.md
│   ├── v1.1.0.md
│   ├── v1.1.1.md
│   └── v2.0.0.md
├── docs/                           # 项目内部文档与测试指南
│   ├── 优化与拓展计划书.md          # 源码审查、Phase 1-10 规划与实施状态
│   ├── 优化进度记录.md              # 已完成阶段与提交记录汇总
│   ├── 项目问题审计与修复方案.md    # P0~P3 问题审计大文档与 6 阶段修复进度
│   ├── 测试指南.html                # 基础功能手工测试指南
│   └── 测试指南_Phase4-6.html       # 安全、UX、无障碍与暗色模式测试指南
├── public/                         # 静态资源（构建时原样复制进 dist/）
│   ├── icons/                      # 扩展图标（icon-16.png / icon-48.png / icon-128.png）
│   │   ├── icon-16.png
│   │   ├── icon-48.png
│   │   └── icon-128.png
│   ├── logo.svg                    # InsightTrack 主矢量 LOGO
│   ├── logo.png
│   ├── logo_black.png              # LZ7 工作室品牌 LOGO
│   └── manifest.json               # Chrome Extension MV3 清单文件
├── releases/                       # `npm run package` 生成的发布压缩包输出目录
│   ├── InsightTrack-v1.0.0.zip
│   └── InsightTrack-v1.1.0.zip
├── scripts/
│   └── package.js                  # 将 dist/ 打包为 releases/InsightTrack-v<version>.zip
├── src/                            # 核心源代码目录
│   ├── background/
│   │   └── index.ts                # Service Worker：内存缓冲批量追踪、角标缓存、串行队列、目标通知
│   ├── content/
│   │   └── index.ts                # Content Script：监听网页交互行为并 3s 节流上报 USER_ACTIVITY
│   ├── storage/
│   │   ├── types.ts                # PageVisitRecord / DomainStats / AppSettings / DailySummary 类型
│   │   ├── db.ts                   # IndexedDB CRUD、批量事务写入、子域名归并、导入强校验与去重
│   │   └── __tests__/domain.test.ts# 域名归并、URL 白名单、黑名单与导入校验单元测试
│   ├── lib/
│   │   ├── categories.ts           # 智能网站分类引擎、单站限额查询与生产力评分计算
│   │   ├── format.ts               # formatDurationMs / formatTimestamp 时间格式化工具
│   │   ├── sanitize.ts             # escapeHtml / escapeCsvCell / downloadBlobFile 安全工具
│   │   ├── theme.ts                # 亮色 / 暗色 / 跟随系统主题初始化与跨页同步
│   │   ├── useIsDark.ts            # 响应式暗色模式 Hook（MutationObserver）
│   │   └── __tests__/              # format.test.ts / sanitize.test.ts / categories.test.ts 单元测试
│   ├── components/                 # 通用可复用 UI 组件
│   │   ├── ConfirmModal.tsx        # 毛玻璃模态确认框（支持 Escape；danger 禁 Enter 防误触）
│   │   ├── CustomSelect.tsx        # 自定义下拉选择器（支持搜索、键盘导航、暗色模式）
│   │   ├── DateRangePicker.tsx     # 预设快捷区间（今日/近7天/近30天）与自定义日期选择器
│   │   ├── EChart.tsx              # 按需引入的轻量 ECharts 封装组件
│   │   ├── EmptyState.tsx          # 空数据占位组件
│   │   ├── ErrorBoundary.tsx       # React 错误边界保护与重试恢复 UI
│   │   ├── FaviconImg.tsx          # 多源 Fallback 网站图标（站内 -> DuckDuckGo -> Google -> Globe）
│   │   ├── Skeleton.tsx            # 骨架屏组件（SkeletonCard / SkeletonChart / SkeletonTable / PopupSkeleton）
│   │   └── TooltipText.tsx         # 基于 React createPortal 的溢出文本智能悬浮气泡
│   ├── popup/                      # 工具栏快捷弹窗（360px 宽）
│   │   ├── index.html
│   │   ├── index.tsx               # 挂载 ErrorBoundary + 主题初始化与跨页同步
│   │   └── Popup.tsx               # 当前站点/全局活跃驻留卡片、黑名单快速切换、Top4 访问排行
│   ├── options/                    # 完整全屏数据可视化仪表盘
│   │   ├── index.html
│   │   ├── index.tsx               # 挂载 ErrorBoundary + 主题初始化与跨页同步
│   │   ├── Options.tsx             # 主控容器：时间范围筛选、快捷键、自动刷新编排与状态汇总
│   │   ├── Sidebar.tsx             # 可折叠左侧导航栏与 LZ7 工作室品牌入口
│   │   ├── OverviewTab.tsx         # Bento 概览大屏：环比 KPI、洞察与预算环、趋势面积图、分类环形图、30天热力日历
│   │   ├── SiteListTab.tsx         # 网站明细：分类胶囊筛选、行内改分类、固定首列与快捷屏蔽
│   │   ├── SiteDetailTab.tsx       # 单站下钻：分类/限额快捷配置、单站 24h 分布、URL 切页流水溯源
│   │   ├── CompareTab.tsx          # 跨段比对：周期同比（今日vs昨日/7d/30d）+ 双站 PK 双模式
│   │   ├── SettingsTab.tsx         # 偏好设置主容器（防抖自动保存 + 卸载 flush + 弹窗协调）
│   │   ├── settings/               # 偏好设置拆分子卡片（Tracking/Goal/SiteLimits/Blacklist/DataManagement）
│   │   ├── AboutTab.tsx            # 项目介绍：动态版本、特性展示与隐私承诺
│   │   ├── charts.ts               # 公共 ECharts Option 构建函数（趋势/环形/对比/分布，含 XSS 转义）
│   │   ├── utils.ts                # 域名聚合、30天热力图、环比与洞察计算工具
│   │   └── __tests__/              # utils.test.ts / analytics.test.ts 单元测试
│   ├── styles/
│   │   └── index.css               # Tailwind 指令、CSS 设计 Token、自定义滚动条样式
│   └── config.ts                   # 全局配置常量（CONFIG：名称、版本、链接等）
├── dist/                           # 构建产物目录（`npm run build` 生成，供 Chrome 加载）
├── .lintstagedrc.json              # git pre-commit 阶段自动化 lint 与格式化规则
├── .prettierignore
├── .prettierrc                     # Prettier 格式化配置
├── CHANGELOG.md                    # 完整版本变更记录
├── commitlint.config.cjs           # Conventional Commits 规则配置
├── eslint.config.js                # ESLint 9 Flat Config
├── LICENSE                         # MIT 开源协议
├── LOGO.png / LOGO_BLACK.png       # 根目录品牌素材
├── package.json
├── postcss.config.js
├── README.md
├── tailwind.config.js
├── tsconfig.json
├── vite.config.ts                  # Vite 多入口配置（popup/options/background/content）
├── vitest.config.ts                # Vitest 单元测试配置
└── 设计稿.md                       # 初始产品设计与技术架构方案
```

> **构建输出说明**：`vite.config.ts` 配置了 4 个构建入口，产物统一输出至 `dist/`：
>
> - `dist/background.js`（由 `src/background/index.ts` 编译，保持根路径以匹配 `manifest.json`）
> - `dist/content.js`（由 `src/content/index.ts` 编译，保持根路径以匹配 `manifest.json`）
> - `dist/src/popup/index.html`、`dist/src/options/index.html` 及 `dist/assets/` 静态 chunk。

---

## 3. 核心架构与数据流

### 3.1 追踪与存储链路

```text
[网页 Content Script] --(USER_ACTIVITY, 3s 节流)--> [Service Worker (background/index.ts)]
                                                              |
      (1s setTimeout 链 + 1min Alarm + Tabs/Windows/Idle)     v
                                                     [IndexedDB: InsightTrackDB]
                                                     (objectStore: visit_logs)
                                                              ^
[Popup / Options UI] <--(FLUSH_NOW / 读取聚合数据)------------+
```

### 3.2 `chrome.runtime` 消息协议

`src/background/index.ts` 监听的消息类型如下：

- `USER_ACTIVITY`（同步，`return false`）：由 Content Script 在用户触发 `mousemove`、`keydown`、`scroll`、`click`、`touchstart` 或页面恢复可见（`visibilitychange`）时发送，更新 `userActiveInContent` 与 `lastUserActivityTime`。
- `FLUSH_NOW`（异步，`return true`）：由 Popup / Options 在刷新前发送，触发内存缓冲强制批量落盘并更新 Badge，完成后回调 `{ status: 'flushed' }`。
- `RESET_CACHE`（异步，`return true`）：在导入、清理或清空数据库后发送，清空内存缓冲并重新预热当日缓存与角标。
- `GET_CURRENT_STATUS`（同步，`return false`）：返回当前 `windowFocused`、`userActive` 与 `todayTotalActiveMs` 状态。

### 3.3 时间统计与 IndexedDB 存储模型

- **双维度统计规则**（`flushCurrentTime`）：
  - **驻留时间 (`openTimeMs`)**：遍历 `chrome.tabs.query({})` 中所有可追踪且不在黑名单内的已打开标签页，统一累加 `elapsedMs`。
  - **活跃时间 (`activeTimeMs`)**：仅当标签页属于当前聚焦窗口的激活标签页（`tab.id === focusedTabId`），且满足活跃判定（若 `enableIdleDetection` 为 `true`，需满足 `windowFocused && userActiveInContent && now - lastUserActivityTime <= idleThresholdSeconds * 1000`；否则只要 `windowFocused` 为 `true` 即可）时累加 `elapsedMs`。
- **数据粒度与索引**（`src/storage/db.ts`）：
  - 数据库 `InsightTrackDB`（version 1），存储对象 `visit_logs`（自增主键 `id`），按 `(date, domain, url, hour)` 聚合累加 `openTimeMs` 与 `activeTimeMs`。
  - 建有 3 个索引：`by-date` (`date`)、`by-domain` (`domain`)、`by-date-domain` (`[date, domain]`)。
- **工具栏角标缓存**：`domainActiveCache`（`Map<string, number>`）在内存缓存各域名今日活跃毫秒数，并在 `onInstalled` / `onStartup` 时通过 `seedBadgeCache()` 预热，避免每秒查询 IndexedDB。
- **配置存储**：`AppSettings` 存储在 `chrome.storage.local` 的 `settings` 键下，由 `getSettings` / `saveSettings` 读写。

---

## 4. 常用命令与工作流

```bash
# 安装依赖
npm install

# 开发模式（Vite）
npm run dev

# 类型检查 + 生产构建（输出到 dist/）
npm run build

# 仅执行 TypeScript 类型检查
npx tsc --noEmit

# 代码检查与自动修复
npm run lint
npm run lint:fix

# 格式化检查与一键格式化
npm run format:check
npm run format

# 运行单元测试（Vitest）
npm test
npm run test:watch

# 打包扩展（先 build，再压缩 dist/ 到 releases/InsightTrack-v<version>.zip）
npm run package
```

### Chrome 本地加载调试流程

1. 运行 `npm run build` 生成 `dist/` 目录。
2. 打开 Chrome / Edge 访问 `chrome://extensions/` 并开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择项目根目录下的 `dist/` 文件夹。
4. 修改代码后重新运行 `npm run build` 并刷新扩展即可生效。

### CI / Release 自动化

- **CI（`.github/workflows/ci.yml`）**：在 `main` / `master` 分支 push 或 PR 时依次运行 `npm run format:check`、`npm run lint`、`npx tsc --noEmit`、`npm test`、`npm run build`、`npm run package`。
- **Release（`.github/workflows/release.yml`）**：推送 `v*.*.*` 标签时自动执行 `npm run package`，若存在 `changelogs/v*.*.*.md` 则作为 Release Notes，并上传 `releases/*.zip`。

---

## 5. 代码规范与开发约束

- **TypeScript 严格模式**：`tsconfig.json` 开启 `strict: true`、`noUnusedLocals: true`、`noUnusedParameters: true`、`noFallthroughCasesInSwitch: true`；路径别名 `@/*` 映射到 `src/*`。
- **Prettier 风格**（`.prettierrc`）：无分号（`semi: false`）、单引号（`singleQuote: true`, `jsxSingleQuote: true`）、2 空格缩进、保留尾逗号（`trailingComma: 'all'`）、行宽 100、`lf` 换行。
- **ESLint 9**：使用 `eslint.config.js` 扁平配置，扩展浏览器及 `chrome` 全局变量声明；已关闭 `react/react-in-jsx-scope`，`@typescript-eslint/no-unused-vars` 对 `_` 前缀参数豁免。
- **Git 提交规范**：`commitlint.config.cjs` 强制遵循 Conventional Commits，允许的 type：`feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`。提交前由 Husky 自动触发 `lint-staged`。
- **版本号同步清单**：发版升级版本号时，需同步检查以下位置：
  1. `package.json` (`version`)
  2. `public/manifest.json` (`version`)
  3. `src/config.ts` (`CONFIG.version`)
  4. `src/options/AboutTab.tsx`（徽章展示版本号）与 `README.md` / `CHANGELOG.md` / `changelogs/`

---

## 6. 关键注意事项与已知陷阱（Agent 必读）

1. **Service Worker 防重入与唤醒容错**：
   - `src/background/index.ts` 使用递归 `setTimeout` 链（1000ms）替代 `setInterval` 以防止异步读写重叠；不要改回 `setInterval`。
   - UI 端向后台发送 `FLUSH_NOW` 时，Service Worker 可能处于休眠导致回调不及时触发。必须保留 `Popup.tsx` 与 `Options.tsx` 中的 `sendFlushAndLoad` 模式（`chrome.runtime.lastError` 检查 + 1500ms 超时兜底 + `loaded` 去重标志）。
   - `chrome.runtime.onMessage` 监听器仅对需要异步 `sendResponse` 的分支返回 `true`，其余同步分支必须返回 `false`，避免通道泄漏。

2. **IndexedDB 查询与数据安全**：
   - 所有按日期或域名的查询必须通过 `IDBKeyRange` 走索引（`by-date`、`by-domain`、`by-date-domain`），禁止使用 `db.getAll()` 全表扫描后在内存中过滤。
   - 导入数据（`importVisitLogs`）不得直接修改传入的日志对象（如 `delete log.id`），应构造新对象写入；非 `http/https` 协议（`chrome://`、`edge://`、`file://` 等）必须在 `isTrackableUrl` 中拦截。

3. **UI 组件、ECharts 与暗色模式**：
   - 确认提示统一使用 `ConfirmModal`，禁止使用浏览器原生 `window.confirm` / `alert`。
   - 表格中可能被截断的标题/域名使用 `TooltipText`（`createPortal` 挂载至 `body`）；网站图标统一使用 `FaviconImg`（自带多源 fallback）。
   - ECharts 配置项 `option` 必须使用 `useMemo` 包裹，且将 `isDark` 列入依赖数组，避免定时刷新时图表闪烁或暗色模式切换不同步。
   - 不要向 HTML 中引入 Google Fonts 或其他外网 CDN 资源，保持离线与隐私安全。

4. **权限与安全规范**：
   - `public/manifest.json` 声明的权限为 `["tabs", "storage", "alarms", "idle", "notifications"]` 与 `host_permissions: ["<all_urls>"]`。
   - `mergeSubdomains` 通过 `normalizeDomain` 在采集与聚合层统一执行；每日目标达成通过 `chrome.notifications` 发送防重桌面提醒。
   - ECharts Tooltip 拼接动态网页文本必须经过 `escapeHtml` 转义；CSV 导出需经过 `escapeCsvCell` 防公式注入并使用 `downloadBlobFile` 下载。

5. **验证与测试要求**：
   - 已配置 Vitest 单元测试框架，核心纯函数与聚合逻辑均位于 `src/**/__tests__/*.test.ts`。
   - 完成任何修改后，**务必**执行以下全套静态、测试与构建校验（与 CI 一致）：
     ```bash
     npm run format:check && npm run lint && npx tsc --noEmit && npm test && npm run build
     ```
   - 涉及功能交互、暗色模式或存储逻辑变更时，请参考 `docs/测试指南.html` 与 `docs/测试指南_Phase4-6.html` 进行浏览器加载验证。
