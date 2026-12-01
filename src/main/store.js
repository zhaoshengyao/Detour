const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const dataFile = path.join(app.getPath('userData'), 'settings.json');

const defaults = {
  bounds: null,
  alwaysOnTop: true,
  homepage: 'https://www.zhihu.com',
  zoomFactor: 0.75,
  style: {
    enabled: true,
    fontSize: 16,
    color: '#222222',
    background: '#ffffff'
  },
  // 工具栏"站点"快捷入口
  sites: [
    { name: '知乎', url: 'https://www.zhihu.com' },
    { name: '微博', url: 'https://weibo.com' },
    { name: 'Reddit', url: 'https://www.reddit.com' }
  ],
  bookmarks: [
    { title: '知乎', url: 'https://www.zhihu.com' },
    { title: '微博', url: 'https://weibo.com' },
    { title: 'Reddit', url: 'https://www.reddit.com' }
  ],
  shortcuts: {
    hide: 'Ctrl+Shift+Space',
    immersive: 'F11'
  }
};

let cache = null;

function load() {
  if (cache) return cache;
  try {
    const raw = JSON.parse(fs.readFileSync(dataFile, 'utf-8'));
    cache = {
      ...defaults,
      ...raw,
      style: { ...defaults.style, ...(raw.style || {}) },
      shortcuts: { ...defaults.shortcuts, ...(raw.shortcuts || {}) }
    };
  } catch {
    cache = JSON.parse(JSON.stringify(defaults));
  }
  return cache;
}

function save(patch) {
  cache = { ...load(), ...patch };
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(cache, null, 2), 'utf-8');
  return cache;
}

module.exports = { load, save, defaults };
