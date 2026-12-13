/* 知蝶百識：開場特效（2026-12-05，12-12、12-13 修正）
   兩叢植物先疊在一起蓋住圖卡（設計稿的擺放），先靜置一段，再左右分開退場、露出圖卡：
   - 圖層：右叢（plants-r）在下層、左叢（plants-l）在上層；用不同的移動速度與從底部放大做出前後視差，底部永遠貼齊
   - 桌機：這一段釘在畫面上（釘住的高度＝圖卡＋上下留白，在畫面上垂直置中）；
     植物的底部對齊「畫面底部」（--below＝釘住區塊下方到畫面底的距離）→ 植物下面不會空一段
   - 上方留白（padding-top）依植物實際高度算：植物頂端只比這一段的上緣多伸出一點點葉尖（--lap），不會蓋到介紹的箭頭與節點
   - 觸控裝置（平板、手機）靜置更久、分開得更慢；手機不釘住，依圖卡進入畫面的程度算
   - 滑鼠移動時兩叢依深度微微錯開；植物分開到一半以上「知蝶百識」標題才逐字浮現，捲回去蓋上時重置 */
(() => {
  const kn = document.getElementById('kIntro');
  if (!kn) return;
  const pin = kn.querySelector('.kn-pin'), title = document.getElementById('smokeT');
  const plant = kn.querySelector('.kn-plants img');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const ease = t => t * t * (3 - 2 * t);
  const pinned = () => getComputedStyle(pin).position === 'sticky';
  const RUN = coarse ? 2.2 : 1.4;                            // 釘住期間要捲多少距離（畫面高的倍數）
  const HOLD = coarse ? .45 : .38;                           // 前段靜置不動的比例，之後才左右分開退場
  const padTop = () => parseFloat(getComputedStyle(kn).paddingTop) || 0;
  let tx = 0, ty = 0, mx = 0, my = 0, lastO = -1;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  const layout = () => {
    const vh = innerHeight, ph = pin.offsetHeight, isPin = pinned();
    const below = isPin ? Math.max(0, (vh - ph) / 2) : 0;   // 釘住時，釘住區塊下方到畫面底的距離
    kn.style.setProperty('--below', below + 'px');
    // 上方留白：植物頂端最多比這一段上緣多伸出 --lap（約 3% 畫面高的葉尖），至少留 8vh
    const plantH = plant ? plant.offsetHeight : 0;
    const pad = Math.max(vh * .08, plantH - ph - below - vh * .03);
    kn.style.paddingTop = pad + 'px';
    if (!isPin) { kn.style.height = ''; pin.style.top = ''; return; }
    pin.style.top = below + 'px';
    kn.style.height = (pad + ph + vh * RUN) + 'px';         // 上方留白＋釘住區塊＋捲動距離
  };
  addEventListener('resize', layout);
  addEventListener('load', layout);
  if (plant) plant.addEventListener('load', layout);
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
    } else {                                                  // 手機：圖卡頂端從畫面底部捲到畫面上方的過程（拉長距離，分開得慢一點）
      const pr = pin.getBoundingClientRect();
      p = clamp01((vh - pr.top) / (vh * 1.35));
    }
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
