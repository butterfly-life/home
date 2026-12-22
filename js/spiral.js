/* 游標蝴蝶串（2026-12-22 改版）：六隻蝴蝶剪影（assets/cursor-spiral/bf1–6.png，白色；原檔 assets/_source/cursor-butterflies-orange.png）
   - 只在「臺灣，蝴蝶王國」（#k-kingdom）與「天敵與常識」（#k-enemy）裡出現，畫面也只畫在這兩段的範圍內
   - 第一隻蝴蝶就在游標上（這兩段裡不顯示網站原本的黑點游標）
   - 蝴蝶之間用「直線」相連（不是曲線）
   - 移動時：從第一隻開始依序被拉過去（每一段線有最長長度，拉直了才帶動下一隻）；
     最後一隻會先釘在原地一下子（線被拉長），然後彈回前一隻蝴蝶的位置
   - 靜止時：全部收回第一隻的位置（不再變成螺旋）
   - 進入這兩段時淡入，離開時淡出；觸控裝置、偏好減少動態時不啟用 */
(() => {
  if (matchMedia('(pointer: coarse)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const zones = ['#k-kingdom', '#k-enemy'].map(s => document.querySelector(s)).filter(Boolean);
  if (!zones.length) return;

  // 六隻蝴蝶（2026-12-22 換成使用者提供的剪影，轉成白色；沒有莖 → 以蝴蝶中心掛在線上）
  const SP = [1, 2, 3, 4, 5, 6].map(i => { const img = new Image(); img.src = `assets/cursor-spiral/bf${i}.png?v=2`; return { img }; });
  const n = SP.length, LAST = n - 1;

  const cv = document.createElement('canvas');
  cv.className = 'spiral-cv';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');

  let W = 0, H = 0, DPR = 1, L = 56, GAP = 80;
  const build = () => {
    W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    L = Math.max(44, Math.min(64, Math.min(W, H) * .068));   // 蝴蝶寬度
    GAP = L * 1.5;                                            // 每一段線的最長長度
  };
  build();
  addEventListener('resize', build);

  /* ---------- 游標、範圍 ---------- */
  let mx = -1e4, my = -1e4, inside = false;
  const zoneBox = () => {                                    // 兩段在畫面上的聯集範圍（只在這裡面畫）
    let t = 1e9, btm = -1e9;
    zones.forEach(z => { const r = z.getBoundingClientRect(); t = Math.min(t, r.top); btm = Math.max(btm, r.bottom); });
    return { top: Math.max(0, t), bottom: Math.min(H, btm) };
  };
  const check = () => {
    const zb = zoneBox();
    inside = mx >= 0 && mx <= W && my >= zb.top && my <= zb.bottom && zb.bottom > zb.top;
    document.body.classList.toggle('bf-cursor', inside);     // 這兩段裡隱藏網站原本的黑點游標
  };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX; my = e.clientY; check(); kick(); }, { passive: true });
  addEventListener('scroll', () => { check(); kick(); }, { passive: true });
  document.addEventListener('pointerleave', () => { inside = false; document.body.classList.remove('bf-cursor'); });

  /* ---------- 物理 ---------- */
  // B[i]：位置 x,y、速度 vx,vy、角度 a；最後一隻另有狀態：'rest'（收在第一隻上）→ 'pin'（釘在原地）→ 'back'（彈回第一隻）
  const B = Array.from({ length: n }, () => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0 }));
  let tail = 'rest', pinT = 0;
  const HOLD = .38;                                           // 最後一隻釘在原地的時間（秒）
  const reset = () => { B.forEach(b => { b.x = mx; b.y = my; b.vx = b.vy = 0; b.a = 0; }); tail = 'rest'; };
  const spring = (b, tx, ty, k, c, dt) => {                   // 彈簧（原長 0）＋阻尼
    b.vx += ((tx - b.x) * k - b.vx * c) * dt; b.vy += ((ty - b.y) * k - b.vy * c) * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
  };
  const tether = (b, p, max) => {                             // 線的最長長度：超過就被拉直、拖著走
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
    if (d <= max) return;
    const k = max / d, nx = p.x + dx * k, ny = p.y + dy * k;
    b.x = nx; b.y = ny;
  };
  const sub = dt => {
    const h = B[0];
    const px = h.x, py = h.y;
    h.x = mx; h.y = my;                                       // 第一隻就在游標上
    const moved = Math.hypot(h.x - px, h.y - py);
    for (let i = 1; i < LAST; i++) {                          // 中間四隻：被前一隻拉著走
      const b = B[i], p = B[i - 1];
      spring(b, p.x, p.y, 150, 19, dt);
      tether(b, p, GAP);
    }
    const t = B[LAST], p = B[LAST - 1];
    if (tail === 'rest') {                                    // 收著：游標一動就釘在原地
      spring(t, p.x, p.y, 150, 19, dt);
      if (moved > .6) { tail = 'pin'; pinT = 0; t.vx = t.vy = 0; }
    } else if (tail === 'pin') {                              // 釘在原地一下子（線被拉長）
      pinT += dt;
      if (pinT > HOLD || Math.hypot(t.x - h.x, t.y - h.y) > GAP * 7) tail = 'back';
    } else {                                                  // 彈回前一隻（第五隻）的位置（彈性大、會衝過頭再回來）
      spring(t, p.x, p.y, 120, 7.5, dt);
      tether(t, p, GAP * 1.6);
      const still = Math.hypot(t.vx, t.vy) < 30 && Math.hypot(t.x - p.x, t.y - p.y) < 6;
      if (still) tail = 'rest';
    }
    // 角度：蝴蝶朝「離開前一隻」的方向（莖朝向前一隻）；線太短時慢慢回到正立
    for (let i = 0; i < n; i++) {
      const b = B[i], q = i ? B[i - 1] : null;
      let want = 0;
      if (q) { const dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy); if (d > 10) want = Math.atan2(dx, -dy) * Math.min(1, (d - 10) / 30); }
      let da = want - b.a; da = Math.atan2(Math.sin(da), Math.cos(da));
      b.a += da * Math.min(1, dt * 9);
    }
  };

  /* ---------- 動畫 ---------- */
  let vis = 0, last = 0, raf = 0, acc = 0;
  const DT = 1 / 120;
  const kick = () => { if (!raf && (inside || vis > 0)) { last = 0; raf = requestAnimationFrame(loop); } };
  const loop = now => {
    raf = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    const wasHidden = vis === 0;
    vis = inside ? Math.min(1, vis + dt / .3) : Math.max(0, vis - dt / .45);   // 進入淡入、離開淡出
    if (wasHidden && inside) reset();
    if (inside) { acc += dt; while (acc >= DT) { sub(DT); acc -= DT; } }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (vis > 0) {
      const zb = zoneBox();
      ctx.save();
      ctx.beginPath(); ctx.rect(0, zb.top, W, Math.max(0, zb.bottom - zb.top)); ctx.clip();
      ctx.globalAlpha = vis;
      // 細白直線：依序連起六隻蝴蝶
      ctx.beginPath(); ctx.moveTo(B[0].x, B[0].y);
      for (let i = 1; i < n; i++) ctx.lineTo(B[i].x, B[i].y);
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
      // 六隻蝴蝶：中心在節點上（從最後一隻畫起，第一隻疊在最上面）
      for (let j = LAST; j >= 0; j--) {
        const sp = SP[j];
        if (!sp.img.complete || !sp.img.naturalWidth) continue;
        const b = B[j], w = L * (1 - j * .03), h = w * sp.img.naturalHeight / sp.img.naturalWidth;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
        ctx.drawImage(sp.img, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (inside || vis > 0) raf = requestAnimationFrame(loop);
    else ctx.clearRect(0, 0, W, H);
  };
})();
