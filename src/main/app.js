const {
  app, BrowserWindow, WebContentsView, session,
  screen, globalShortcut, ipcMain, shell, Menu
} = require('electron');
const path = require('path');
const store = require('./store');
const styles = require('./styles');

const TOOLBAR_H = 88;
const SETTINGS_W = 340;
const DEFAULT_HOME = 'https://www.zhihu.com';
const APP_NAME = '小差';
// 图标在打包后由 extraResources 放到 resources/assets 下（asar 内原生模块读不到）
const APP_ICON = app.isPackaged
  ? path.join(process.resourcesPath, 'assets', 'icon.ico')
  : path.join(__dirname, '../../assets/icon.ico');

// 知乎等站点会校验 User-Agent，带 Electron 标识会被判为非法客户端（10001 错误）。
// 去掉 Electron 段，伪装成普通 Chrome。
const REAL_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.8078.109 Safari/537.36';

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}
const ERROR_PAGE_PREFIX = 'data:text/html;charset=utf-8,';

class FishBrowser {
  constructor() {
    this.win = null;
    this.toolbarView = null;
    this.settingsView = null;
    this.helpView = null;
    this.tabs = [];
    this.activeId = null;
    this.nextId = 1;
    this.immersive = false;
    this.settingsOpen = false;
    this.helpOpen = false;
    this.borderless = false;
    this.toolbarAdded = false;
    this.tabAdded = false;
    this.settingsAdded = false;
    this.helpAdded = false;
  }

  start() {
    // Windows 任务栏按 AppUserModelID 归组并显示窗口图标
    if (process.platform === 'win32') app.setAppUserModelId('com.xiaochai.detour');
    app.whenReady().then(() => {
      // 网页 session 统一设为普通 Chrome UA，登录接口才不会拦截
      const webSession = session.fromPartition('persist:fish-browser');
      webSession.setUserAgent(REAL_UA);
      this.registerIPC();
      this.createWindow();
      this.registerShortcuts();
    });
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) this.createWindow();
    });
  }

  calcBounds(saved) {
    const area = screen.getPrimaryDisplay().workArea;
    // 校验保存的尺寸：必须是合理数值且不超过工作区，否则回退默认值
    // （防止最大化时 getBounds() 存下全屏尺寸，下次启动变成"全屏"）
    const sane = saved && Number.isFinite(saved.width) && Number.isFinite(saved.height)
      && saved.width >= 480 && saved.height >= 420
      && saved.width <= area.width && saved.height <= area.height;
    const width = sane ? saved.width : 550;
    const height = sane ? saved.height : 640;
    let x = sane ? saved.x : null;
    let y = sane ? saved.y : null;
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) {
      x = area.x + area.width - width - 40;
      y = area.y + area.height - height - 40;
    }
    x = Math.max(area.x, Math.min(x, area.x + area.width - width));
    y = Math.max(area.y, Math.min(y, area.y + area.height - height));
    return { x, y, width, height };
  }

  createWindow() {
    const cfg = store.load();
    const b = this.calcBounds(cfg.bounds);
    this.win = new BrowserWindow({
      x: b.x, y: b.y, width: b.width, height: b.height,
      minWidth: 480, minHeight: 420,
      frame: !this.borderless,
      alwaysOnTop: cfg.alwaysOnTop,
      show: true,
      title: APP_NAME,
      icon: APP_ICON,
      backgroundColor: '#ffffff'
    });
    this.win.setMenu(null);
    this.bindWindowEvents();

    this.toolbarView = this.makeView('toolbar.html');
    this.toolbarView.webContents.on('did-finish-load', () => {
      this.notifyTabs();
      this.notifyNav();
    });
    this.win.contentView.addChildView(this.toolbarView);
    this.toolbarAdded = true;

    this.settingsView = this.makeView('settings.html');
    this.helpView = this.makeView('help.html');

    this.createTab(cfg.homepage || DEFAULT_HOME);
    this.layout();
  }

  makeView(file) {
    const view = new WebContentsView({
      webPreferences: {
        preload: path.join(__dirname, '../preload/preload.js'),
        contextIsolation: true,
        nodeIntegration: false
      }
    });
    view.webContents.loadFile(path.join(__dirname, '../renderer', file));
    return view;
  }

  bindWindowEvents() {
    this.win.on('resize', () => this.layout());
    this.win.on('close', () => {
      if (this.win && !this.win.isDestroyed()) {
        // 用 getNormalBounds()：窗口最大化时 getBounds() 会返回全屏尺寸，
        // 存下来下次启动就会变成"全屏"。normalBounds 始终是用户设定的窗口尺寸。
        const b = this.win.isMaximized() ? this.win.getNormalBounds() : this.win.getBounds();
        if (b.width >= 480 && b.height >= 420) store.save({ bounds: b });
      }
    });
  }

  layout() {
    if (!this.win || this.win.isDestroyed()) return;
    const b = this.win.getContentBounds();
    const toolbarH = this.immersive ? 0 : TOOLBAR_H;

    if (this.immersive) {
      if (this.toolbarAdded) {
        this.win.contentView.removeChildView(this.toolbarView);
        this.toolbarAdded = false;
      }
    } else {
      if (!this.toolbarAdded) {
        this.win.contentView.addChildView(this.toolbarView);
        this.toolbarAdded = true;
      }
      this.toolbarView.setBounds({ x: 0, y: 0, width: b.width, height: toolbarH });
    }

    const active = this.getActive();
    if (active) {
      active.view.setBounds({
        x: 0, y: toolbarH,
        width: b.width,
        height: Math.max(0, b.height - toolbarH)
      });
    }

    if (this.settingsOpen) {
      if (!this.settingsAdded) {
        this.win.contentView.addChildView(this.settingsView);
        this.settingsAdded = true;
      }
      this.settingsView.setBounds({
        x: Math.max(0, b.width - SETTINGS_W), y: 0,
        width: SETTINGS_W, height: b.height
      });
    } else if (this.settingsAdded) {
      this.win.contentView.removeChildView(this.settingsView);
      this.settingsAdded = false;
    }

    if (this.helpOpen) {
      if (!this.helpAdded) {
        this.win.contentView.addChildView(this.helpView);
        this.helpAdded = true;
      }
      this.helpView.setBounds({ x: 0, y: 0, width: b.width, height: b.height });
    } else if (this.helpAdded) {
      this.win.contentView.removeChildView(this.helpView);
      this.helpAdded = false;
    }
  }

  getActive() {
    return this.tabs.find(t => t.id === this.activeId) || null;
  }

  normalizeURL(url) {
    const u = String(url || '').trim();
    if (!u) return DEFAULT_HOME;
    if (/^https?:\/\//i.test(u) || /^about:/i.test(u)) return u;
    return 'https://' + u;
  }

  createTab(inputUrl) {
    const url = this.normalizeURL(inputUrl || DEFAULT_HOME);
    const id = this.nextId++;
    const view = new WebContentsView({
      webPreferences: {
        session: session.fromPartition('persist:fish-browser'),
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true
      }
    });
    const wc = view.webContents;
    wc.setZoomFactor(store.load().zoomFactor || 1);

    wc.on('did-finish-load', () => {
      wc.setZoomFactor(store.load().zoomFactor || 1);
      // 错误页不注入用户样式，保持自身配色可读
      if (!wc.getURL().startsWith(ERROR_PAGE_PREFIX)) {
        styles.apply(wc, store.load().style, wc.getURL());
      }
      this.notifyTabs();
      this.notifyNav();
    });
    // 加载失败时给出明确页面，避免用户面对一片空白误以为刷新没生效
    // ERR_ABORTED(-3) 是正常跳转中断，不处理
    wc.on('did-fail-load', (event, code, desc, url, isMainFrame) => {
      if (!isMainFrame || code === -3) return;
      const msg = desc || '网络连接失败';
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
        body{font-family:"Microsoft YaHei",sans-serif;background:#f7f7f7;color:#444;
        display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center}
        .box{padding:32px 40px;background:#fff;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.08);max-width:80%}
        h2{margin:0 0 12px;font-size:18px}p{margin:6px 0;font-size:13px;color:#888;word-break:break-all}
        code{background:#f0f0f0;padding:2px 6px;border-radius:4px}
      </style></head><body><div class="box">
        <h2>页面加载失败</h2>
        <p>${escapeHtml(msg)}（错误码 <code>${code}</code>）</p>
        <p>地址：${escapeHtml(url)}</p>
        <p>点击工具栏的刷新按钮 ⟳ 重试，或检查网络连接。</p>
      </div></body></html>`;
      const tab = this.tabs.find(t => t.view.webContents === wc);
      if (tab) tab.errorUrl = url;
      // data URL 里带 <title>，避免标签页标题变成一长串 data:text/html...
      const titled = html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><title>加载失败</title>');
      wc.loadURL(ERROR_PAGE_PREFIX + encodeURIComponent(titled));
    });
    wc.on('did-navigate', (event, url) => {
      // 成功导航到真实网址时清掉错误页记录（data: 错误页自身导航不清）
      if (!url.startsWith(ERROR_PAGE_PREFIX)) {
        const tab = this.tabs.find(t => t.view.webContents === wc);
        if (tab) tab.errorUrl = null;
      }
      this.notifyTabs();
      this.notifyNav();
    });
    wc.on('did-navigate-in-page', () => {
      styles.apply(wc, store.load().style, wc.getURL());
      this.notifyTabs();
      this.notifyNav();
    });
    wc.on('page-title-updated', () => this.notifyTabs());
    wc.setWindowOpenHandler(({ url: opened }) => {
      this.createTab(opened);
      return { action: 'deny' };
    });

    this.tabs.push({ id, view });
    wc.loadURL(url);
    this.switchTab(id);
    return id;
  }

  switchTab(id) {
    const tab = this.tabs.find(t => t.id === id);
    if (!tab) return;
    const active = this.getActive();
    if (active && active.view !== tab.view && this.tabAdded) {
      this.win.contentView.removeChildView(active.view);
      this.tabAdded = false;
    }
    this.activeId = id;
    if (!this.tabAdded) {
      this.win.contentView.addChildView(tab.view);
      this.tabAdded = true;
    }
    this.layout();
    this.notifyTabs();
    this.notifyNav();
  }

  closeTab(id) {
    const idx = this.tabs.findIndex(t => t.id === id);
    if (idx < 0) return;
    const tab = this.tabs[idx];
    if (this.activeId === id && this.tabAdded) {
      this.win.contentView.removeChildView(tab.view);
      this.tabAdded = false;
    }
    tab.view.webContents.close();
    this.tabs.splice(idx, 1);
    if (this.tabs.length === 0) {
      this.activeId = null;
      this.createTab('about:blank');
    } else if (this.activeId === id) {
      this.switchTab(this.tabs[Math.max(0, idx - 1)].id);
    } else {
      this.notifyTabs();
    }
  }

  navigate(url) {
    const active = this.getActive();
    if (!active) { this.createTab(url); return; }
    active.view.webContents.loadURL(this.normalizeURL(url));
  }

  tabList() {
    return this.tabs.map(t => {
      const wc = t.view.webContents;
      let title = wc.getTitle() || '新标签页';
      try { title = decodeURIComponent(title); } catch (e) {}
      const raw = wc.getURL();
      const url = raw.startsWith(ERROR_PAGE_PREFIX) && t.errorUrl ? t.errorUrl : raw;
      return { id: t.id, title, url };
    });
  }

  notifyTabs() {
    if (!this.toolbarView || this.toolbarView.webContents.isDestroyed()) return;
    this.toolbarView.webContents.send('tabs:updated', {
      tabs: this.tabList(),
      activeId: this.activeId,
      immersive: this.immersive,
      settingsOpen: this.settingsOpen
    });
  }

  notifyNav() {
    const active = this.getActive();
    if (!active || !this.toolbarView || this.toolbarView.webContents.isDestroyed()) return;
    const wc = active.view.webContents;
    const raw = wc.getURL();
    const url = raw.startsWith(ERROR_PAGE_PREFIX) && active.errorUrl ? active.errorUrl : raw;
    this.toolbarView.webContents.send('nav:updated', {
      url,
      canGoBack: wc.navigationHistory.canGoBack(),
      canGoForward: wc.navigationHistory.canGoForward()
    });
  }

  notifySettings() {
    if (!this.settingsView || this.settingsView.webContents.isDestroyed()) return;
    this.settingsView.webContents.send('settings:updated', {
      ...store.load(), borderless: this.borderless
    });
  }

  refreshStyles() {
    const s = store.load().style;
    for (const t of this.tabs) {
      styles.apply(t.view.webContents, s, t.view.webContents.getURL());
    }
  }

  registerShortcuts() {
    const s = store.load().shortcuts;
    const reg = (key, fn) => {
      if (!key) return;
      const ok = globalShortcut.register(key, fn);
      if (!ok) console.warn('[shortcut] register failed:', key);
    };
    reg(s.hide, () => this.toggleVisibility());
    reg(s.immersive, () => this.toggleImmersive());
    reg('Ctrl+Shift+F11', () => this.toggleImmersive());
  }

  // 第二个实例启动时把已有窗口拉到前台，避免用户误以为"没打开"而反复双击
  showAndFocus() {
    if (!this.win || this.win.isDestroyed()) return;
    if (this.win.isMinimized()) this.win.restore();
    this.win.show();
    this.win.focus();
    this.tabs.forEach(t => t.view.webContents.setAudioMuted(false));
  }

  toggleVisibility() {
    if (!this.win || this.win.isDestroyed()) return;
    if (this.win.isVisible()) {
      this.tabs.forEach(t => t.view.webContents.setAudioMuted(true));
      this.win.hide();
    } else {
      this.win.show();
      this.win.focus();
      this.tabs.forEach(t => t.view.webContents.setAudioMuted(false));
    }
  }

  toggleImmersive() {
    this.immersive = !this.immersive;
    this.layout();
    this.notifyTabs();
  }

  toggleBorderless() {
    if (!this.win || this.win.isDestroyed()) return;
    this.borderless = !this.borderless;
    const b = this.win.getBounds();
    const wasVisible = this.win.isVisible();

    if (this.toolbarAdded) { this.win.contentView.removeChildView(this.toolbarView); this.toolbarAdded = false; }
    const active = this.getActive();
    if (active && this.tabAdded) { this.win.contentView.removeChildView(active.view); this.tabAdded = false; }
    if (this.settingsAdded) { this.win.contentView.removeChildView(this.settingsView); this.settingsAdded = false; }
    if (this.helpAdded) { this.win.contentView.removeChildView(this.helpView); this.helpAdded = false; }

    const old = this.win;
    old.removeAllListeners();

    // 关键：先创建新窗口（隐藏），再销毁旧窗口。
    // 若先 destroy 旧窗口，那一刻没有任何窗口存在，Electron 会触发
    // "所有窗口已关闭"的默认退出行为，应用直接退出。
    this.win = new BrowserWindow({
      x: b.x, y: b.y, width: b.width, height: b.height,
      minWidth: 480, minHeight: 420,
      frame: !this.borderless,
      alwaysOnTop: store.load().alwaysOnTop,
      show: false,
      title: APP_NAME,
      icon: APP_ICON,
      backgroundColor: '#ffffff'
    });
    this.win.setMenu(null);
    this.bindWindowEvents();

    old.destroy();
    if (wasVisible) this.win.show();
    this.layout();
    this.notifyTabs();
    this.notifySettings();
  }

  registerIPC() {
    const h = (ch, fn) => ipcMain.handle(ch, fn);

    h('ui:ready', () => { this.notifyTabs(); this.notifyNav(); });
    h('tabs:list', () => this.tabList());
    h('tabs:new', (_, url) => this.createTab(url));
    h('tabs:close', (_, id) => this.closeTab(id));
    h('tabs:switch', (_, id) => this.switchTab(id));
    h('nav:go', (_, url) => this.navigate(url));
    // 常用站点菜单：用原生菜单弹出，不受工具栏 WebContentsView 高度裁切
    h('sites:menu', () => {
      const cfg = store.load();
      const sites = Array.isArray(cfg.sites) && cfg.sites.length ? cfg.sites : store.defaults.sites;
      // 域名直接拼进 label：Windows 原生菜单的 sublabel 会被截断成 "https..."
      const template = sites.map(s => ({
        label: `${s.name} · ${String(s.url).replace(/^https?:\/\//, '').replace(/\/$/, '')}`,
        click: () => this.navigate(s.url)
      }));
      Menu.buildFromTemplate(template).popup({ window: this.win || undefined });
    });
    h('nav:back', () => { const a = this.getActive(); if (a) a.view.webContents.goBack(); });
    h('nav:forward', () => { const a = this.getActive(); if (a) a.view.webContents.goForward(); });
    h('nav:reload', () => {
      const a = this.getActive();
      if (!a) return;
      const wc = a.view.webContents;
      const raw = wc.getURL();
      // 当前是错误页时，刷新应重新访问原网址而非 data: 页面
      if (raw.startsWith(ERROR_PAGE_PREFIX) && a.errorUrl) {
        const original = a.errorUrl;
        a.errorUrl = null;
        wc.loadURL(original);
      } else {
        wc.reload();
      }
    });

    h('settings:open', () => {
      this.helpOpen = false;
      this.settingsOpen = true;
      this.layout();
      this.notifyTabs();
      this.notifySettings();
    });
    h('settings:close', () => {
      this.settingsOpen = false;
      this.layout();
      this.notifyTabs();
    });
    h('help:open', () => {
      this.settingsOpen = false;
      this.helpOpen = true;
      this.layout();
      this.notifyTabs();
    });
    h('help:close', () => {
      this.helpOpen = false;
      this.layout();
      this.notifyTabs();
    });
    h('settings:get', () => ({ ...store.load(), borderless: this.borderless }));
    h('settings:set', (_, patch) => {
      const cfg = store.load();
      if (patch.style) store.save({ style: { ...cfg.style, ...patch.style } });
      if (patch.bookmarks) store.save({ bookmarks: patch.bookmarks });
      if (typeof patch.alwaysOnTop === 'boolean') {
        store.save({ alwaysOnTop: patch.alwaysOnTop });
        if (this.win && !this.win.isDestroyed()) this.win.setAlwaysOnTop(patch.alwaysOnTop);
      }
      if (patch.style) this.refreshStyles();
      this.notifySettings();
      return store.load();
    });

    h('view:immersive', () => this.toggleImmersive());
    h('window:borderless', () => this.toggleBorderless());
    h('window:hide', () => { if (this.win) this.win.hide(); });
    h('window:minimize', () => { if (this.win) this.win.minimize(); });
    h('window:close', () => { if (this.win) this.win.close(); });
    h('shell:open', (_, url) => shell.openExternal(url));
  }
}

module.exports = FishBrowser;
