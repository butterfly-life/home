/* 游標螺旋（2026-12-22）：參考「沿螺旋排列、莖相連的小植物」設計稿，改用六隻帶莖的蝴蝶剪影（assets/cursor-spiral/bf1–6.png，白色）
   - 只在「臺灣，蝴蝶王國」（#k-kingdom）與「天敵與常識」（#k-enemy）裡出現，畫面也只畫在這兩段的範圍內
   - 蝴蝶沿著一條線一隻接一隻排列：莖朝內、蝴蝶朝外，前一隻的莖接到後一隻的翅膀 → 一條連續的藤蔓
   - 這條線是一個有物理性的物件（一串等距的節點）：
       · 內端跟著游標；每個節點有慣性（Verlet）、阻尼，並和前一個節點保持固定距離 → 移動時像繩子／藤蔓一樣自由甩動、拖曳
       · 移動時只有較弱的「記憶」，線被拖開成自由曲線，不會停在固定的彎折處；游標停下約 0.2 秒後，彈簧把整條線拉回螺旋形狀
   - 連續生長：新的蝴蝶不斷從內端長出來（由小變大），沿著線往外移動，到外端淡出；六隻的順序固定（1→6 重複）
   - 進入這兩段時從內端長出來，離開時收回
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

  /* ---------- 靜止時的形狀：阿基米德螺旋 r = b·θ ---------- */
  const DS = 8;                                             // 節點間距（px）
  let W = 0, H = 0, DPR = 1;
  let rest = [];                                            // 螺旋上每隔 DS 的點（相對游標）＝每個節點的靜止位置
  let slots = [];                                           // 每隻蝴蝶的格位：沿線的長度 s 與大小 L
  let P = null, Q = null;                                   // 節點目前位置、上一幀位置
  const TURNS = 2.6, TH0 = 2.4;
  const build = () => {
    W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const maxR = Math.max(150, Math.min(240, Math.min(W, H) * .27)), thMax = TURNS * Math.PI * 2, b = maxR / thMax;
    rest = [];
    let s = 0, prev = null, next = 0;
    for (let th = TH0; th <= thMax; th += .004) {
      const r = b * th, p = { x: Math.cos(th) * r, y: Math.sin(th) * r, r };
      if (prev) s += Math.hypot(p.x - prev.x, p.y - prev.y);
      if (s >= next) { rest.push(p); next += DS; }
      prev = p;
    }
    // 蝴蝶的大小隨半徑變大（內圈小、外圈大）；格位間距＝這隻蝴蝶的長度 × .92 → 莖剛好接到前一隻的翅膀
    const Lat = r => 14 + 54 * Math.pow(r / maxR, .9);
    slots = [];
    const end = (rest.length - 2) * DS;
    for (let at = 0; at < end;) {
      const L = Lat(rest[Math.min(rest.length - 1, Math.round(at / DS))].r);
      slots.push({ s: at, L });
      at += L * .92;
    }
    P = null;                                                // 重新建立節點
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
    const n = rest.length, c = Math.cos(rot), s = Math.sin(rot);
    // 游標停下來多久 → still 0（移動中）～1（靜止，回到螺旋）
    const spd = Math.hypot(hx, hy) / dt;
    stillT = spd > 60 ? 0 : stillT + dt;
    const want = Math.max(0, Math.min(1, (stillT - .18) / .5));
    still += (want - still) * Math.min(1, dt * (want > still ? 2.5 : 12));
    const k = 1 - Math.exp(-(1.6 + 5.5 * still * still) * dt);   // 拉回螺旋的彈簧（移動時較弱 → 線被甩開、拖成自由曲線；靜止時變強 → 捲回螺旋）
    const damp = Math.exp(-(3.6 + 2.5 * still) * dt);
    // 內端（第 0 點）固定在游標旁的螺旋起點
    const [x0, y0] = target(0, c, s);
    Q[0] = P[0]; Q[1] = P[1]; P[0] = x0; P[1] = y0;
    for (let i = 1; i < n; i++) {
      const ix = i * 2, iy = ix + 1;
      const vx = (P[ix] - Q[ix]) * damp, vy = (P[iy] - Q[iy]) * damp;
      Q[ix] = P[ix]; Q[iy] = P[iy];
      let x = P[ix] + vx, y = P[iy] + vy;
      const [tx, ty] = target(i, c, s);
      x += (tx - x) * k; y += (ty - y) * k;
      P[ix] = x; P[iy] = y;
    }
    // 長度限制：每個節點和前一個保持 DS（從內往外跟隨 → 像繩子被拖著走）
    for (let i = 1; i < n; i++) {
      const ix = i * 2, px = P[ix - 2], py = P[ix - 1];
      let dx = P[ix] - px, dy = P[ix + 1] - py;
      const d = Math.hypot(dx, dy) || 1e-6, f = DS / d;
      P[ix] = px + dx * f; P[ix + 1] = py + dy * f;
    }
    // 輕微平滑（像有一點硬度的藤蔓，不會折成尖角）
    for (let i = 1; i < n - 1; i++) {
      const ix = i * 2;
      P[ix] += ((P[ix - 2] + P[ix + 2]) / 2 - P[ix]) * .12;
      P[ix + 1] += ((P[ix - 1] + P[ix + 3]) / 2 - P[ix + 1]) * .12;
    }
  };
  // 沿線長度 s 的位置與切線方向
  const at = s => {
    const n = rest.length, f = Math.max(0, Math.min(n - 1.001, s / DS)), k = Math.floor(f), u = f - k;
    const k2 = Math.min(n - 1, k + 1);
    const x = P[k * 2] + (P[k2 * 2] - P[k * 2]) * u, y = P[k * 2 + 1] + (P[k2 * 2 + 1] - P[k * 2 + 1]) * u;
    const a0 = Math.max(0, k - 1), a1 = Math.min(n - 1, k + 2);
    const tx = P[a1 * 2] - P[a0 * 2], ty = P[a1 * 2 + 1] - P[a0 * 2 + 1];
    return { x, y, a: Math.atan2(tx, -ty) };                // a：讓蝴蝶的「上方」朝線往外的方向
  };

  /* ---------- 動畫 ---------- */
  let grow = 0, flow = 0, last = 0, raf = 0;
  const kick = () => { if (!raf && (inside || grow > 0)) { last = 0; raf = requestAnimationFrame(loop); } };
  const loop = now => {
    raf = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    // 進入範圍 → 長出來（約 1.6 秒長滿）；離開 → 收回（約 0.8 秒）
    const wasZero = grow === 0;
    grow = inside ? Math.min(1, grow + dt / 1.6) : Math.max(0, grow - dt / .8);
    flow += dt * 1.25;                                     // 每秒約 1.25 隻從內端長出來
    rot += dt * .12;                                       // 靜止時整個螺旋非常慢地旋轉
    let hx = 0, hy = 0;
    if (cx === null || (wasZero && inside)) { cx = mx; cy = my; resetChain(); still = stillT = 1; }
    else if (inside) {
      const nx = cx + (mx - cx) * Math.min(1, dt * 14), ny = cy + (my - cy) * Math.min(1, dt * 14);
      hx = nx - cx; hy = ny - cy; cx = nx; cy = ny;
    }
    if (!P) resetChain();
    step(dt, hx, hy);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (grow > 0) {
      const zb = zoneBox();
      ctx.save();
      ctx.beginPath(); ctx.rect(0, zb.top, W, Math.max(0, zb.bottom - zb.top)); ctx.clip();
      const n = slots.length, front = grow * (n + 2);       // 生長的前緣：從內端往外
      const base = Math.floor(flow), f = flow - base;
      for (let j = n; j >= -1; j--) {
        const pos = j + f;                                 // 這隻蝴蝶在第幾個格位（含小數 → 平滑地往外移）
        if (pos < 0 || pos > n - 1) continue;
        const k = Math.floor(pos), u = pos - k, A = slots[k], B = slots[Math.min(n - 1, k + 1)];
        let sc = Math.min(1, pos / 1.2);                   // 剛從內端長出來：由 0 變大
        sc *= Math.max(0, Math.min(1, (front - pos) / 2)); // 還沒長到的地方不顯示
        const fade = Math.min(1, (n - 1 - pos) / 2.5);     // 外端淡出
        if (sc <= .02 || fade <= 0) continue;
        const L = A.L + (B.L - A.L) * u, p = at(A.s + (B.s - A.s) * u);
        // 六隻依序重複：從內往外讀是 1→6（新長出來的在內端）
        const id = (((j - base) % 6) + 6) % 6, sp = SP[id];
        if (!sp.img.complete || !sp.img.naturalWidth) continue;
        const h = L * sc, w = h * sp.img.naturalWidth / sp.img.naturalHeight;
        ctx.globalAlpha = fade * .95;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.drawImage(sp.img, -w * sp.tx, -h, w, h);      // 莖的下端在格位上，蝴蝶往外
        ctx.restore();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (inside || grow > 0) raf = requestAnimationFrame(loop);
    else ctx.clearRect(0, 0, W, H);
  };
})();
