/* 首頁的滑鼠景深晃動：
   LOGO 跟著滑鼠立體傾斜（rotateX / rotateY），LOGO 後面的植物與前面的植物再各自錯開一點 → LOGO 本身有前後層次；
   用插值慢慢追上滑鼠，帶一點延遲與慣性。（四周的漂浮物件已依需求移除） */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hero = document.getElementById('hero'), logo = document.getElementById('logo');
  if (!hero || !logo) return;
  const back = document.getElementById('logoBack'), front = document.getElementById('logoFront');
  const text = hero.querySelector('.hero-text');
  // 首頁 LOGO 拆成兩層（蝶影 #logo、浮生 #logo2），各自的深度 --d 寫在 index.html
  const logos = [...hero.querySelectorAll('svg.logo')].map(el => ({ el, d: parseFloat(el.style.getPropertyValue('--d')) || 10 }));

  // 滑鼠位置（-1～1），平滑追上
  let tx = 0, ty = 0, mx = 0, my = 0, raf = 0, px = -9999, py = -9999;
  addEventListener('pointermove', e => {
    tx = e.clientX / innerWidth * 2 - 1;
    ty = e.clientY / innerHeight * 2 - 1;
    px = e.clientX; py = e.clientY;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { tx = ty = 0; px = py = -9999; });
  // 2026-12-18 觸控：手指在畫面上滑動時，LOGO 與山景圖層一樣跟著傾斜、錯開；手指離開後慢慢回正
  const onTouch = e => { const t = e.touches && e.touches[0]; if (!t) return; tx = t.clientX / innerWidth * 2 - 1; ty = t.clientY / innerHeight * 2 - 1; };
  addEventListener('touchstart', onTouch, { passive: true });
  addEventListener('touchmove', onTouch, { passive: true });
  addEventListener('touchend', () => { tx = ty = 0; }, { passive: true });

  /* ---------- LOGO 上的植物：游標靠近時變回彩色，離開 0.6 秒後慢慢褪成灰褐色 ----------
     SVG 的濾鏡不能直接做轉場，所以準備 7 階「從原色到灰褐色」的濾鏡，每株植物依目前程度一階一階換過去 */
  const NS = 'http://www.w3.org/2000/svg', STEPS = 6;
  const defs = document.createElementNS(NS, 'defs');
  // 灰褐色＝去彩度後帶一點棕（sepia），再稍微壓暗；中間各階用矩陣線性內插
  const SEP = [.393, .769, .189, 0, 0, .349, .686, .168, 0, 0, .272, .534, .131, 0, 0, 0, 0, 0, 1, 0].map((v, i) => i % 5 === 3 || i >= 15 ? v : v * .82);
  const ID = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
  for (let k = 1; k <= STEPS; k++) {
    const t = k / STEPS;
    defs.innerHTML += `<filter id="lfDull${k}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${ID.map((v, i) => (v + (SEP[i] - v) * t).toFixed(3)).join(' ')}"/></filter>`;
  }
  logo.prepend(defs);
  let plants = [];
  const collect = () => {
    plants = [...logo.querySelectorAll('#logoBack > g, #logoFront > g')].map(g => {
      const m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(g.getAttribute('transform') || '');
      return { g, x: m ? +m[1] : 0, y: m ? +m[2] : 0, lv: STEPS, far: 0 };   // lv：0 = 原色，STEPS = 最灰褐
    });
    plants.forEach(p => p.g.setAttribute('filter', `url(#lfDull${STEPS})`));
  };
  const NEAR = 190;                                     // 游標多近算「靠近」（px）
  let lastColor = 0;
  const colorPlants = now => {
    if (!plants.length || plants.length !== logo.querySelectorAll('#logoBack > g, #logoFront > g').length) collect();
    if (now - lastColor < 45) return;                   // 每一階約 45ms，全程約 0.3 秒
    lastColor = now;
    const m = logo.getScreenCTM();
    if (!m) return;
    for (const p of plants) {
      const sx = m.a * p.x + m.c * p.y + m.e, sy = m.b * p.x + m.d * p.y + m.f;
      const near = Math.hypot(sx - px, sy - py) < NEAR;
      let want = p.lv;
      if (near) {                                        // 靠近：立刻開始變回彩色
        p.far = 0; want = 0;
      } else { if (!p.far) p.far = now; if (now - p.far > 600) want = STEPS; }   // 離開 0.6 秒後才開始褪色
      p.near = near;
      if (want === p.lv) continue;
      p.lv += want > p.lv ? 1 : -1;
      if (p.lv) p.g.setAttribute('filter', `url(#lfDull${p.lv})`); else p.g.removeAttribute('filter');
    }
  };

  const draw = now => {
    raf = requestAnimationFrame(draw);
    if (hero.style.visibility === 'hidden') return;   // 已捲離首頁就不畫
    mx += (tx - mx) * .07; my += (ty - my) * .07;
    // 2026-12-02 山景圖層：滑鼠往哪邊，每層往反方向錯開 --d px（CSS 用 --mx／--my 算），近的層動得多 → 景深
    hero.style.setProperty('--mx', mx.toFixed(4)); hero.style.setProperty('--my', my.toFixed(4));
    // 視差：LOGO 跟著游標轉向（游標在哪一側，那一側就朝游標轉過來），並往反方向微微位移；「蝶影」「浮生」兩層依各自的深度位移
    const rot = `perspective(1100px) rotateY(${(mx * 11).toFixed(2)}deg) rotateX(${(-my * 9).toFixed(2)}deg) rotateZ(${(mx * 6 + mx * my * 2).toFixed(2)}deg) scale(${(1 + Math.hypot(mx, my) * .03).toFixed(4)})`;   // 平面上也跟著游標轉動，游標越靠邊微微放大
    logos.forEach(({ el, d }) => {
      el.style.transform = `translate(-50%,-50%) translate3d(${(-mx * d * 1.6).toFixed(1)}px,${(-my * d * 1.1).toFixed(1)}px,0) ${rot}`;
    });
    // LOGO 後面的植物退得多、前面的植物跟得多 → 前後層次
    if (back) back.style.transform = `translate(${(-mx * 18).toFixed(1)}px,${(-my * 13).toFixed(1)}px)`;
    if (front) front.style.transform = `translate(${(mx * 24).toFixed(1)}px,${(my * 17).toFixed(1)}px)`;
    if (text) text.style.transform = `translate(${(-mx * 4).toFixed(1)}px,${(-my * 3).toFixed(1)}px)`;
    // colorPlants(now);   // 2026-12-02：LOGO 上的植物已取消，不用再算植物的顏色
  };
  // 2026-12-02：點擊首頁的閃光（斜光帶）與植物被風吹的效果都取消

  raf = requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) raf = requestAnimationFrame(draw);
  });
})();
