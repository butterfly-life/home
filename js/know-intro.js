/* 知蝶百識：開場特效（2026-12-05，12-12 修正）
   兩叢植物先疊在一起蓋住圖卡（設計稿的擺放），往下捲時左右分開、露出圖卡：
   - 圖層：右叢（plants-r）在下層、左叢（plants-l）在上層；不用 3D 旋轉（兩個 3D 平面會互相切掉一塊），
     改用不同的移動速度與從底部放大做出前後的視差 → 底部永遠貼齊、不會傾斜留白
   - 開場進度 --o（0 → 1）：桌機這一段被釘在畫面上（釘住的高度＝圖卡高度＋上下留白，圖卡下方不會空一大段），
     手機、平板不釘住，依圖卡進入畫面的程度算
   - 滑鼠移動時兩叢也各自依深度微微錯開（--mx／--my）
   - 植物分開到一半以上，「知蝶百識」標題才逐字浮現；捲回去蓋上時重置，下次再播 */
(() => {
  const kn = document.getElementById('kIntro');
  if (!kn) return;
  const pin = kn.querySelector('.kn-pin'), title = document.getElementById('smokeT');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const ease = t => t * t * (3 - 2 * t);
  const pinned = () => getComputedStyle(pin).position === 'sticky';
  const RUN = 1.4;                                           // 釘住期間要捲多少距離（畫面高的倍數）：前段靜置、後段退場
  const HOLD = .38;                                          // 前 38% 植物靜置不動（蓋住圖卡），之後才左右分開退場
  const padTop = () => parseFloat(getComputedStyle(kn).paddingTop) || 0;
  let tx = 0, ty = 0, mx = 0, my = 0, lastO = -1;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // 釘住的區塊高度跟著圖卡走：整段高度＝釘住區塊＋開場的捲動距離；釘住時在畫面上垂直置中
  const layout = () => {
    if (!pinned()) { kn.style.height = ''; pin.style.top = ''; return; }
    const ph = pin.offsetHeight, vh = innerHeight;
    pin.style.top = Math.max(0, (vh - ph) / 2) + 'px';
    kn.style.height = (padTop() + ph + vh * RUN) + 'px';      // 上方留白＋釘住區塊＋捲動距離
  };
  addEventListener('resize', layout);
  addEventListener('load', layout);
  if (document.fonts) document.fonts.ready.then(layout);
  layout();

  const frame = () => {
    requestAnimationFrame(frame);
    const r = kn.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < -50 || r.top > vh + 50) return;           // 不在畫面上就不算
    let p;
    if (reduce) p = 1;
    else if (pinned()) {                                      // 釘住期間的捲動進度
      const start = parseFloat(pin.style.top) || 0;
      p = clamp01((start - (r.top + padTop())) / Math.max(1, r.height - padTop() - pin.offsetHeight));
    } else p = clamp01((vh * .95 - r.top) / (vh * .75));     // 手機：圖卡從畫面下方進來的程度
    const o = ease(clamp01((p - HOLD) / (1 - HOLD - .04)));  // 靜置 → 退場
    mx += (tx - mx) * .06; my += (ty - my) * .06;
    if (Math.abs(o - lastO) > .0005) { kn.style.setProperty('--o', o.toFixed(4)); lastO = o; }
    kn.style.setProperty('--mx', mx.toFixed(3)); kn.style.setProperty('--my', my.toFixed(3));
    if (title) {
      if (o > .55) title.classList.add('in');
      else if (o < .15) title.classList.remove('in');
    }
  };
  requestAnimationFrame(frame);
})();
