const bridge = window.api;
const $ = (id) => document.getElementById(id);
const presets = {
  default: { enabled: true, fontSize: 16, color: '#222222', background: '#ffffff' },
  eye: { enabled: true, fontSize: 17, color: '#333333', background: '#f5f0e1' },
  dark: { enabled: true, fontSize: 16, color: '#dddddd', background: '#1e1e1e' }
};
let cfg = null;

function renderBookmarks() {
  const box = $('bookmarks');
  box.innerHTML = '';
  for (const bm of (cfg.bookmarks || [])) {
    const row = document.createElement('div');
    row.className = 'bm-item';
    const link = document.createElement('span');
    link.className = 'bm-link';
    link.textContent = bm.title || bm.url;
    link.title = bm.url;
    link.onclick = () => bridge.invoke('nav:go', bm.url);
    const del = document.createElement('button');
    del.className = 'bm-del';
    del.textContent = '\u00d7';
    del.title = '删除';
    del.onclick = async () => {
      const list = (cfg.bookmarks || []).filter(b => b.url !== bm.url);
      cfg = await bridge.invoke('settings:set', { bookmarks: list });
      renderBookmarks();
    };
    row.appendChild(link);
    row.appendChild(del);
    box.appendChild(row);
  }
}

function render() {
  const s = cfg.style;
  $('style-enabled').checked = !!s.enabled;
  $('font-size').value = s.fontSize;
  $('font-size-val').textContent = s.fontSize + 'px';
  $('color').value = s.color;
  $('background').value = s.background;
  $('always-on-top').checked = !!cfg.alwaysOnTop;
  $('borderless').checked = !!cfg.borderless;
  renderBookmarks();
}

bridge.on('settings:updated', (data) => {
  cfg = data;
  render();
});

(async () => {
  cfg = await bridge.invoke('settings:get');
  render();
})();

$('close').onclick = () => bridge.invoke('settings:close');
$('style-enabled').onchange = async (e) => {
  cfg = await bridge.invoke('settings:set', { style: { ...cfg.style, enabled: e.target.checked } });
};
$('font-size').oninput = async (e) => {
  const v = Number(e.target.value);
  $('font-size-val').textContent = v + 'px';
};
$('font-size').onchange = async (e) => {
  cfg = await bridge.invoke('settings:set', { style: { ...cfg.style, fontSize: Number(e.target.value) } });
};
$('color').onchange = async (e) => {
  cfg = await bridge.invoke('settings:set', { style: { ...cfg.style, color: e.target.value } });
};
$('background').onchange = async (e) => {
  cfg = await bridge.invoke('settings:set', { style: { ...cfg.style, background: e.target.value } });
};
document.querySelectorAll('.presets button').forEach(btn => {
  btn.onclick = async () => {
    cfg = await bridge.invoke('settings:set', { style: presets[btn.dataset.preset] });
    render();
  };
});
$('always-on-top').onchange = async (e) => {
  cfg = await bridge.invoke('settings:set', { alwaysOnTop: e.target.checked });
};
$('borderless').onchange = async () => {
  await bridge.invoke('window:borderless');
};
$('bm-add').onclick = async () => {
  const title = $('bm-title').value.trim();
  const url = $('bm-url').value.trim();
  if (!url) return;
  const list = [...(cfg.bookmarks || [])];
  if (!list.some(b => b.url === url)) list.push({ title: title || url, url });
  cfg = await bridge.invoke('settings:set', { bookmarks: list });
  $('bm-title').value = '';
  $('bm-url').value = '';
  renderBookmarks();
};
$('reset').onclick = async () => {
  cfg = await bridge.invoke('settings:set', { style: presets.default });
  render();
};
