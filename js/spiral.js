/* 游標螺旋（2026-12-22）：參考「沿螺旋排列、莖相連的小植物」設計稿，改用六隻帶莖的蝴蝶剪影（assets/cursor-spiral/bf1–6.png，白色）
   - 只在「臺灣，蝴蝶王國」（#k-kingdom）與「天敵與常識」（#k-enemy）裡出現，畫面也只畫在這兩段的範圍內
   - 螺旋以游標為中心；蝴蝶沿著螺旋一隻接一隻排列：莖朝內、蝴蝶朝外，前一隻的莖接到後一隻的翅膀 → 一條連續的藤蔓
   - 連續生長：新的蝴蝶不斷從中心長出來（由小變大），沿著螺旋往外移動，到最外圈淡出；六隻的順序固定（1→6 重複）
   - 流暢游動：螺旋中心慢慢跟上游標；越外圈的蝴蝶跟得越慢（用游標過去的位置），移動時整個螺旋像尾巴一樣游動、甩開
   - 進入這兩段時螺旋從中心長出來，離開時收回中心
   - 觸控裝置、偏好減少動態時不啟用 */
(() => {
  if (matchMedia('(pointer: coarse)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const zones = ['#k-kingdom', '#k-enemy'].map(s => document.querySelector(s)).filter(Boolean);
  if (!zones.length) return;

  // 六隻蝴蝶：tx＝莖最下端在圖上的水平位置（0～1，量自原圖）
  const TX = [.516, .532, .54, .557, .616, .629];
  const SP = TX.map((tx, i) => { const img = new Image(); img.src = `assets/cursor-spiral/bf${i + 1}.png?v=1`; return { img, tx }; });

  const cv = document.createElement('canvas');
  cv.className = 'spiral-cv';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');

  /* ---------- 螺旋的形狀：阿基米德螺旋 r = b·θ，事先算好「每一隻蝴蝶的位置（格位）」 ---------- */
  let W = 0, H = 0, DPR = 1, slots = [];
  const TURNS = 3.1, TH0 = 2.4;                             // 圈數、從多內圈開始（太內圈太擠）
  const build = () => {
    W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const maxR = Math.max(110, Math.min(170, Math.min(W, H) * .19)), thMax = TURNS * Math.PI * 2, b = maxR / thMax;
    // 沿螺旋取密集的點，累計長度
    const pts = [];
    let s = 0, prev = null;
    for (let th = TH0; th <= thMax; th += .01) {
      const r = b * th, p = { x: Math.cos(th) * r, y: Math.sin(th) * r, r, th };
      if (prev) s += Math.hypot(p.x - prev.x, p.y - prev.y);
      p.s = s; pts.push(p); prev = p;
    }
    // 蝴蝶的大小隨半徑變大（內圈小、外圈大）；格位間距＝這隻蝴蝶的長度 × .92 → 莖剛好接到前一隻的翅膀
    const Lat = r => 9 + 36 * Math.pow(r / maxR, .9);
    slots = [];
    let k = 0, at = 0;
    while (true) {
      while (k < pts.length - 1 && pts[k].s < at) k++;
      if (k >= pts.length - 1) break;
      const p = pts[k], q = pts[Math.min(pts.length - 1, k + 3)];
      const L = Lat(p.r);
      slots.push({ x: p.x, y: p.y, L, a: Math.atan2(q.x - p.x, -(q.y - p.y)) });   // a：讓蝴蝶的「上方」朝螺旋往外的方向
      at += L * .92;
    }
  };
  build();
  addEventListener('resize', build);

  /* ---------- 游標、範圍 ---------- */
  let mx = -1e4, my = -1e4, inside = false, cx = null, cy = 0;
  const hist = [];                                         // 螺旋中心過去的位置（外圈蝴蝶用比較舊的位置 → 跟得慢）
  const HIST = 90;
  const zoneBox = () => {                                  // 兩段在畫面上的聯集範圍（只在這裡面畫）
    let t = 1e9, btm = -1e9;
    zones.forEach(z => { const r = z.getBoundingClientRect(); t = Math.min(t, r.top); btm = Math.max(btm, r.bottom); });
    return { top: Math.max(0, t), bottom: Math.min(H, btm) };
  };
  const check = () => { const zb = zoneBox(); inside = mx >= 0 && mx <= W && my >= zb.top && my <= zb.bottom && zb.bottom > zb.top; };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX; my = e.clientY; check(); kick(); }, { passive: true });
  addEventListener('scroll', () => { check(); kick(); }, { passive: true });
  document.addEventListener('pointerleave', () => { inside = false; });

  /* ---------- 動畫 ---------- */
  let grow = 0, flow = 0, rot = 0, last = 0, raf = 0, drawn = false;
  const kick = () => { if (!raf && (inside || grow > 0)) { last = 0; raf = requestAnimationFrame(loop); } };
  const loop = now => {
    raf = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    // 進入範圍 → 長出來（約 1.6 秒長滿）；離開 → 收回（約 0.8 秒）
    grow = inside ? Math.min(1, grow + dt / 1.6) : Math.max(0, grow - dt / .8);
    flow += dt * 1.25;                                     // 每秒約 1.25 隻從中心長出來
    rot += dt * .12;                                       // 整個螺旋非常慢地旋轉
    if (inside || cx === null) {
      if (cx === null) { cx = mx; cy = my; }
      else { cx += (mx - cx) * Math.min(1, dt * 9); cy += (my - cy) * Math.min(1, dt * 9); }
    }
    hist.unshift({ x: cx, y: cy }); if (hist.length > HIST) hist.length = HIST;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (grow > 0) {
      const zb = zoneBox();
      ctx.save();
      ctx.beginPath(); ctx.rect(0, zb.top, W, Math.max(0, zb.bottom - zb.top)); ctx.clip();
      const n = slots.length, front = grow * (n + 2);       // 生長的前緣：從中心往外
      const base = Math.floor(flow), f = flow - base;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      for (let j = n; j >= -1; j--) {
        const pos = j + f;                                 // 這隻蝴蝶在第幾個格位（含小數 → 平滑地往外移）
        if (pos < 0 || pos > n - 1) continue;
        const k = Math.floor(pos), u = pos - k, A = slots[k], B = slots[Math.min(n - 1, k + 1)];
        let sc = Math.min(1, pos / 1.2);                   // 剛從中心長出來：由 0 變大
        sc *= Math.max(0, Math.min(1, (front - pos) / 2)); // 還沒長到的地方不顯示（進入範圍時從中心往外長）
        const fade = Math.min(1, (n - 1 - pos) / 2.5);     // 最外圈淡出
        if (sc <= .02 || fade <= 0) continue;
        const sx = A.x + (B.x - A.x) * u, sy = A.y + (B.y - A.y) * u, L = A.L + (B.L - A.L) * u;
        let da = B.a - A.a; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
        const ang = A.a + da * u + rot;
        const hp = hist[Math.min(hist.length - 1, Math.round(pos * 1.1))] || hist[0];   // 越外圈用越舊的中心位置
        const x = hp.x + sx * cr - sy * sr, y = hp.y + sx * sr + sy * cr;
        // 六隻依序重複：從中心往外讀是 1→6（新長出來的在中心）
        const id = (((j - base) % 6) + 6) % 6, sp = SP[id];
        if (!sp.img.complete || !sp.img.naturalWidth) continue;
        const h = L * sc, w = h * sp.img.naturalWidth / sp.img.naturalHeight;
        ctx.globalAlpha = fade * .95;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.drawImage(sp.img, -w * sp.tx, -h, w, h);      // 莖的下端在格位上，蝴蝶往外
        ctx.restore();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      drawn = true;
    } else if (drawn) { drawn = false; }
    if (inside || grow > 0) raf = requestAnimationFrame(loop);
    else ctx.clearRect(0, 0, W, H);
  };
})();
