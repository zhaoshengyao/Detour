const bridge = window.api;
document.getElementById('close').onclick = () => bridge.invoke('help:close');
