/* JudyWeb: render simple Markdown inside chat bubbles without touching the React bundle. */
(function () {
  'use strict';

  const STYLE_ID = 'judy-md-bubble-style';
  const BUBBLE = '[class*="bubble-"]';
  const SKIP = 'script,style,textarea,input,code,.md-code-block,[contenteditable="true"]';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function inline(text) {
    return esc(text)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  }

  function looksMarkdown(text) {
    return /(\*\*[^*]+\*\*|`[^`]+`)/.test(text);
  }

  function renderBubble(el) {
    if (!el) return;
    const text = el.textContent || '';
    if (!looksMarkdown(text)) return;
    // 消息气泡里可能被 React 拆成多个 span；只要没有图片/按钮/链接，
    // 就按整个气泡重新渲染，避免 ** 被拆到不同文本节点后漏掉。
    if (el.querySelector('img,button,audio,video,a')) return;
    el.innerHTML = inline(text);
  }

  function walk(root) {
    if (!root || root.nodeType !== 1) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !looksMarkdown(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const html = inline(node.nodeValue || '');
      if (html === esc(node.nodeValue || '')) return;
      const span = document.createElement('span');
      span.className = 'judy-md-inline';
      span.innerHTML = html;
      node.parentNode.replaceChild(span, node);
    });
  }

  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    // 先整块处理气泡，再处理零散文本。反过来的话，walk 会先把
    // 气泡里的 ** 拆成多个 span，整块 fallback 就再也看不到完整标记了。
    if (root.querySelectorAll) root.querySelectorAll(BUBBLE).forEach(renderBubble);
    if (root.matches && root.matches(BUBBLE)) renderBubble(root);
    if (!root.closest(SKIP)) walk(root);
  }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.judy-md-inline strong,.bubble-_4cfe7 strong{font-weight:650;color:inherit}',
      '.judy-md-inline em,.bubble-_4cfe7 em{font-style:italic}',
      '.judy-md-inline code,.bubble-_4cfe7 code{font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Consolas,monospace);',
      'font-size:.92em;padding:1px 4px;border-radius:4px;',
      'background:color-mix(in srgb,currentColor 10%,transparent)}'
    ].join('');
    document.head.appendChild(style);
  }

  function boot() {
    ensureStyle();
    scan(document.body);
    new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') {
          const parent = m.target && m.target.parentElement;
          if (parent) scan(parent);
          continue;
        }
        m.addedNodes.forEach((node) => {
          if (node.nodeType === 1) scan(node);
        });
        if (m.type === 'childList' && m.target && m.target.nodeType === 1) {
          scan(m.target);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
