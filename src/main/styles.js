const injected = new WeakMap();

function buildCSS(style, url = '') {
  if (!style.enabled) return '';
  const size = Number(style.fontSize) || 16;
  const color = style.color || '#222222';
  const bg = style.background || '#ffffff';

  const base = `
    html, body { background-color: ${bg} !important; }
    body { color: ${color} !important; font-size: ${size}px !important; line-height: 1.7 !important; }
    p, span, li, a, em, strong, time, h1, h2, h3, h4, h5, h6, blockquote, article, section {
      color: ${color} !important;
      font-size: ${size}px !important;
      line-height: 1.7 !important;
    }
    a { color: #376996 !important; }
    img, svg, video, canvas { max-width: 100% !important; }
  `;

  let site = '';
  if (/zhihu\.com/.test(url)) {
    site = `
      .App-main, .QuestionPage, .Post-Main, .RichContent, .ContentItem, .Card,
      .TopstoryItem, .AnswerItem, .QuestionAnswerContent, .Post-RichTextContainer {
        background-color: ${bg} !important;
      }
      .Modal, .CSSPatternModal { background-color: ${bg} !important; }
    `;
  } else if (/weibo\.com/.test(url)) {
    site = `
      #app, .WB_cardwrap, .card-wrap, .feed_list, .wbc, .WB_main_r, .WB_main_l {
        background-color: ${bg} !important;
      }
    `;
  } else if (/reddit\.com/.test(url)) {
    site = `
      shreddit-app, shreddit-post, [slot="post-content"], .shreddit-app, shreddit-comment {
        background-color: ${bg} !important;
        color: ${color} !important;
        font-size: ${size}px !important;
      }
    `;
  }

  return base + site;
}

function shadowScript(css) {
  return `(() => {
    const cssText = ${JSON.stringify(css)};
    document.querySelectorAll('style[data-fish-style]').forEach(s => s.remove());
    const seen = new WeakSet();
    const walk = (root) => {
      if (!root || seen.has(root)) return;
      seen.add(root);
      try {
        const s = document.createElement('style');
        s.setAttribute('data-fish-style', '1');
        s.textContent = cssText;
        root.appendChild(s);
        root.querySelectorAll('*').forEach(el => {
          if (el.shadowRoot) walk(el.shadowRoot);
        });
      } catch (e) {}
    };
    walk(document);
  })();`;
}

async function apply(webContents, style, url) {
  if (!webContents || webContents.isDestroyed()) return;
  const css = buildCSS(style, url);
  try {
    const old = injected.get(webContents);
    if (old) {
      await webContents.removeInsertedCSS(old);
      injected.delete(webContents);
    }
    if (css) {
      const key = await webContents.insertCSS(css, { cssOrigin: 'user' });
      injected.set(webContents, key);
      await webContents.executeJavaScript(shadowScript(css)).catch(() => {});
    }
  } catch (e) {
    console.error('[styles] apply failed:', e.message);
  }
}

module.exports = { apply, buildCSS };
