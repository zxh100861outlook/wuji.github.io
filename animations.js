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
