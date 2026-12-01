# 小差 · Detour

一个能一键消失的桌面悬浮网页阅读器。

![小差 logo](assets/logo-128.png)

Windows · Electron 45.5 · v0.1.0

---

## 这是什么

上班摸鱼想看两页知乎，又不想在任务栏留一排浏览器标签？小差是一个常驻桌面右下角的极简阅读窗口：**置顶、可缩放、一个快捷键就彻底消失**，连任务栏都看不到它。

它本质是一个 Electron 壳子，内嵌了真正的 Chromium 内核加载网页，所以知乎 / 微博 / Reddit 的登录、点赞、展开全文都正常工作，不是抓正文重新渲染的那种"伪阅读模式"。

**适合：**

- 想在工作间隙刷两眼网页，随时能藏
- 需要在看文档时让某个页面一直悬浮在旁边
- 讨厌浏览器几十个标签页堆在一起

**不适合：**

- 日常主力浏览器（只有基础标签和收藏，没有扩展、没有书签同步）
- 手机 / macOS（当前只做了 Windows）

## 功能

| 功能 | 说明 |
|---|---|
| 悬浮置顶 | 默认窗口置顶，可随时切换；默认出现在屏幕右下角，距边缘 40px |
| 窗口尺寸 | 默认 550 × 640，最小 480 × 420，位置和大小自动记忆 |
| 老板键 | `Ctrl + Shift + Space` 隐藏 / 唤醒；隐藏后桌面和任务栏都没有痕迹 |
| 无边框模式 | 设置里可勾选，每次启动自动恢复有边框，避免窗口藏起来找不到 |
| 软件内全屏 | `F11` 隐藏标签栏 / 地址栏 / 设置面板，只留网页内容，窗口尺寸不变 |
| 多标签 | 新建、关闭、切换，标签栏固定高度不挤占内容 |
| 网址收藏 | 地址栏 `☆` 收藏当前页，设置面板里管理 |
| 站点快捷入口 | 工具栏「站」按钮弹出知乎 / 微博 / Reddit 三个预置入口，可在配置里改 |
| 阅读样式 | 字号、文字色、背景色可调，注入到站点页面（含 Shadow DOM），带知乎 / 微博 / Reddit 的站点级补丁；内置默认 / 护眼 / 夜间三套预设 |
| 页面缩放 | 默认 75%，让 550px 宽度能显示接近桌面版的排版 |
| 登录态保持 | 独立的持久化 session，登录一次长期有效 |
| 单实例 | 重复双击不会再起第二个进程，直接唤起已有窗口 |
| 新窗口接管 | 页面里 `target=_blank` 的链接直接在应用内新标签打开，不会弹出系统浏览器 |
| 错误页 | 站点连不上时显示错误原因、错误码、原网址，点刷新即重试，不会白屏 |

## 快捷键

| 操作 | 按键 |
|---|---|
| 隐藏 / 唤醒窗口 | `Ctrl + Shift + Space` |
| 进入 / 退出软件内全屏 | `F11` 或 `Ctrl + Shift + F11` |

> **重要**：窗口隐藏后不在任务栏、不在 Alt+Tab，唯一的唤醒方式就是 `Ctrl + Shift + Space`。如果被系统里其它软件占用了这个组合键，注册会失败，请改 `settings.json` 里的 `shortcuts.hide`。
>
> 工具栏 `◇` 按钮也是隐藏，`?` 是帮助面板（写明快捷键与操作说明），忘了组合键时先看这里。

工具栏按钮从左到右：`←` `→` `↻` 后退 / 前进 / 刷新，`站` 常用站点菜单，地址栏，`☆` 收藏，`⛶` 软件内全屏，`?` 帮助，`⚙` 设置。

## 快速开始

环境要求：Windows 10/11、Node.js 18+。

```bash
# 安装依赖
npm install

# 开发运行
npm start

# 带 dev 参数运行
npm run dev
```

Windows 上也可以直接双击 `start.bat`。

### 打包

```bash
# 单文件便携版 exe（推荐分发用）
npm run pack

# 仅生成免安装目录，不压缩成单文件
npm run pack:dir
```

产物说明：

| 命令 | 输出位置 | 结果 |
|---|---|---|
| `npm run pack` | `release-portable/` | `小差-0.1.0.exe`，单文件免安装，约 106 MB |
| `npm run pack:dir` | `release/win-unpacked/` | 目录形式，双击里面的 `小差.exe` 启动 |

单文件 exe 每次启动会解压到临时目录，首次打开比目录版慢 1~2 秒，属正常现象。

## 目录结构

```
src/
  main/
    main.js      入口：锁定 userData 路径、单实例锁、启动
    app.js       核心：窗口创建/重建、标签管理、IPC、快捷键、沉浸模式、站点菜单、错误页
    store.js     配置持久化（settings.json 读写与默认值）
    styles.js    阅读样式注入 + 知乎/微博/Reddit 站点补丁
  preload/
    preload.js   通过 contextBridge 暴露 window.fishBridge
  renderer/
    toolbar.*    标签栏、地址栏、站点菜单、刷新、帮助、设置入口
    settings.*   样式设置、无边框开关、收藏夹管理
    help.*       帮助面板
assets/          logo（svg + 多尺寸 png）与 icon.ico
research/        前期可行性调研文档
start.bat        Windows 双击启动
```

## 配置

配置写在 `%APPDATA%\fish-browser\settings.json`，程序首次启动自动生成，改完重启生效。

| 字段 | 默认值 | 说明 |
|---|---|---|
| `bounds` | `null` | 窗口位置与尺寸，关闭时自动保存；低于 480×420 的异常值会被丢弃 |
| `alwaysOnTop` | `true` | 是否置顶 |
| `homepage` | `https://www.zhihu.com` | 新标签默认页 |
| `zoomFactor` | `0.75` | 页面缩放比例 |
| `style.enabled` | `true` | 是否启用自定义阅读样式 |
| `style.fontSize` | `16` | 字号（px） |
| `style.color` | `#222222` | 文字颜色 |
| `style.background` | `#ffffff` | 背景颜色 |
| `sites` | 知乎 / 微博 / Reddit | 工具栏「站」菜单的入口列表 |
| `bookmarks` | 知乎 / 微博 / Reddit | 收藏夹初始内容 |
| `shortcuts.hide` | `Ctrl+Shift+Space` | 隐藏 / 唤醒 |
| `shortcuts.immersive` | `F11` | 软件内全屏 |

**无边框模式故意不持久化**：`borderless` 只存在于内存，每次启动都是有边框窗口。否则一旦无边框 + 隐藏，窗口既没有边框可拖动、又不在任务栏，很容易变成"找不回的窗口"。

## 实现备忘

开发过程中踩到的一些坑，记在这里免得后人（或者半年后的自己）重踩：

- **用 `WebContentsView` 而不是 `BrowserView`**：Electron 45 里 `BrowserView` 已废弃。工具栏、网页、设置面板、帮助面板是同一个窗口里的四个 view，用 `layout()` 手动算位置。
- **切换无边框必须重建窗口**：`frame` 是创建参数，Electron 没有 `setHasFrame()`。重建时要**先建新窗（隐藏）→ 销毁旧窗 → 显示新窗**，顺序反了会触发"所有窗口已关闭"的默认退出，应用直接没了。
- **保存窗口尺寸用 `getNormalBounds()`**：用 `getBounds()` 在最大化状态下会存成 2330×1269，下次启动就变成全屏。
- **知乎登录报 10001**：默认 UA 里带 `Electron/45.5.0`，被判为非法客户端。给 session 设成普通 Chrome UA 解决。
- **样式必须 `!important` 且 `cssOrigin: 'user'`**：站点的 CSS 特异性很高，普通 `insertCSS` 压不住；Reddit 新版用 Shadow DOM，额外注入一段 script 往 shadow root 里塞 style。
- **打包后登录态丢失**：`productName` 从 `fish-browser` 变成「小差」后，Electron 会改用 `%APPDATA%\小差`，原有 session 全部失效。解决办法是在入口最顶部 `app.setPath('userData', ...)` 锁死目录，且 `store.js` 延迟计算路径（模块加载时就取常量会拿到旧值）。
- **asar 里的 icon.ico 读不到**：图标走 `extraResources` 放到 `resources/assets/`，代码里按 `app.isPackaged` 分支取路径。
- **双开会互相踩**：两个实例抢同一组全局快捷键、同时读写同一份 session 缓存会报错，加 `requestSingleInstanceLock()` 解决。
- **`ELECTRON_RUN_AS_NODE` 会让应用启动即崩**：如果环境里带这个变量，Electron 会以 Node 模式运行，`app` 根本不存在。`start.bat` 里显式清空它。

## 已知限制

- 只支持 Windows，未做 macOS / Linux 适配
- 没有开发者工具面板入口，调试请用 `npm run dev` 起开发模式
- 收藏夹是平铺列表，没有分组和搜索
- 站点适配只做了知乎 / 微博 / Reddit 三个，其它站点会走通用样式（可能会和站点自身配色打架，可在设置里关掉自定义样式）
- 单文件 exe 未做代码签名，首次运行 Windows 可能弹 SmartScreen 提示

## 常见问题

**窗口不见了，快捷键也没反应？**
可能被其它软件占用了 `Ctrl+Shift+Space`（很多输入法、截图工具会抢）。先退出那些软件再按一次；或者删掉 `%APPDATA%\fish-browser\settings.json` 恢复默认，重新启动。

**知乎打不开、显示错误页？**
先确认网络和代理是否正常，错误页上会显示具体错误码。如果是登录被拒（10001），检查是否手动改过 UA。

**改了字号 / 颜色没生效？**
样式注入在页面加载后执行，切换标签或按一次刷新（工具栏 `↻`）即可；同时确认设置面板里「启用样式改写」是勾选状态。

**想让它在开机时自动启动？**
当前没有做，可以自己把 exe 的快捷方式丢进 `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup`。

## 相关文档

- [可行性调研](research/摸鱼浏览器-可行性调研.md)：为什么不用浏览器插件、技术选型对比、早期功能取舍

---

*小差（Detour）——取个道，看一眼。*
