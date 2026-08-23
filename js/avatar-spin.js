// ── 头像悬停交互：加速旋转 + 放大 ──
// 物理模型：requestAnimationFrame 逐帧累积角速度，
// 悬停时加速到上限，移出后减速、回正到初始姿态，全程无跳变。
(() => {
  const MAX_VEL = 720;   // 旋转速度上限（度/秒，即 2 圈/秒）
  const ACCEL   = 720;   // 加/减速度（度/秒²，约 1 秒从静止加速到上限）
  const SCALE   = 1.15;  // 悬停放大倍数

  // 尊重系统"减少动态效果"设置，直接不启用该交互
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let img      = null;   // 当前头像元素
  let angle    = 0;      // 累计旋转角度（度）
  let vel      = 0;      // 当前角速度（度/秒）
  let scale    = 1;      // 当前缩放
  let hovering = false;
  let rafId    = null;
  let last     = 0;      // 上一帧时间戳

  function frame(now) {
    // 悬停时切换页面，头像会被 innerHTML 直接销毁，而元素被移除时
    // mouseout 各浏览器不一定触发 → hovering 卡在 true、vel 停在上限，
    // rAF 会永远对着一个脱离文档的节点写 transform（耗电 + 泄漏该节点）。
    // 这里主动收尾，与 animations.js 打字机的 isConnected 守卫保持一致。
    if (!img || !img.isConnected) {
      rafId    = null;
      img      = null;
      hovering = false;
      angle    = 0;
      vel      = 0;
      scale    = 1;
      return;
    }

    const dt = Math.min((now - last) / 1000, 0.05); // 防止切后台回来大跳帧
    last = now;

    // 1) 角速度：悬停时加速到上限，移出时减速到 0
    if (hovering) vel = Math.min(vel + ACCEL * dt, MAX_VEL);
    else          vel = Math.max(vel - ACCEL * dt, 0);

    angle += vel * dt;

    // 2) 停转后回正：转到最近的整圈，最多回退/补转半圈
    let angleSettled = false;
    if (!hovering && vel === 0) {
      const res    = ((angle % 360) + 360) % 360;   // 当前偏离整圈的角度
      const target = res > 180 ? angle + (360 - res) : angle - res;
      const d      = target - angle;
      angle += d * Math.min(1, dt * 10);            // 指数缓动回正
      angleSettled = Math.abs(d) < 0.05;
      if (angleSettled) angle = target;
    }

    // 3) 缩放：向目标值平滑逼近（指数缓动，启停都无突变）
    const targetScale = hovering ? SCALE : 1;
    scale += (targetScale - scale) * Math.min(1, dt * 8);

    img.style.transform = `rotate(${angle}deg) scale(${scale})`;

    // 4) 完全静止后停止动画循环，清理内联样式
    const scaleSettled = !hovering && Math.abs(scale - 1) < 0.001;
    if (!hovering && vel === 0 && angleSettled && scaleSettled) {
      rafId = null;
      angle = 0;
      scale = 1;
      img.style.transform = '';
      return;
    }
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (rafId) return;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  // 事件委托：头像由 markdown 动态渲染，绑定在 document 上，
  // 无论头像何时出现、页面如何切换都能生效。
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest('.avatar');
    if (!el) return;
    img = el;
    hovering = true;
    start();
  });

  document.addEventListener('mouseout', (e) => {
    if (e.target.closest('.avatar') === img) hovering = false;
  });
})();
