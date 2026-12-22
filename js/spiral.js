/* 游標蝴蝶串（2026-12-22，參考使用者提供的漢堡網站游標效果）：六隻帶莖的蝴蝶剪影（assets/cursor-spiral/bf1–6.png，白色）
   - 只在「臺灣，蝴蝶王國」（#k-kingdom）與「天敵與常識」（#k-enemy）裡出現，畫面也只畫在這兩段的範圍內
   - 一條細白線從游標拉出去，六隻蝴蝶依序（1→6，順序不變）掛在線上，像一串跟著游標跑的小尾巴
   - 這條線是一個有物理性的物件（一串等距的節點）：
       · 線頭固定在游標；每個節點有慣性（Verlet）、阻尼，並和前一個節點保持固定距離 → 移動時被拖成自由曲線、甩動
       · 游標停下約 0.2 秒後，彈簧把整串捲回游標旁的小螺旋；再移動又被拉開
   - 進入這兩段時淡入，離開時淡出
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

  /* ---------- 尺寸與靜止時的形狀 ---------- */
  const DS = 6;                                             // 節點間距（px）
  let W = 0, H = 0, DPR = 1;
  let rest = [];                                            // 靜止時每個節點的位置（相對游標）：一圈多的小螺旋
  let slots = [];                                           // 每隻蝴蝶掛在線上的位置 s（沿線長度）與大小 L
  let P = null, Q = null;                                   // 節點目前位置、上一幀位置
  const build = () => {
    W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const L = Math.max(46, Math.min(70, Math.min(W, H) * .075));   // 蝴蝶大小（含莖）
    const GAP = L * 1.45;                                   // 相鄰兩隻的間距（中間露出一段細線）
    const LEAD = L * .55;                                   // 游標到第一隻的那段線
    slots = SP.map((_, j) => ({ s: LEAD + j * GAP, L: L * (1 - j * .03) }));
    const total = LEAD + 5 * GAP + L + DS * 2;              // 線的總長（到最後一隻的翅膀為止）
    // 阿基米德螺旋 r = a + bθ，線頭在中心附近；取一段長度剛好等於 total 的螺旋
    const a = L * .35, b = L * .5 / Math.PI;
    rest = [];
    let s = 0, next = 0, prev = null;
    for (let th = 0; rest.length * DS < total + DS; th += .01) {
      const r = a + b * th, p = { x: Math.cos(th) * r, y: Math.sin(th) * r };
      if (prev) s += Math.hypot(p.x - prev.x, p.y - prev.y); else { p.x = 0; p.y = 0; }   // 第一點就在游標上
      if (s >= next) { rest.push(p); next += DS; }
      prev = p;
    }
    P = null;
  };
  build();
  addEventListener('resize', build);

  /* ---------- 游標、範圍 ---------- */
  let mx = -1e4, my = -1e4, inside = false, cx = null, cy = 0;
  const zoneBox = () => {                                  // 兩段在畫面上的聯集範圍（只在這裡面畫）
    let t = 1e9, btm = -1e9;
    zones.forEach(z => { const r = z.getBoundingClientRect(); t = Math.min(t, r.top); btm = Math.max(btm, r.bottom); });
    return { top: Math.max(0, t), bottom: Math.min(H, btm) };
  };
  const check = () => { const zb = zoneBox(); inside = mx >= 0 && mx <= W && my >= zb.top && my <= zb.bottom && zb.bottom > zb.top; };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX; my = e.clientY; check(); kick(); }, { passive: true });
  addEventListener('scroll', () => { check(); kick(); }, { passive: true });
  document.addEventListener('pointerleave', () => { inside = false; });

  /* ---------- 物理 ---------- */
  let rot = 0, still = 1, stillT = 1;
  const target = (i, c, s) => { const p = rest[i]; return [cx + p.x * c - p.y * s, cy + p.x * s + p.y * c]; };
  const resetChain = () => {
    const n = rest.length, c = Math.cos(rot), s = Math.sin(rot);
    P = new Float32Array(n * 2); Q = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const [x, y] = target(i, c, s); P[i * 2] = Q[i * 2] = x; P[i * 2 + 1] = Q[i * 2 + 1] = y; }
  };
  const step = (dt, hx, hy) => {
    const n = rest.length;
    // 游標停下來多久 → still 0（移動中）～1（靜止，捲回螺旋）
    const spd = Math.hypot(hx, hy) / dt;
    stillT = spd > 50 ? 0 : stillT + dt;
    const want = Math.max(0, Math.min(1, (stillT - .18) / .45));
    still += (want - still) * Math.min(1, dt * (want > still ? 3 : 14));
    // 螺旋的方向跟著最後移動的方向轉（尾巴捲回時自然地從拖曳的那一側捲起）
    if (spd > 50) { const ta = Math.atan2(-hy, -hx) - 1.2; let d = ta - rot; d = Math.atan2(Math.sin(d), Math.cos(d)); rot += d * Math.min(1, dt * 3); }
    const c = Math.cos(rot), s = Math.sin(rot);
    const k = 1 - Math.exp(-(.25 + 7 * still * still) * dt);    // 拉回螺旋的彈簧（移動時幾乎沒有 → 自由曲線）
    const damp = Math.exp(-(2.6 + 3 * still) * dt);
    const g = 260 * (1 - still) * dt * dt;                        // 移動時一點點往下垂（像真的線）
    P[0] = cx; P[1] = cy; Q[0] = cx; Q[1] = cy;
    for (let i = 1; i < n; i++) {
      const ix = i * 2, iy = ix + 1;
      const vx = (P[ix] - Q[ix]) * damp, vy = (P[iy] - Q[iy]) * damp;
      Q[ix] = P[ix]; Q[iy] = P[iy];
      let x = P[ix] + vx, y = P[iy] + vy + g;
      const [tx, ty] = target(i, c, s);
      x += (tx - x) * k; y += (ty - y) * k;
      P[ix] = x; P[iy] = y;
    }
    // 長度限制：每個節點和前一個保持 DS（從線頭往後跟隨 → 被游標拖著走）
    for (let i = 1; i < n; i++) {
      const ix = i * 2, px = P[ix - 2], py = P[ix - 1];
      const dx = P[ix] - px, dy = P[ix + 1] - py, d = Math.hypot(dx, dy) || 1e-6, f = DS / d;
      P[ix] = px + dx * f; P[ix + 1] = py + dy * f;
    }
    // 輕微平滑（線有一點硬度，不會折成尖角）
    for (let i = 1; i < n - 1; i++) {
      const ix = i * 2;
      P[ix] += ((P[ix - 2] + P[ix + 2]) / 2 - P[ix]) * .15;
      P[ix + 1] += ((P[ix - 1] + P[ix + 3]) / 2 - P[ix + 1]) * .15;
    }
  };
  // 沿線長度 s 的位置與切線方向
  const at = s => {
    const n = rest.length, f = Math.max(0, Math.min(n - 1.001, s / DS)), k = Math.floor(f), u = f - k;
    const x = P[k * 2] + (P[k * 2 + 2] - P[k * 2]) * u, y = P[k * 2 + 1] + (P[k * 2 + 3] - P[k * 2 + 1]) * u;
    const a0 = Math.max(0, k - 1), a1 = Math.min(n - 1, k + 2);
    const tx = P[a1 * 2] - P[a0 * 2], ty = P[a1 * 2 + 1] - P[a0 * 2 + 1];
    return { x, y, a: Math.atan2(tx, -ty) };                // a：讓蝴蝶的「上方」朝線往後的方向
  };

  /* ---------- 動畫 ---------- */
  let vis = 0, last = 0, raf = 0;
  const kick = () => { if (!raf && (inside || vis > 0)) { last = 0; raf = requestAnimationFrame(loop); } };
  const loop = now => {
    raf = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    const wasHidden = vis === 0;
    vis = inside ? Math.min(1, vis + dt / .35) : Math.max(0, vis - dt / .45);   // 進入淡入、離開淡出
    let hx = 0, hy = 0;
    if (cx === null || (wasHidden && inside)) { cx = mx; cy = my; resetChain(); still = stillT = 1; }
    else if (inside) {
      const nx = cx + (mx - cx) * Math.min(1, dt * 22), ny = cy + (my - cy) * Math.min(1, dt * 22);
      hx = nx - cx; hy = ny - cy; cx = nx; cy = ny;
    }
    if (!P) resetChain();
    step(dt, hx, hy);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (vis > 0) {
      const zb = zoneBox();
      ctx.save();
      ctx.beginPath(); ctx.rect(0, zb.top, W, Math.max(0, zb.bottom - zb.top)); ctx.clip();
      ctx.globalAlpha = vis;
      // 細白線：從游標到最後一隻蝴蝶
      const end = Math.min(rest.length - 1, Math.ceil(slots[5].s / DS));
      ctx.beginPath(); ctx.moveTo(P[0], P[1]);
      for (let i = 1; i <= end; i++) ctx.lineTo(P[i * 2], P[i * 2 + 1]);
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
      // 線頭的小圓點（游標位置）
      ctx.beginPath(); ctx.arc(P[0], P[1], 3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      // 六隻蝴蝶：莖的下端掛在線上，蝴蝶朝線的後方（從最後一隻畫起，前面的疊在上面）
      for (let j = 5; j >= 0; j--) {
        const sp = SP[j];
        if (!sp.img.complete || !sp.img.naturalWidth) continue;
        const p = at(slots[j].s), h = slots[j].L, w = h * sp.img.naturalWidth / sp.img.naturalHeight;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.drawImage(sp.img, -w * sp.tx, -h, w, h);
        ctx.restore();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (inside || vis > 0) raf = requestAnimationFrame(loop);
    else ctx.clearRect(0, 0, W, H);
  };
})();
