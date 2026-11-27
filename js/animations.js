// ── 页面动画：打字机主标题 ──
// 为什么不用纯 CSS steps()：标题文字存在 home.md 里、由 marked 动态渲染，
// CSS 方案必须硬编码字符数与动画时长，且中文字符宽度无法用 ch 精确控制，
// 标题一旦修改动画就会错位，因此用 JS 按实际字数逐字输出。
(() => {
  // 尊重系统"减少动态效果"设置，标题直接正常显示
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const SPEED       = 65;    // 打字速度：毫秒/字符（50-80 之间）
  const CURSOR_HOLD = 1000;  // 打完字后光标继续闪烁 1 秒

  function typeTitle(h1) {
    const text = h1.textContent;
    if (!text) return;

    h1.textContent = '';

    // 光标作为一个 span 始终保持在文字末尾
    const cursor = document.createElement('span');
    cursor.className = 'typewriter-cursor';
    cursor.textContent = '|';
    h1.appendChild(cursor);

    let i = 0;
    const timer = setInterval(() => {
      // 打字途中页面被切换，旧标题已脱离文档，直接中止
      if (!h1.isConnected) { clearInterval(timer); return; }

      h1.insertBefore(document.createTextNode(text[i++]), cursor);

      if (i >= text.length) {
        clearInterval(timer);
        // 光标再闪烁 1 秒，然后淡出并移除
        setTimeout(() => {
          cursor.classList.add('typewriter-cursor--done');
          setTimeout(() => cursor.remove(), 400);
        }, CURSOR_HOLD);
      }
    }, SPEED);
  }

  // 主标题由 markdown 动态渲染，用 MutationObserver 等它出现；
  // done 标记保证整个页面生命周期内只打字一次
  let done = false;
  const contentEl = document.getElementById('content');
  const observer = new MutationObserver(() => {
    if (done) return;
    const h1 = document.querySelector('.home-hero h1');
    if (!h1) return;
    done = true;
    typeTitle(h1);
  });
  observer.observe(contentEl, { childList: true, subtree: true });
})();



// ── 顶部阅读进度条 ──
// 进度按"当前 h2 小节"分段：滚过一个 h2 就归零重计，
// 顶部标签同步显示当前小节标题；页面没有 h2 时退化为整页滚动进度。
(() => {
  const REF = 120; // 判定线：距视口顶部多少像素处算"经过"了某个 h2

  // 进度条 DOM（JS 生成，不改动 index.html）
  const container = document.createElement('div');
  container.className = 'reading-progress';
  const bar = document.createElement('div');
  bar.className = 'reading-progress-bar';
  const label = document.createElement('span');
  label.className = 'reading-progress-label';
  container.append(bar, label);
  document.body.appendChild(container);

  let sections = []; // [{ el, title }]，每次内容渲染后重新扫描

  function scan() {
    sections = Array.from(document.querySelectorAll('.content-card h2'))
      .map(el => ({ el, title: el.textContent.trim() }));
    update();
  }

  // 只在博客页（articles.md）生效。
  // 判据取自 loadDoc 写入的 body[data-page]，不能用 URL hash：
  // 点击页内目录会把 hash 冲成纯锚点，一点目录进度条就整条消失了。
  function isArticlesPage() {
    return document.body.dataset.page === 'articles.md';
  }

  function update() {
    // 非博客页：进度条与标签整体隐藏
    if (!isArticlesPage()) {
      bar.style.width = '0%';
      label.classList.remove('visible');
      return;
    }

    // 无 h2：整页滚动进度，标签隐藏
    if (!sections.length) {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      const p = total > 0 ? Math.min(Math.max(window.scrollY / total, 0), 1) : 0;
      bar.style.width = (p * 100).toFixed(2) + '%';
      label.classList.remove('visible');
      return;
    }

    const line = window.scrollY + REF;

    // 当前小节：判定线上方最近的一个 h2
    let idx = -1;
    for (let i = 0; i < sections.length; i++) {
      if (sections[i].el.getBoundingClientRect().top + window.scrollY <= line) idx = i;
    }

    // 尚未经过任何 h2：进度 0，预显示第一个小节标题
    if (idx === -1) {
      bar.style.width = '0%';
      label.textContent = sections[0].title;
      label.classList.add('visible');
      return;
    }

    const cur = sections[idx];
    const curTop = cur.el.getBoundingClientRect().top + window.scrollY;
    // 小节终点：下一个 h2；最后一个小节延伸到「能滚到的最底部」。
    // 必须减掉 innerHeight 再加回 REF —— 直接用 scrollHeight 的话判定线最大
    // 只能到 scrollHeight - innerHeight + REF，永远追不上终点，
    // 末节进度会卡在 60% 左右再也走不动。
    const nextTop = idx + 1 < sections.length
      ? sections[idx + 1].el.getBoundingClientRect().top + window.scrollY
      : document.documentElement.scrollHeight - window.innerHeight + REF;
    // 两个 h2 位置重合时分母会是 0，NaN 赋给 width 会让进度条卡住不动
    const span = Math.max(nextTop - curTop, 1);
    const p = Math.min(Math.max((line - curTop) / span, 0), 1);

    bar.style.width = (p * 100).toFixed(2) + '%';
    label.textContent = cur.title;
    label.classList.add('visible');
  }

  // 滚动 / 缩放：rAF 节流，避免每帧重复计算
  let ticking = false;
  function requestUpdate() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  }
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
  // 切换页面时立即按新页面显示/隐藏进度条
  window.addEventListener('hashchange', scan);

  // 内容由 markdown 动态渲染，渲染完成后重新扫描 h2；
  // 防抖避免打字机逐字插入时反复扫描
  let scanTimer = null;
  const observer = new MutationObserver(() => {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 150);
  });
  observer.observe(document.getElementById('content'), { childList: true, subtree: true });

  scan();
})();
