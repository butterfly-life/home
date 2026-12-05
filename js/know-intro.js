/* 知蝶百識：開場特效（2026-12-05）
   兩叢植物先疊在一起蓋住圖卡（設計稿的擺放），往下捲時左右分開、露出圖卡：
   - 開場進度 --o（0 → 1）：桌機這一段被釘在畫面上，依釘住期間的捲動算；手機、平板不釘住，依圖卡進入畫面的程度算
   - 前面那叢（右，plants-r）移得遠、往外轉得多、稍微放大；後面那叢（左，plants-l）移得近、轉得少 → 視差、偽 3D（CSS 用 --o 算位置）
   - 滑鼠移動時兩叢也各自依深度微微錯開（--mx／--my）
   - 植物分開到一半以上，「知蝶百識」標題才逐字浮現；捲回去蓋上時重置，下次再播 */
(() => {
  const kn = document.getElementById('kIntro');
  if (!kn) return;
  const title = document.getElementById('smokeT');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const ease = t => t * t * (3 - 2 * t);
  const pinned = () => getComputedStyle(kn.querySelector('.kn-pin')).position === 'sticky';
  let tx = 0, ty = 0, mx = 0, my = 0, lastO = -1;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  const frame = () => {
    requestAnimationFrame(frame);
    const r = kn.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < -50 || r.top > vh + 50) return;           // 不在畫面上就不算
    let p;
    if (reduce) p = 1;
    else if (pinned()) p = clamp01(-r.top / Math.max(1, r.height - vh));   // 釘住期間的捲動進度
    else p = clamp01((vh * .95 - r.top) / (vh * .75));                    // 手機：圖卡從畫面下方進來的程度
    const o = ease(clamp01((p - .04) / .7));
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
