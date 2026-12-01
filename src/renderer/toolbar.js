const bridge = window.api;
const urlInput = document.getElementById('url');
let state = { tabs: [], activeId: null, immersive: false, settingsOpen: false };

function renderTabs() {
  const box = document.getElementById('tabs');
  box.innerHTML = '';
  for (const tab of state.tabs) {
    const el = document.createElement('div');
    el.className = 'tab' + (tab.id === state.activeId ? ' active' : '');
    el.title = tab.url;

    const title = document.createElement('span');
    title.className = 'tab-title';
    title.textContent = tab.title || '新标签页';

    const close = document.createElement('span');
    close.className = 'tab-close';
    close.textContent = '\u00d7';
    close.title = '关闭标签';
    close.onclick = (e) => { e.stopPropagation(); bridge.invoke('tabs:close', tab.id); };

    el.appendChild(title);
    el.appendChild(close);
    el.onclick = () => bridge.invoke('tabs:switch', tab.id);
    box.appendChild(el);
  }
}

bridge.on('tabs:updated', (data) => {
  state = { ...state, ...data };
  renderTabs();
});

bridge.on('nav:updated', (data) => {
  if (document.activeElement !== urlInput) urlInput.value = data.url === 'about:blank' ? '' : data.url;
  document.getElementById('btn-back').disabled = !data.canGoBack;
  document.getElementById('btn-forward').disabled = !data.canGoForward;
});

document.getElementById('new-tab').onclick = () => bridge.invoke('tabs:new', 'about:blank');
document.getElementById('btn-back').onclick = () => bridge.invoke('nav:back');
document.getElementById('btn-forward').onclick = () => bridge.invoke('nav:forward');
document.getElementById('btn-reload').onclick = () => bridge.invoke('nav:reload');
document.getElementById('btn-sites').onclick = () => bridge.invoke('sites:menu');
document.getElementById('btn-settings').onclick = () => bridge.invoke('settings:open');
document.getElementById('btn-help').onclick = () => bridge.invoke('help:open');
document.getElementById('btn-immersive').onclick = () => bridge.invoke('view:immersive');
document.getElementById('btn-hide').onclick = () => bridge.invoke('window:hide');
document.getElementById('btn-close').onclick = () => bridge.invoke('window:close');
document.getElementById('btn-min').onclick = () => bridge.invoke('window:minimize');

urlInput.onkeydown = (e) => {
  if (e.key === 'Enter') {
    bridge.invoke('nav:go', urlInput.value);
    urlInput.blur();
  }
};

document.getElementById('btn-bookmark').onclick = async () => {
  const cfg = await bridge.invoke('settings:get');
  const active = state.tabs.find(t => t.id === state.activeId);
  if (!active || !active.url || active.url === 'about:blank') return;
  const list = cfg.bookmarks || [];
  if (!list.some(b => b.url === active.url)) {
    list.push({ title: active.title || active.url, url: active.url });
    await bridge.invoke('settings:set', { bookmarks: list });
  }
  const btn = document.getElementById('btn-bookmark');
  btn.textContent = '\u2605';
  setTimeout(() => { btn.textContent = '\u2606'; }, 1200);
};

bridge.invoke('ui:ready');
