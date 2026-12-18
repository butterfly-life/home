/* 生活史：卵、幼蟲、蛹、成蟲（2026-12-18）
   桌機（橫向畫面）：
   - .lc-stick 黏在畫面上；整張背景（.lc-canvas，寬＝畫面寬、高依原圖比例）隨捲動從頂部往下移到底部
   - 四個方形與文字放在背景的對應位置（設計稿的座標），跟著背景一起移動
   - 進場：捲到某個階段（進度超過門檻，而且那一區大部分已經在畫面裡）才加上 .in 播放進場；捲回去就收回，下次再播
   手機、直向平板（.lc-stack）：
   - 四區改成上下排；背景黏在畫面後面，隨捲動從圖的上方移到下方（--lcy）
   - 每一區捲進畫面才進場 */
(() => {
  const lc = document.getElementById('k-cycle');
  if (!lc || !lc.classList.contains('lc')) return;
  const canvas = lc.querySelector('.lc-canvas');
  const items = [...lc.querySelectorAll('.lc-st, .lc-next')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const RATIO = 4224 / 4095;                                // 背景原圖的高寬比
  // 各區的進場門檻（桌機的捲動進度）：完全變態、卵、幼蟲、蛹、成蟲、下一段小標
  const TH = [0, .08, .32, .55, .78, .93];                   // 2026-12-18：拉開間隔，每一區出現後停留一段，才輪到下一區
  let stack = null, T = 0;
  // 各區的文字框：和對應的方形「垂直置中」對齊；如果跟前一區左右重疊、上下又太近，才往下移（至少留 GAP）
  // 最後一段小標：放在成蟲那一區下方，並且一定留在背景圖裡（不再把畫面往下加長）
  const boxes = [...lc.querySelectorAll('.lc-st .lc-tx, .lc-next')];
  const spread = H => {
    const GAP = H * .022;
    boxes.forEach(b => { b.style.top = ''; });
    let prev = null;
    lc.querySelectorAll('.lc-st').forEach(st => {
      const tx = st.querySelector('.lc-tx'), sq = st.querySelector('.lc-sq');
      if (!tx) return;
      let top = sq ? sq.offsetTop + sq.offsetHeight / 2 - tx.offsetHeight / 2 : tx.offsetTop;   // 和方形垂直置中
      if (prev) {
        const overlapX = tx.offsetLeft < prev.r && tx.offsetLeft + tx.offsetWidth > prev.l;
        if (overlapX && top < prev.b + GAP) top = prev.b + GAP;
      }
      tx.style.top = top + 'px';
      const bottom = Math.max(top + tx.offsetHeight, sq ? sq.offsetTop + sq.offsetHeight : 0);
      prev = { l: Math.min(tx.offsetLeft, sq ? sq.offsetLeft : 1e9), r: Math.max(tx.offsetLeft + tx.offsetWidth, sq ? sq.offsetLeft + sq.offsetWidth : 0), b: bottom };
    });
    const next = lc.querySelector('.lc-next');
    if (next && prev) next.style.top = Math.min(prev.b + GAP * .8, H - next.offsetHeight - H * .012) + 'px';
  };

  const isStack = () => innerWidth < 760 || innerWidth / innerHeight < 1.1;
  const layout = () => {
    stack = isStack();
    lc.classList.toggle('lc-stack', stack);
    if (stack) { lc.style.height = ''; canvas.style.height = ''; canvas.style.transform = ''; lc.style.removeProperty('--lch'); boxes.forEach(b => { b.style.top = ''; }); return; }
    const vh = innerHeight, H = lc.clientWidth * RATIO;
    lc.style.setProperty('--lch', H + 'px');                // 背景圖的高度（不用 CSS aspect-ratio：舊版 iPad Safari 不支援）
    canvas.style.height = H + 'px';
    spread(H);
    const CH = H;                                           // 2026-12-18：不再把畫面往下加長，最後一段小標也放在原圖裡
    canvas.style.height = CH + 'px';
    T = Math.max(0, CH - vh);                               // 背景要往上移的總距離（到最底：最後一段小標完整出現）
    lc.style.height = (vh + Math.max(T * 2.6, vh * 4.2)) + 'px';   // 捲動距離：讓四個階段一個一個出現，中間留足夠的停頓
  };
  addEventListener('resize', layout);
  addEventListener('load', layout);
  if (document.fonts) document.fonts.ready.then(layout);
  layout();

  // 某一區的「主體」（方形；沒有方形就用文字）在背景上的位置
  const anchor = el => el.querySelector('.lc-sq') || el.querySelector('.lc-tx') || el;

  const frame = () => {
    requestAnimationFrame(frame);
    const r = lc.getBoundingClientRect(), vh = innerHeight;
    // 整段都還在畫面下方（還沒捲到、或往上捲回去了）→ 全部瞬間重置（不播退場），下次捲到時再進場
    if (r.top > vh) { if (!lc.classList.contains('lc-reset')) { lc.classList.add('lc-reset'); items.forEach(el => el.classList.remove('in')); } return; }
    lc.classList.remove('lc-reset');
    if (r.bottom < -50) return;
    const p = reduce ? 1 : clamp01(-r.top / Math.max(1, r.height - vh));
    if (stack) {
      lc.style.setProperty('--lcy', (p * 100).toFixed(2) + '%');   // 背景從圖的上方往下移
      items.forEach(el => {
        const b = el.getBoundingClientRect();
        if (b.top < vh * .82) el.classList.add('in');           // 只有進場；出現後就固定在原位，隨頁面捲走（不播退場）
      });
      return;
    }
    const y = -p * T;
    canvas.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
    items.forEach((el, i) => {
      const a = anchor(el);
      const top = a.offsetTop + y, h = a.offsetHeight;       // 主體在畫面上的位置（黏住的區塊從畫面頂端開始）
      const inside = top + h * .6 <= vh && top + h * .4 >= 0;
      const on = reduce || (p >= TH[Math.min(i, TH.length - 1)] && inside);
      if (on) el.classList.add('in');                         // 只有進場；出現後就固定在背景上的位置，跟著背景／頁面捲出畫面（不播退場）
    });
  };
  requestAnimationFrame(frame);
})();
