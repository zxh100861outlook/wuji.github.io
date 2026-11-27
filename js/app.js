const contentEl = document.getElementById('content');

// ── 从标题文字生成锚点 id ──
// ⚠️ 请勿修改此函数：它的输出就是对外可见的锚点 URL，
// 任何改动都会让已经分享出去的 #锚点 链接全部失效。
function slugify(text) {
  return text.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^\w\u4e00-\u9fa5-]/g, '');
}

// ── 给标题分配锚点 id ──
// 必须与 buildTOC 分开：目录只在标题 ≥2 个时才渲染，但 id 得无条件分配，
// 否则只有单个标题的页面（about.md）锚点会整体失效。
// 重名时才追加 -1/-2 后缀，首次出现的标题一律保持 slugify 原值不变。
function assignHeadingIds(headings) {
  const used = new Set();
  headings.forEach(h => {
    if (h.id) { used.add(h.id); return; }
    const base = slugify(h.textContent);
    let id = base;
    for (let n = 1; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    h.id = id;
  });
}

// ── 根据渲染后的内容生成页内目录 ──
// 文章页使用侧边栏目录，其他页面使用页内目录。
function buildTOC() {
  const headings = contentEl.querySelectorAll('h2, h3');
  assignHeadingIds(headings);
  if (headings.length < 2) return;

  const isArticles = document.body.dataset.page === 'articles.md';
  
  // 文章页：生成侧边栏目录
  if (isArticles) {
    buildSidebarTOC(headings);
    return;
  }
  
  // 其他页：生成页内目录
  const toc = document.createElement('nav');
  toc.className = 'toc';
  const caption = document.createElement('strong');
  caption.textContent = '目录';
  toc.appendChild(caption);

  const ul = document.createElement('ul');
  headings.forEach(h => {
    const li = document.createElement('li');
    if (h.tagName === 'H3') li.className = 'toc-h3';
    const a = document.createElement('a');
    a.setAttribute('href', '#' + h.id);
    a.textContent = h.textContent;
    li.appendChild(a);
    ul.appendChild(li);
  });
  toc.appendChild(ul);

  const h1 = contentEl.querySelector('h1');
  if (h1 && h1.parentNode === contentEl) h1.after(toc);
  else contentEl.insertBefore(toc, contentEl.firstChild);
}

// ── 文章页侧边栏目录 ──
let sidebarTocEl = null;

function buildSidebarTOC(headings) {
  // 移除旧的侧边栏
  if (sidebarTocEl) sidebarTocEl.remove();
  
  // 创建侧边栏
  sidebarTocEl = document.createElement('nav');
  sidebarTocEl.className = 'sidebar-toc';
  
  // 标题
  const title = document.createElement('div');
  title.className = 'sidebar-toc-title';
  title.textContent = '文章导航';
  sidebarTocEl.appendChild(title);
  
  // 搜索框
  const searchWrapper = document.createElement('div');
  searchWrapper.className = 'sidebar-search';
  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.className = 'sidebar-search-input';
  searchInput.placeholder = '搜索文章...';
  searchWrapper.appendChild(searchInput);
  sidebarTocEl.appendChild(searchWrapper);
  
  // 文章列表（只包含 h2，不含 h3）
  const articles = Array.from(headings).filter(h => h.tagName === 'H2');
  const ul = document.createElement('ul');
  ul.className = 'sidebar-toc-list';
  
  articles.forEach(h => {
    const li = document.createElement('li');
    li.dataset.title = h.textContent.toLowerCase();
    const a = document.createElement('a');
    a.setAttribute('href', '#' + h.id);
    a.textContent = h.textContent;
    li.appendChild(a);
    ul.appendChild(li);
  });
  sidebarTocEl.appendChild(ul);
  
  document.body.appendChild(sidebarTocEl);
  
  // 搜索功能
  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    const items = ul.querySelectorAll('li');
    
    items.forEach(li => {
      const title = li.dataset.title;
      if (!query || title.includes(query)) {
        li.style.display = '';
      } else {
        li.style.display = 'none';
      }
    });
  });
  
  // 显示侧边栏，主区域添加偏移
  requestAnimationFrame(() => {
    sidebarTocEl.classList.add('visible');
    document.getElementById('main').classList.add('has-sidebar');
  });
  
  // 监听滚动高亮当前章节
  setupSidebarTocHighlight(articles);
}

function setupSidebarTocHighlight(articles) {
  const links = sidebarTocEl.querySelectorAll('.sidebar-toc-list a');
  
  function updateHighlight() {
    const scrollY = window.scrollY;
    const offset = 100;
    
    let current = null;
    articles.forEach(h => {
      if (h.getBoundingClientRect().top + scrollY - offset <= scrollY) {
        current = h;
      }
    });
    
    links.forEach(link => {
      link.classList.remove('active');
      if (current && link.getAttribute('href') === '#' + current.id) {
        link.classList.add('active');
      }
    });
  }
  
  window.addEventListener('scroll', updateHighlight, { passive: true });
  updateHighlight();
}

// 隐藏侧边栏
function hideSidebarTOC() {
  if (sidebarTocEl) {
    sidebarTocEl.classList.remove('visible');
    sidebarTocEl.remove();
    sidebarTocEl = null;
  }
  document.getElementById('main').classList.remove('has-sidebar');
}

// ── 滚动到锚点，返回是否命中 ──
// scroll-padding-top 由 CSS 负责，保证标题不被 sticky 导航栏压住
function scrollToAnchor(anchor, behavior = 'smooth') {
  const el = document.getElementById(anchor);
  if (!el) return false;
  el.scrollIntoView({ behavior, block: 'start' });
  return true;
}

// ── 等内容区图片加载稳定（带超时上限，避免慢图无限拖住校正）──
function imagesSettled(root, timeout = 3000) {
  const pending = Array.from(root.querySelectorAll('img')).filter(img => !img.complete);
  if (!pending.length) return Promise.resolve();

  const loaded = Promise.all(pending.map(img => new Promise(resolve => {
    img.addEventListener('load',  resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  })));
  return Promise.race([loaded, new Promise(r => setTimeout(r, timeout))]);
}

// 加载代号：快速连点导航时会有多个 fetch 并发，
// 只让最后一次生效，否则慢的那个返回后会覆盖掉新页面
let loadSeq = 0;

// ── 加载并渲染 md 文件 ──
async function loadDoc(file, anchor) {
  const seq = ++loadSeq;
  contentEl.innerHTML = '<p style="color:#9aa3b8;text-align:center;">加载中...</p>';
  // 记录当前页，供阅读进度条判断；不用 hash 判断是因为点击目录会把 hash 冲掉
  document.body.dataset.page = file;

  try {
    if (!window.marked) throw new Error('Markdown 渲染器加载失败，请检查网络');

    const res = await fetch('docs/' + file);
    if (!res.ok) throw new Error('文件未找到');
    const md = await res.text();
    if (seq !== loadSeq) return;   // 期间已有新导航，丢弃本次结果

    contentEl.innerHTML = marked.parse(md);

    // 修复图片路径：为相对路径添加 docs/ 前缀，但首页头像例外
    contentEl.querySelectorAll('img').forEach(img => {
      const src = img.getAttribute('src');
      // 用协议正则判断外链，startsWith('http') 会把名为 http-guide.png 的本地图片误判掉
      if (!src || /^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith('//') || src.startsWith('/')) return;

      const normalizedSrc = src.replace(/^\.\//, '');
      if (file === 'home.md' && normalizedSrc === 'wuji.png') return;  // 头像在仓库根目录

      img.src = 'docs/' + normalizedSrc;
    });

    // 非文章页隐藏侧边栏
    if (file !== 'articles.md') hideSidebarTOC();
    
    buildTOC();

    if (anchor) {
      scrollToAnchor(anchor);
      // md 里的图片没有固有尺寸，解码完成后的回流会把锚点位置顶走
      // ——这才是"祖传锚点问题"的成因，原来用 setTimeout(50) 赌不赢一张 1.3MB 的图。
      // 图片稳定后无动画校正一次。
      imagesSettled(contentEl).then(() => {
        if (seq === loadSeq) scrollToAnchor(anchor, 'auto');
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  } catch (e) {
    if (seq !== loadSeq) return;
    contentEl.innerHTML = `<p style="color:#d98a8a;">无法加载文档：${e.message}</p>`;
  }
}

function toggleMenu() {
  const nav = document.getElementById('mobileNav');
  const open = nav.classList.toggle('open');
  const btn = document.querySelector('.menu-toggle');
  if (btn) btn.setAttribute('aria-expanded', String(open));
}

// ── 导航：只改 hash，实际加载统一交给 hashchange → loadFromHash ──
// 目标与当前 hash 相同时不重复写入，避免堆出一串相同的历史记录
function navigate(file, anchor) {
  const target = anchor ? `${file}/${anchor}` : file;
  if (decodeURIComponent(location.hash.slice(1)) === target) { loadFromHash(); return; }
  location.hash = target;
}

// ── 解析 URL hash 决定初始页面 ──
function loadFromHash() {
  const hash = decodeURIComponent(location.hash.slice(1));
  if (!hash) { loadDoc('home.md'); return; }

  const slashIdx = hash.indexOf('/');
  const file   = slashIdx === -1 ? hash : hash.slice(0, slashIdx);
  const anchor = slashIdx === -1 ? null  : hash.slice(slashIdx + 1);

  // 纯锚点（无 .md）：页内已有该标题就直接滚动（点击目录走这条路），
  // 否则当作博客文章锚点，先加载 articles.md 再跳
  if (!file.endsWith('.md')) {
    if (!scrollToAnchor(hash)) loadDoc('articles.md', hash);
    return;
  }

  loadDoc(file, anchor);
}

// 监听 hash 变化（导航点击、目录点击、浏览器前进/后退）
window.addEventListener('hashchange', loadFromHash);

// 窄屏展开菜单后把窗口放大到桌面宽度，菜单会残留 —— 一并收起
window.addEventListener('resize', () => {
  const nav = document.getElementById('mobileNav');
  if (window.innerWidth > 640 && nav.classList.contains('open')) toggleMenu();
});

// 初始加载
loadFromHash();
