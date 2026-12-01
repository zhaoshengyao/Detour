const { app } = require('electron');
const path = require('path');

// 必须在任何模块读取 userData 之前锁定数据目录。
// 打包后 productName 变成「小差」，Electron 会改用 %APPDATA%\小差，
// 导致原有 settings.json 与 persist session（知乎/微博/Reddit 登录态）全部丢失。
app.setPath('userData', path.join(app.getPath('appData'), 'fish-browser'));

// 单实例：重复双击时不再起第二个进程。
// 否则两个实例会抢同一组全局快捷键（后注册的直接失败），
// 并同时读写同一份 settings.json 与 session 缓存（缓存目录被占用报错）。
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  const FishBrowser = require('./app');
  const browser = new FishBrowser();
  browser.start();

  app.on('second-instance', () => browser.showAndFocus());
}
