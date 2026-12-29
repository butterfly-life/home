/* 生活史：卵、幼蟲、蛹、成蟲（2026-12-18；2026-12-22 拿掉視差）
   桌機（橫向畫面）：
   - 整張背景（.lc-canvas，寬＝畫面寬、高依原圖比例）跟著頁面正常捲動，不黏住、不另外移動
   - 四個方形與文字放在背景的對應位置（設計稿的座標）
   - 進場：每一區捲進畫面才加上 .in 播放進場；整段離開到畫面下方時重置，下次再播
   手機、直向平板（.lc-stack）：
   - 四區改成上下排；背景鋪滿整段、跟著頁面正常捲動
   - 每一區捲進畫面才進場 */
(() => {
  const lc = document.getElementById('k-cycle');
  if (!lc || !lc.classList.contains('lc')) return;
  const canvas = lc.querySelector('.lc-canvas');
  const items = [...lc.querySelectorAll('.lc-st, .lc-next')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RATIO = 4224 / 4095;                                // 背景原圖的高寬比
  let stack = null;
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
    // 2026-12-22：一定放在成蟲那一區下方、保持間距（不再為了留在背景圖裡而往上疊到成蟲的文字框）；放不下時這一段稍微加高（layout）
    // 2026-12-29：標題上方要留出藍色圖塊凸圓（--arch，同 CSS 的 clamp(50px,8vw,130px)）的高度，凸圓才不會蓋到成蟲卡片
    // 2026-12-29（二）：藍色圖塊拿掉 → 標題直接放在背景圖裡、成蟲下方的空位（偏上一點）；放不下才往下推（layout 會加高）
    if (next && prev) {
      const room = H - prev.b - next.offsetHeight;
      next.style.top = (prev.b + (room > 40 ? Math.max(14, room * .3) : GAP * .8)) + 'px';
    }
  };

  const isStack = () => innerWidth < 760 || innerWidth / innerHeight < 1.1;
  const layout = () => {
    stack = isStack();
    lc.classList.toggle('lc-stack', stack);
    if (stack) { lc.style.height = ''; canvas.style.height = ''; canvas.style.transform = ''; lc.style.removeProperty('--lch'); boxes.forEach(b => { b.style.top = ''; }); return; }
    const H = lc.clientWidth * RATIO;
    lc.style.setProperty('--lch', H + 'px');                // 背景圖的高度（不用 CSS aspect-ratio：舊版 iPad Safari 不支援）
    canvas.style.height = H + 'px';
    canvas.style.transform = '';
    spread(H);
    const nb = lc.querySelector('.lc-next');                // 標題框位置與高度 → 後面那條藍色橫帶對齊用（CSS --nt、--nh）
    let need = H;
    if (nb) {
      lc.style.setProperty('--nt', nb.offsetTop + 'px');
      lc.style.setProperty('--nh', nb.offsetHeight + 'px');
      need = Math.max(H, nb.offsetTop + nb.offsetHeight + H * .02);
      // 和下一段森林的交疊只發生在標題下面那一小段（成蟲、標題背後都是這一段自己的背景圖，不會透出森林）
      lc.style.setProperty('--kgx', Math.max(innerHeight * .06, Math.min(innerHeight * .12, need - nb.offsetTop - nb.offsetHeight - 6)) + 'px');
    }
    // 2026-12-22：不要視差 → 不再黏住、背景不再另外移動；整段高度＝背景圖的高度（標題框放不下時再加高一點），跟著頁面正常捲動
    lc.style.height = need + 'px';
  };
  addEventListener('resize', layout);
  addEventListener('load', layout);
  if (document.fonts) document.fonts.ready.then(layout);
  layout();

  const frame = () => {
    requestAnimationFrame(frame);
    const r = lc.getBoundingClientRect(), vh = innerHeight;
    // 整段都還在畫面下方（還沒捲到、或往上捲回去了）→ 全部瞬間重置（不播退場），下次捲到時再進場
    if (r.top > vh) { if (!lc.classList.contains('lc-reset')) { lc.classList.add('lc-reset'); items.forEach(el => el.classList.remove('in')); } return; }
    lc.classList.remove('lc-reset');
    if (r.bottom < -50) return;
    // 每一區（方形；沒有方形就用文字）捲進畫面約 82% 高時進場；只有進場，出現後跟著頁面捲走（不播退場）
    items.forEach(el => {
      const a = el.querySelector('.lc-sq') || el.querySelector('.lc-tx') || el;
      if (reduce || a.getBoundingClientRect().top < vh * .82) el.classList.add('in');
    });
  };
  requestAnimationFrame(frame);
})();
