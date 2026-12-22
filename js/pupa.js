/* 垂蛹互動（#pupa）—— 參考掛繩名牌的彈力繩效果
   - 絲線是一條真的「繩子」：由十多個節點組成（Verlet 物理），會彎曲、會被拉長（彈力繩），鬆掉時自然垂下
   - 蛹掛在繩子末端：待機時輕輕晃；按住可拖到任何地方，放開後被繩子彈回去，上下彈跳、左右甩動再慢慢停回原位
   - 點蛹：旁邊出現這個蛹會羽化成的蝴蝶名字與資料
   - 連續點很多次：蛹殼越裂越多 → 蝴蝶提早羽化飛出，但翅膀皺縮、沒有飛行力，掙扎幾下就掉到地上 →
     跳出「血淋巴」說明
   - 下方六個圓形縮圖切換蛹（一次只顯示一個在畫面正中間）；六個都失敗後出現結尾畫面
   2026-12-19 兩種化蛹方式（DATA 的 type）：
   - 'hang' 垂蛹（頭部朝下）：斑蝶、蛺蝶。尾端的絲座掛在絲線上倒吊 → 上面的彈力繩互動（不變）
   - 'girdle' 帶蛹（頭部朝上）：鳳蝶。尾端的絲座固定在樹枝上，腰間再繞一條絲帶綁住，頭部朝上、略往外傾
     · 樹枝用手繪素材（assets/pupae/branch.png）：帶蛹的樹枝直立在左邊；垂蛹的樹枝橫放在上方，絲線從樹枝下緣垂下
     · 絲線（垂蛹的絲線、帶蛹的兩條絲帶）由程式畫出，同一種蠶絲色；絲帶會隨蛹擺動鬆垂或繃緊
     · 點蛹的「頭部」（上半段）：蛹以尾端為支點搖擺、被絲帶拉住後彈回原位；每點一下絲帶就更緊繃、顏色變淡
     · 點太多次：絲帶斷掉 → 蛹失去支撐往外翻落，只剩尾端掛在樹枝上、頭朝下晃動 → 化蛹失敗，跳出「絲帶」說明
   蛹圖：assets/pupae/pupa1–6.png；蝴蝶圖：assets/<id>-fly.png */
(() => {
  const sec = document.getElementById('pupa'), cv = document.getElementById('pupaCv');
  if (!sec || !cv) return;
  const ctx = cv.getContext('2d');
  const info = document.getElementById('pupaInfo'), thumbs = document.getElementById('pupaThumbs');
  const note = document.getElementById('pupaNote'), noteX = document.getElementById('pupaNoteX');
  const note2 = document.getElementById('pupaNote2'), note2X = document.getElementById('pupaNote2X');   // 帶蛹：絲帶斷掉的說明
  const headT = document.getElementById('pupaT'), hintT = document.getElementById('pupaHint');
  const end = document.getElementById('pupaEnd'), endX = document.getElementById('pupaEndX');
  const fail = document.getElementById('pupaFail');          // 化蛹失敗時先跳出的「失敗」兩字
  let failT = [];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isEn = () => document.body.classList.contains('lang-en');
  const L = (zh, en) => isEn() ? en : zh;

  // 六個蛹 ↔ 蝴蝶（ax：垂蛹圖上端絲線綁的位置，0～1）
  // 帶蛹另外的參數：tx＝蛹圖最下端（尾端絲座）的水平位置、gl／gr＝腰間（由上往下 45%）身體左右兩緣的位置（都是 0～1，量自原圖）；
  //                 flip＝左右翻轉（花鳳蝶的尾端在圖的右邊，翻過來才會貼著左邊的樹枝）
  const DATA = [
    { id: 'idea', ax: .499, zh: { name: '大白斑蝶', fam: '蛺蝶科 · 斑蝶亞科', host: '爬森藤', pupa: '金黃色、帶黑色斑點，像一顆有金屬光澤的小寶石' },
      en: { name: 'Paper Kite', fam: 'Nymphalidae · Danainae', host: 'Parsonsia laevigata', pupa: 'Golden with black spots, like a small metallic jewel' },
      latin: 'Idea leuconoe clara', wing: '58–71', alt: '0–1000' },
    { id: 'euploea', ax: .527, zh: { name: '小紫斑蝶', fam: '蛺蝶科 · 斑蝶亞科', host: '盤龍木', pupa: '銀亮如鏡，帶著藍紫色的金屬反光' },
      en: { name: 'Dwarf Crow', fam: 'Nymphalidae · Danainae', host: 'Malaisia scandens', pupa: 'Mirror-bright, with a blue-violet metallic sheen' },
      latin: 'Euploea tulliolus koxinga', wing: '36–41', alt: '0–1000' },
    { id: 'tirumala', ax: .682, zh: { name: '淡紋青斑蝶', fam: '蛺蝶科 · 斑蝶亞科', host: '華他卡藤、夜香花', pupa: '深綠色，藏在葉片間不容易被發現' },
      en: { name: 'Blue Tiger', fam: 'Nymphalidae · Danainae', host: 'Dregea volubilis, Telosma cordata', pupa: 'Deep green, hard to spot among the leaves' },
      latin: 'Tirumala limniace limniace', wing: '35–51', alt: '0–1000' },
    { id: 'kallima', ax: .271, zh: { name: '枯葉蝶', fam: '蛺蝶科 · 蛺蝶亞科', host: '臺灣馬藍、腺萼馬藍', pupa: '暗褐色、邊緣有尖刺，像一片乾枯的碎葉' },
      en: { name: 'Orange Oakleaf', fam: 'Nymphalidae · Nymphalinae', host: 'Strobilanthes formosanus, S. penstemonoides', pupa: 'Dark brown with spiky edges, like a scrap of dead leaf' },
      latin: 'Kallima inachus formosana', wing: '44–52', alt: '0–2000' },
    { id: 'demoleus', type: 'girdle', flip: true, tx: .213, gl: .051, gr: .862,
      zh: { name: '花鳳蝶', fam: '鳳蝶科 · 鳳蝶亞科', host: '柑橘、柚、金柑', pupa: '鮮綠色，以一條絲帶繫在枝條上（帶蛹）' },
      en: { name: 'Lime Swallowtail', fam: 'Papilionidae · Papilioninae', host: 'citrus, pomelo, kumquat', pupa: 'Bright green, tied to a twig by a silk girdle' },
      latin: 'Papilio demoleus', wing: '42–46', alt: '0–1000' },
    { id: 'polytes', type: 'girdle', tx: .281, gl: .194, gr: .981,
      zh: { name: '玉帶鳳蝶', fam: '鳳蝶科 · 鳳蝶亞科', host: '柑橘、柚、飛龍掌血', pupa: '黃綠漸層到褐色，看起來就像一截小樹枝' },
      en: { name: 'Common Mormon', fam: 'Papilionidae · Papilioninae', host: 'citrus, pomelo, Toddalia asiatica', pupa: 'Yellow-green fading to brown, just like a broken twig' },
      latin: 'Papilio polytes polytes', wing: '39–54', alt: '0–2000' }
  ];
  const load = src => { const im = new Image(); im.src = src; return im; };
  DATA.forEach((d, i) => { d.type = d.type || 'hang'; d.img = load(`assets/pupae/pupa${i + 1}.png?v=2`); d.fly = load(`assets/${d.id}-fly.png?v=20261202`); d.hits = 0; d.done = false; d.bf = null; d.g = null; });
  const isG = () => DATA[cur].type === 'girdle';

  /* ---------- 版面 ---------- */
  let W = 0, H = 0, DPR = 1, PH = 200, L0 = 200;          // PH：蛹的高度；L0：絲線不受力時的長度
  const A = { x: 0, y: 0 };                                 // 絲線上端（橫放樹枝的下緣，由 buildBranch 設定）
  const N = 16;                                             // 繩子的節點數
  let nodes = [], seg = 10;
  const resize = () => {
    const r = sec.getBoundingClientRect();
    const oldW = W;
    W = r.width; H = r.height; DPR = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    PH = Math.min(H * .3, 270);
    L0 = PH * .2;                                            // 2026-12-19：絲線從樹枝下緣垂下，變短（設計稿）
    seg = L0 / N;
    buildBranch();                                           // 樹枝的位置決定絲線上端 A
    if (!nodes.length || Math.abs(oldW - W) > 1) buildRope();
  };
  // 繩子節點：0 是固定的上端，N 是綁著蛹的那一點（比較重）
  const buildRope = (kick = 0) => {
    nodes = Array.from({ length: N + 1 }, (_, i) => {
      const x = A.x + kick * (i / N) * 60, y = A.y + i * seg;
      return { x, y, px: x - kick * (i / N) * 6, py: y, m: i === N ? .12 : 1 };   // m：反質量（越小越重）
    });
    P.th = kick * .3; P.w = 0;
  };
  const P = { th: 0, w: 0 };                               // 蛹的角度（0 = 垂直往下）與角速度
  const tip = () => nodes[N];

  /* ---------- 物理（Verlet 繩子） ---------- */
  const G = 1500, STIFF = .55, ITER = 14;                  // STIFF < 1：繩子可以被拉長 → 彈力繩
  let drag = null, cur = 0, shake = 0;
  const step = (dt, t) => {
    const d2 = dt * dt;
    for (let i = 1; i <= N; i++) {
      const n = nodes[i];
      let ax = 0, ay = G;
      if (i === N && !drag && !reduce) ax += (Math.sin(t * .9) * 60 + Math.sin(t * 2.3) * 18);   // 待機時的微風
      const vx = (n.x - n.px) * .992, vy = (n.y - n.py) * .992;
      n.px = n.x; n.py = n.y;
      n.x += vx + ax * d2; n.y += vy + ay * d2;
    }
    if (drag) {                                             // 拖曳：蛹被游標拉著走（保留速度，放開時能甩出去）
      const n = tip();
      n.x += (drag.x - n.x) * .45; n.y += (drag.y - n.y) * .45;
    }
    nodes[0].x = A.x; nodes[0].y = A.y;
    for (let k = 0; k < ITER; k++) {
      for (let i = 0; i < N; i++) {
        const a = nodes[i], b = nodes[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || .001;
        if (dist <= seg) continue;                          // 繩子只會被拉緊，不會被推（鬆的時候自然彎）
        const ma = i === 0 ? 0 : a.m, mb = (drag && i + 1 === N) ? .02 : b.m, sum = ma + mb;
        if (!sum) continue;
        const diff = (dist - seg) / dist * STIFF;
        a.x += dx * diff * ma / sum; a.y += dy * diff * ma / sum;
        b.x -= dx * diff * mb / sum; b.y -= dy * diff * mb / sum;
      }
      nodes[0].x = A.x; nodes[0].y = A.y;
    }
    // 蛹的角度：跟著繩子末端的方向，再加上慣性的甩動
    const a = nodes[N - 2], b = tip();
    const target = -Math.atan2(b.x - a.x, b.y - a.y);
    const swing = (b.x - b.px) / dt;
    P.w += (-(P.th - target) * 30 - P.w * 3.6 - swing * .0035) * dt;
    P.th += P.w * dt;
  };

  /* ---------- 樹枝（素材 assets/pupae/branch.png，原圖直立 87×619）＋ 帶蛹以尾端為支點的搖擺 ---------- */
  // 2026-12-19：樹枝改用手繪素材；垂蛹＝樹枝橫放在上方、絲線從樹枝下緣垂下；帶蛹＝樹枝直立在左邊、尾端與絲帶都綁在樹枝上
  // 樹枝輪廓（量自素材）：[由上往下的位置, 左緣, 右緣]（都是 0～1）→ 用來找「樹枝邊緣上的某一點」讓絲線剛好綁在樹皮上
  const BRANCH = load('assets/pupae/branch.png?v=1'), BR_AR = 87 / 619;
  const BR_EDGE = [[.05, .563, .874], [.1, .471, .805], [.15, .414, .747], [.2, .356, .678], [.25, .31, .621], [.3, .253, .575], [.35, .195, .517],
    [.4, .126, .483], [.45, .069, .494], [.5, .172, .621], [.55, .253, .609], [.6, .218, .563], [.65, .126, .506], [.7, .057, .46], [.75, .08, .437],
    [.8, .103, .425], [.85, .103, .483], [.9, .138, .529], [.95, .23, .54]];
  const brEdge = fy => {                                     // 在素材高度 fy 處的左右緣（線性內插）
    const E = BR_EDGE; if (fy <= E[0][0]) return { l: E[0][1], r: E[0][2] };
    for (let i = 1; i < E.length; i++) if (fy <= E[i][0]) {
      const a = E[i - 1], b = E[i], k = (fy - a[0]) / (b[0] - a[0]);
      return { l: a[1] + (b[1] - a[1]) * k, r: a[2] + (b[2] - a[2]) * k };
    }
    const z = E[E.length - 1]; return { l: z[1], r: z[2] };
  };
  // 帶蛹的版面（依設計稿）：樹枝直立，蛹的尾端綁在樹枝 71% 高的右緣，腰間絲帶的兩端綁在樹枝 15%、22% 高的右緣
  const BR = { GH: 200, x0: 0, y0: 0, w: 0, h: 0 };
  const G_TAIL = .71, G_A1 = .15, G_A2 = .22;
  const brPt = (fx, fy) => ({ x: BR.x0 + fx * BR.w, y: BR.y0 + fy * BR.h });   // 直立樹枝上的點（素材比例 → 畫面）
  // 垂蛹的版面（依設計稿）：樹枝橫放在畫面上方，絲線綁在樹枝 57% 長的位置、從下緣垂下
  const BH = { cx: 0, cy: 0, len: 0, th: 0 }, H_AT = .57;
  const buildBranch = () => {
    BR.GH = PH * 1.02;                                       // 帶蛹的高度
    BR.h = BR.GH / .65; BR.w = BR.h * BR_AR;                 // 蛹約是樹枝長度的 65%（設計稿比例）
    const px = W / 2 - BR.GH * .3, py = H * .52;             // 尾端位置：整組（樹枝＋往右上傾的蛹）大約在畫面中間；絲帶斷掉、頭朝下翻落後也不會碰到下方縮圖
    BR.x0 = px - brEdge(G_TAIL).r * BR.w; BR.y0 = py - G_TAIL * BR.h;
    BH.len = PH / .66; BH.th = BH.len * BR_AR;               // 蛹約是樹枝長度的 66%
    BH.cy = Math.max(96, H * .13); BH.cx = W / 2 - (H_AT - .5) * BH.len;
    // 橫放（逆時針轉 90°）：素材的左緣變成樹枝的下緣 → 絲線的上端
    A.x = W / 2; A.y = BH.cy + (.5 - brEdge(H_AT).l) * BH.th - 1;
  };
  const drawBranchH = () => {                                // 垂蛹：橫放的樹枝
    if (!BRANCH.complete || !BRANCH.naturalWidth) return;
    ctx.save(); ctx.translate(BH.cx, BH.cy); ctx.rotate(-Math.PI / 2);
    ctx.drawImage(BRANCH, -BH.th / 2, -BH.len / 2, BH.th, BH.len);
    ctx.restore();
  };
  const drawBranch = () => {                                 // 帶蛹：直立的樹枝
    if (BRANCH.complete && BRANCH.naturalWidth) ctx.drawImage(BRANCH, BR.x0, BR.y0, BR.w, BR.h);
  };
  const pivot = () => brPt(brEdge(G_TAIL).r, G_TAIL);
  const anchorG = (fy = G_A2) => brPt(brEdge(fy).r - .04, fy);   // 絲帶綁在樹枝上的點（右緣稍微往內，看起來繞在樹皮上）
  const REST = .42, SLACK = .17;                             // 靜止時往外傾的角度、絲帶還能讓蛹再往外擺多少
  const gState = d => d.g || (d.g = { th: REST + .22, w: 0, broken: false, age: 0 });
  // 蛹身上的點（蛹的座標：原點＝尾端，往上為負 y）→ 畫面座標
  const gToWorld = (d, lx, ly) => {
    const g = gState(d), p = pivot(), c = Math.cos(g.th), s = Math.sin(g.th);
    return { x: p.x + lx * c - ly * s, y: p.y + lx * s + ly * c };
  };
  const gDims = d => { const pw = BR.GH * (d.img.naturalWidth / d.img.naturalHeight || .6); return { pw, x0: -pw * d.tx }; };
  const stepG = (d, dt, t) => {
    const g = gState(d);
    if (!g.broken) {
      // 尾端的絲座＋腰間的絲帶把蛹拉回 REST；往外擺超過絲帶長度時，絲帶繃緊、用很強的力把它拉回（彈回）
      let a = -(g.th - REST) * 55 - g.w * 3.2;
      if (!reduce) a += Math.sin(t * 1.1) * .9 + Math.sin(t * 2.7) * .35;   // 微風
      if (g.th > REST + SLACK) a -= (g.th - REST - SLACK) * 1400 + g.w * 14;
      g.w += a * dt; g.th += g.w * dt;
      if (g.th < .04) { g.th = .04; if (g.w < 0) g.w *= -.35; }   // 不會穿過樹枝
    } else {
      // 絲帶斷了：只剩尾端連著樹枝 → 像倒過來的擺錘往外翻落，最後頭朝下掛著晃
      g.age += dt;                                           // 斷掉後經過的時間（跟著物理步進累計）
      g.w += (Math.sin(g.th) * 16 - g.w * 1.3) * dt; g.th += g.w * dt;
      if (g.th > Math.PI - .38) { g.th = Math.PI - .38; if (g.w > 0) g.w *= -.4; }   // 翻下來後靠在樹枝上（不會蓋住樹枝）
    }
  };
  const onHead = m => {                                      // 點中的是不是蛹的頭部（上半段）
    const d = DATA[cur], g = gState(d), p = pivot(), { pw, x0 } = gDims(d);
    const c = Math.cos(-g.th), s = Math.sin(-g.th), x = m.x - p.x, y = m.y - p.y;
    const lx = x * c - y * s, ly = x * s + y * c;
    return !d.done && lx > x0 - 14 && lx < x0 + pw + 14 && ly > -BR.GH - 16 && ly < -BR.GH * .42;
  };
  // 絲線（垂蛹的絲線、帶蛹的絲帶共用同一種線）：米黃色的蠶絲色（依設計稿）
  const SILK = [176, 164, 118];
  const silkCol = (strain = 0, a = .95) => `rgba(${Math.round(SILK[0] + strain * 20)},${Math.round(SILK[1] - strain * 36)},${Math.round(SILK[2] - strain * 40)},${a})`;
  // 一段會「鬆垂／繃緊」的絲：兩端距離比原長短時往下垂（越鬆垂越多），拉直時是一條直線 → 跟垂蛹的彈力絲線一樣的手感
  const sagLine = (a, b, rest) => {
    const dist = Math.hypot(b.x - a.x, b.y - a.y), sag = dist < rest ? Math.sqrt(rest * rest - dist * dist) * .5 : 0;
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag * 2, b.x, b.y);
    ctx.stroke();
  };
  // 帶蛹身上的點在「角度 th」時的畫面位置（用來算絲帶在靜止姿勢時的原長）
  const gAt = (th, lx, ly) => { const p = pivot(), c = Math.cos(th), s = Math.sin(th); return { x: p.x + lx * c - ly * s, y: p.y + lx * s + ly * c }; };
  const drawGirdle = t => {
    const d = DATA[cur], g = gState(d), { pw, x0 } = gDims(d);
    // 絲帶（依設計稿是兩條）：上面那條從樹枝繞到蛹的背後（只看到到蛹的左緣），下面那條從樹枝斜斜地橫過蛹的前面、到右緣
    const gy = -BR.GH * .55;
    const lb = [x0 + pw * d.gl, gy - BR.GH * .07], lf = [x0 + pw * d.gl, gy], rf = [x0 + pw * d.gr, gy + BR.GH * .1];
    const Lb = gToWorld(d, ...lb), Lf = gToWorld(d, ...lf), Rf = gToWorld(d, ...rf);
    const A1 = anchorG(G_A1), A2 = anchorG(G_A2), p = pivot();
    const strain = Math.min(1, d.hits / HITS);              // 點越多次越緊繃：絲變細、顏色偏紅褐
    const tight = 1 - strain * .05;                          // 越緊繃，原長越短 → 越早被拉直
    const r1 = Math.hypot(gAt(REST, ...lb).x - A1.x, gAt(REST, ...lb).y - A1.y) * 1.03 * tight;
    const r2 = Math.hypot(gAt(REST, ...lf).x - A2.x, gAt(REST, ...lf).y - A2.y) * 1.03 * tight;
    const lw = 1.9 - strain * .8;
    const back = () => {                                     // 上面那條（在蛹的背後，先畫，會被蛹蓋住）
      if (g.broken) return;
      ctx.strokeStyle = silkCol(strain); ctx.lineWidth = lw; ctx.lineCap = 'round';
      sagLine(A1, Lb, r1);
    };
    const front = () => {                                    // 下面那條（橫過蛹的前面）＋尾端的絲座
      ctx.fillStyle = 'rgba(232,224,196,.95)';
      ctx.beginPath(); ctx.ellipse(p.x - 1, p.y + 1, 5, 3.5, 0, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = silkCol(strain); ctx.lineWidth = lw; ctx.lineCap = 'round';
      if (!g.broken) {
        sagLine(A2, Lf, r2);
        ctx.beginPath(); ctx.moveTo(Lf.x, Lf.y);           // 貼著蛹身、微微往下彎
        ctx.quadraticCurveTo((Lf.x + Rf.x) / 2, (Lf.y + Rf.y) / 2 + 4, Rf.x, Rf.y); ctx.stroke();
      } else {
        // 斷掉：樹枝上剩兩截短短的絲垂著，蛹身上剩一截，輕輕飄動
        const k = Math.max(0, Math.min(1, g.age * 3)), sw = Math.sin(t * 2.4) * 3;
        [A1, A2].forEach((A, i) => {
          ctx.beginPath(); ctx.moveTo(A.x, A.y);
          ctx.quadraticCurveTo(A.x + 10, A.y + 12 * k, A.x + 4 + sw * (i ? -1 : 1), A.y + (24 + i * 6) * k); ctx.stroke();
        });
        ctx.beginPath(); ctx.moveTo(Lf.x, Lf.y); ctx.quadraticCurveTo(Lf.x - 6, Lf.y + 12 * k, Lf.x - 2 - sw, Lf.y + 24 * k); ctx.stroke();
      }
    };
    return { back, front };
  };
  const drawG = (t, nowS) => {
    const d = DATA[cur], g = gState(d), p = pivot(), { pw, x0 } = gDims(d);
    drawBranch();
    const gd = drawGirdle(t);
    gd.back();
    if (d.img.complete && d.img.naturalWidth) {
      const sh = shake > 0 ? Math.sin(t * 38) * shake * .04 : 0;
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(g.th + sh);
      if (d.done) {                                          // 化蛹失敗：慢慢變成灰色
        const k = Math.min(1, Math.max(0, (g.age - .8) / 1.2));
        ctx.globalAlpha = 1 - k * .5; ctx.filter = `saturate(${(1 - k * .7).toFixed(2)}) brightness(${(1 - k * .08).toFixed(2)})`;
      }
      if (d.flip) { ctx.scale(-1, 1); ctx.drawImage(d.img, -(x0 + pw), -BR.GH, pw, BR.GH); }
      else ctx.drawImage(d.img, x0, -BR.GH, pw, BR.GH);
      ctx.filter = 'none'; ctx.globalAlpha = 1;
      ctx.restore();
    }
    gd.front();
  };
  const knockG = d => {                                      // 點頭部：往外推一下 → 搖擺、被絲帶拉住彈回；點太多次絲帶斷掉
    const g = gState(d);
    d.hits++;
    shake = .35;
    if (d.hits >= HITS) {
      g.broken = true; g.age = 0; g.w = Math.max(g.w, 0) + 2.4;
      d.done = true; renderThumbs(); renderInfo();
      failT.push(setTimeout(() => { if (DATA[cur] === d) failThen(note2 || note); }, 1600));
      return;
    }
    g.w += 3.2 + d.hits * .35;                               // 頭被往外推（往外最多擺到絲帶的長度，再被拉回）
  };

  /* ---------- 羽化的蝴蝶：飛出蛹 → 翅膀皺縮撐不住 → 掉到地上 ---------- */
  const floorY = () => H - Math.max(160, H * .25);       // 地面：蝴蝶變大了，地面抬高一點，躺著時不會壓到下方縮圖
  const bottomOf = () => { const p = tip(); return { x: p.x - Math.sin(P.th) * PH * .9, y: p.y + Math.cos(P.th) * PH * .9 }; };
  const emerge = d => {
    d.done = true;
    const b = bottomOf(), dir = Math.random() < .5 ? -1 : 1;
    d.bf = { x: b.x, y: b.y, vx: dir * (90 + Math.random() * 60), vy: -60, r: 0, t: 0, phase: 'fly', land: 0, dir };
    shake = 1;
    renderThumbs();
  };
  const stepBf = (d, dt) => {
    const b = d.bf; if (!b) return;
    b.t += dt;
    if (b.phase === 'fly') {                               // 想飛：用力拍翅往外飛，但升力不夠，越飛越低
      const lift = 520 * Math.max(0, 1 - b.t / 1.4) * (Math.sin(b.t * 16) > 0 ? 1 : .25);
      b.vy += (G * .35 - lift) * dt;
      b.vx *= 1 - dt * .8;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.r = Math.sin(b.t * 7) * .25 + b.dir * .1;
      if (b.t > 1.5 || b.y > floorY() - 40) { b.phase = 'fall'; }
    } else if (b.phase === 'fall') {
      b.vy += G * .8 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      b.r += b.dir * 3 * dt;
      const fy = floorY();
      if (b.y >= fy) {
        b.y = fy;
        if (b.vy > 180) { b.vy *= -.22; b.vx *= .4; }     // 落地輕彈一下
        else { b.vy = 0; b.vx = 0; b.phase = 'down'; b.land = b.t; }
      }
    } else {
      b.r += (b.dir * 1.35 - b.r) * Math.min(1, dt * 5);  // 側躺在地上，偶爾抽動一下翅膀
      if (!b.noted && b.t - b.land > .9) { b.noted = true; showNote(); }
    }
  };

  /* ---------- 畫 ---------- */
  const draw = now => {
    const t = now / 1000, d = DATA[cur];
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (d.type === 'girdle') { drawG(t, t); return; }        // 帶蛹：樹枝＋絲帶
    // 地上的影子
    const fy = floorY(), p = tip();
    const lift = Math.max(0, Math.min(1, (fy - p.y - PH) / (H * .4)));
    ctx.fillStyle = `rgba(60,45,30,${(.13 - lift * .06).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(p.x, fy + 16, PH * (.3 - lift * .1), 8, 0, 0, 6.2832); ctx.fill();
    // 橫放的樹枝（絲線從它的下緣垂下）
    drawBranchH();
    // 絲線：沿著節點畫平滑曲線（蠶絲色，同帶蛹的絲帶）
    ctx.strokeStyle = silkCol(); ctx.lineWidth = 1.9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < N; i++) {
      const a = nodes[i], b = nodes[i + 1];
      ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    // 絲線綁在樹枝、蛹上的那一小團絲
    ctx.fillStyle = 'rgba(232,224,196,.95)';
    ctx.beginPath(); ctx.ellipse(nodes[0].x, nodes[0].y + 1, 4, 2.6, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(235,228,212,.95)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, 6.2832); ctx.fill();
    // 蛹
    if (d.img.complete && d.img.naturalWidth) {
      const pw = PH * d.img.naturalWidth / d.img.naturalHeight;
      const sh = shake > 0 ? Math.sin(t * 38) * shake * .05 : 0;   // 蠕動：小角度快速左右扭
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(P.th + sh);
      if (d.done) { ctx.globalAlpha = .5; ctx.filter = 'saturate(.3) brightness(.92)'; }   // 留下的空殼
      ctx.drawImage(d.img, -pw * d.ax, 0, pw, PH);
      ctx.filter = 'none'; ctx.globalAlpha = 1;
      // 裂痕：點越多次裂得越多
      const cracks = 0;   // 不畫裂痕線條：破掉後只變成灰色的空殼
      if (cracks) {
        ctx.strokeStyle = d.done ? 'rgba(40,30,20,.65)' : 'rgba(255,255,240,.9)'; ctx.lineWidth = 1.6;
        const ox = -pw * d.ax + pw * .5;
        for (let k = 0; k < Math.min(cracks, 5); k++) {
          const y0 = PH * (.3 + k * .12), sx = (k % 2 ? -1 : 1) * pw * .16;
          ctx.beginPath(); ctx.moveTo(ox - sx, y0);
          for (let j = 1; j <= 4; j++) ctx.lineTo(ox - sx + sx * j / 2, y0 + (j % 2 ? -1 : 1) * PH * .022 + j * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // 羽化出來的蝴蝶
    const b = d.bf;
    if (b && d.fly.complete && d.fly.naturalWidth) {
      // 大小：比蛹稍大（翅膀皺縮後，整體仍略大於蛹）
      const bw = PH * 1.3, bh = bw * d.fly.naturalHeight / d.fly.naturalWidth;
      const flap = b.phase === 'fly' ? .55 + .4 * Math.abs(Math.sin(b.t * 16)) :
        b.phase === 'fall' ? .55 + .15 * Math.abs(Math.sin(b.t * 8)) :
        .6 + (Math.sin(b.t * 3) > .97 ? .08 : 0);
      const gray = b.phase === 'down' ? Math.min(1, (b.t - b.land) / 1.4) : 0;
      ctx.save();
      ctx.translate(b.x, b.y); ctx.rotate(b.r);
      ctx.filter = `saturate(${(.8 - gray * .5).toFixed(2)}) brightness(${(.96 - gray * .16).toFixed(2)})`;
      ctx.scale(flap, .85);                               // 皺縮、展不開的翅膀
      ctx.drawImage(d.fly, -bw / 2, -bh / 2, bw, bh);
      ctx.restore();
      ctx.filter = 'none';
    }
  };

  /* ---------- 2026-12-22：蛹旁邊的特徵小標籤（同輪播「卵／幼蟲／蛹」的膠囊字樣），用問句引誘玩家去點 ---------- */
  // 兩個標籤跟著蛹移動（稍微慢半拍，像飄在旁邊）；羽化或化蛹失敗後收起來
  const TAGS = {
    idea: [['金黃色帶黑點？', 'Golden with black dots?'], ['像顆小寶石？', 'A tiny jewel?']],
    euploea: [['銀亮得像鏡子？', 'Shiny as a mirror?'], ['藍紫色的反光？', 'A blue-violet sheen?']],
    tirumala: [['深綠色的？', 'Deep green?'], ['躲在葉子間？', 'Hiding in the leaves?']],
    kallima: [['邊緣有尖刺？', 'Spiky edges?'], ['像一片枯葉？', 'A dead leaf?']],
    demoleus: [['鮮綠色的？', 'Bright green?'], ['腰上綁著絲帶？', 'Tied with a silk belt?']],
    polytes: [['綠色漸層到褐色？', 'Green fading to brown?'], ['像一截小樹枝？', 'A little twig?']]
  };
  const tagBox = document.createElement('div');
  tagBox.className = 'pupa-tags'; tagBox.setAttribute('aria-hidden', 'true');
  sec.appendChild(tagBox);
  let tagEls = [], tagPos = null;
  const renderTags = () => {
    const list = TAGS[DATA[cur].id] || [];
    tagBox.innerHTML = list.map((x, k) => `<span class="pupa-tag" style="--k:${k}"><i>${isEn() ? x[1] : x[0]}</i></span>`).join('');
    tagEls = [...tagBox.children]; tagPos = null;
    tagBox.classList.remove('on'); requestAnimationFrame(() => requestAnimationFrame(() => tagBox.classList.add('on')));
  };
  const placeTags = frame => {
    const d = DATA[cur];
    tagBox.classList.toggle('gone', !!(d.done || d.bf));
    let c, spots;
    if (d.type === 'girdle') {                               // 帶蛹：樹枝在左邊 → 兩個標籤都放在蛹的右側
      const { pw, x0 } = gDims(d); c = gToWorld(d, x0 + pw / 2, -BR.GH * .5);
      spots = [[PH * .62, -PH * .42], [PH * .78, PH * .2]];
    } else {                                                 // 垂蛹：左上、右下各一個
      const p = tip(), s = Math.sin(P.th), co = Math.cos(P.th);
      c = { x: p.x - s * PH * .5, y: p.y + co * PH * .5 };
      spots = [[-PH * .62, -PH * .22], [PH * .62, PH * .2]];
    }
    const want = spots.map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }));
    if (!tagPos) tagPos = want.map(o => ({ ...o }));
    const k = Math.min(1, frame * 5);
    tagEls.forEach((el, i) => {
      const w = want[i], q = tagPos[i]; if (!w) return;
      q.x += (w.x - q.x) * k; q.y += (w.y - q.y) * k;
      el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`;
    });
  };

  let last = 0, acc = 0, seen = false;
  const DT = 1 / 120;
  const loop = now => {
    requestAnimationFrame(loop);
    if (!seen) { last = now; return; }
    const frame = Math.min(.05, (now - last) / 1000 || .016); last = now;
    acc += frame;
    const t = now / 1000;
    const g = isG();
    while (acc >= DT) { if (g) stepG(DATA[cur], DT, t); else step(DT, t); acc -= DT; }
    shake = Math.max(0, shake - frame * 1.6);
    stepBf(DATA[cur], frame);
    draw(now);
    placeTags(frame);
  };

  /* ---------- 資料面板、縮圖、說明、結尾 ---------- */
  const renderInfo = () => {
    const d = DATA[cur], x = isEn() ? d.en : d.zh;
    info.innerHTML =
      `<p class="pi-k">PUPA ${String(cur + 1).padStart(2, '0')} / ${String(DATA.length).padStart(2, '0')}${d.done ? ` · ${d.type === 'girdle' ? L('化蛹失敗', 'FAILED') : L('已羽化', 'EMERGED')}` : ''}</p>` +
      `<h3 class="pi-n">${x.name}</h3><p class="pi-l">${d.latin}</p>` +
      `<p class="pi-p">${x.pupa}</p>` +
      `<dl class="pi-d"><dt>${L('科別', 'Family')}</dt><dd>${x.fam}</dd>` +
      `<dt>${L('蛹型', 'Pupa type')}</dt><dd>${d.type === 'girdle' ? L('帶蛹（頭部朝上）', 'Girdled (head up)') : L('垂蛹（頭部朝下）', 'Suspended (head down)')}</dd>` +
      `<dt>${L('寄主植物', 'Host plant')}</dt><dd>${x.host}</dd>` +
      `<dt>${L('前翅長', 'Forewing')}</dt><dd>${d.wing} mm</dd><dt>${L('海拔', 'Altitude')}</dt><dd>${d.alt} m</dd></dl>`;
  };
  const showInfo = () => { renderInfo(); info.classList.add('on'); };
  // 背景大字：目前這隻蝴蝶的名稱（依語言）；字數越多字越小，整排不超出畫面
  const bgTxt = document.getElementById('pupaBg');
  const renderBg = () => {
    if (!bgTxt) return;
    const name = (isEn() ? DATA[cur].en : DATA[cur].zh).name;
    const w = isEn() ? name.length * .56 : name.length;        // 英文字母約半個中文字寬
    bgTxt.textContent = name;
    bgTxt.style.fontSize = `min(${Math.min(26, 88 / w).toFixed(2)}vw, 420px)`;
  };
  // 標題與提示：依目前這個蛹的類型切換（垂蛹／帶蛹）
  const renderHead = () => {
    const g = isG();
    if (headT) headT.textContent = g ? L('帶蛹', 'Girdled Pupa') : L('垂蛹', 'Suspended Pupa');
    if (hintT) hintT.textContent = g
      ? L('點一下蛹的頭部，它會搖擺再彈回原位；認識牠會變成哪種蝴蝶。', 'Tap the pupa’s head — it sways and springs back. Meet its butterfly.')
      : L('拖曳蛹再放開，它會彈回原位；點一下，認識牠會變成哪種蝴蝶。', 'Drag the pupa and let go — it springs back. Click it to meet its butterfly.');
  };
  const renderThumbs = () => {
    renderBg(); renderHead();
    thumbs.innerHTML = DATA.map((d, i) =>
      `<button type="button" class="pz-t${i === cur ? ' on' : ''}${d.done ? ' done' : ''}" data-i="${i}" aria-pressed="${i === cur}" aria-label="${(isEn() ? d.en : d.zh).name}${d.done ? (d.type === 'girdle' ? L('（化蛹失敗）', ' (failed)') : L('（已羽化）', ' (emerged)')) : ''}">` +
      `<img src="assets/pupae/pupa${i + 1}.png?v=2" alt=""></button>`).join('');
  };
  const select = i => {
    cur = i; DATA.forEach(d => { if (!d.done) { d.hits = 0; d.g = null; } });
    failT.forEach(clearTimeout); failT = []; hide(fail); hide(note); hide(note2); info.classList.remove('on'); buildRope(1); renderThumbs(); renderTags();
    sec.classList.remove('over', 'tap');
  };
  thumbs.addEventListener('click', e => {
    const b = e.target.closest('.pz-t'); if (!b) return;
    const i = +b.dataset.i; if (i !== cur) select(i);
  });
  const show = el => { if (!el) return; el.hidden = false; requestAnimationFrame(() => el.classList.add('on')); const btn = el.querySelector('button'); if (btn) btn.focus({ preventScroll: true }); };
  const hide = el => { if (!el) return; el.classList.remove('on'); el.hidden = true; };
  /* 2026-12-22：化蛹失敗時先在畫面中間跳出大大的「失敗」兩字（四周變暗），約 1.3 秒後換成說明框（同樣在畫面中間、四周暗） */
  const failThen = el => {
    if (!fail) { show(el); return; }
    fail.hidden = false; requestAnimationFrame(() => fail.classList.add('on'));
    failT.push(setTimeout(() => fail.classList.add('out'), 1300));          // 「失敗」淡出
    failT.push(setTimeout(() => {                                           // 換成說明框：暗底直接接上，不閃一下
      el.classList.add('nofade'); show(el);
      fail.classList.remove('on', 'out'); fail.hidden = true;
      setTimeout(() => el.classList.remove('nofade'), 120);
    }, 1650));
  };
  const showNote = () => failThen(note);
  noteX.addEventListener('click', () => {
    hide(note);
    if (DATA.every(d => d.done)) setTimeout(() => show(end), 400);   // 六個都失敗了 → 結尾畫面
  });
  if (note2X) note2X.addEventListener('click', () => {
    hide(note2);
    if (DATA.every(d => d.done)) setTimeout(() => show(end), 400);
  });
  if (endX) endX.addEventListener('click', () => {                  // 重新開始：六個蛹都恢復
    DATA.forEach(d => { d.done = false; d.hits = 0; d.bf = null; d.g = null; });
    hide(end); select(0);
  });

  /* ---------- 滑鼠：點中蛹才拖；幾乎沒移動就算「點一下」 ---------- */
  const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const onPupa = m => {
    const d = DATA[cur], p = tip(), pw = PH * (d.img.naturalWidth / d.img.naturalHeight || .8);
    const c = Math.cos(-P.th), s = Math.sin(-P.th), x = m.x - p.x, y = m.y - p.y;
    const lx = x * c - y * s, ly = x * s + y * c;
    return lx > -pw * d.ax - 12 && lx < pw * (1 - d.ax) + 12 && ly > -14 && ly < PH + 12;
  };
  const HITS = 6;                                          // 連續點幾下會被「敲開」
  let tap = null;                                          // 帶蛹：不能拖，只能點頭部
  cv.addEventListener('pointerdown', e => {
    const m = local(e);
    if (isG()) {
      if (!onHead(m)) return;
      e.preventDefault();
      tap = { sx: m.x, sy: m.y, moved: false };
      return;
    }
    if (!onPupa(m)) return;
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    drag = { x: m.x, y: m.y, sx: m.x, sy: m.y, moved: false };
    sec.classList.add('grab');
  });
  cv.addEventListener('pointermove', e => {
    const m = local(e);
    if (isG()) {
      if (tap && Math.hypot(m.x - tap.sx, m.y - tap.sy) > 8) tap.moved = true;
      sec.classList.toggle('tap', onHead(m));
      return;
    }
    if (drag) {
      drag.x = m.x; drag.y = m.y;
      if (Math.hypot(m.x - drag.sx, m.y - drag.sy) > 6) drag.moved = true;
    } else sec.classList.toggle('over', onPupa(m));
  });
  const knock = () => {
    const d = DATA[cur];
    showInfo();
    if (d.done) return;
    if (d.type === 'girdle') { knockG(d); return; }
    // 被點一下：蛹在原地小幅度地扭動（像裡面的蝴蝶在動），不再大幅彈跳；點越多次扭得稍微明顯一點
    P.w += (Math.random() < .5 ? -1 : 1) * (.5 + d.hits * .12);
    shake = Math.min(.6, .28 + d.hits * .06);
    d.hits++;
    if (d.hits >= HITS) { emerge(d); renderInfo(); }
  };
  const up = () => {
    if (tap) { const click = !tap.moved; tap = null; if (click) knock(); return; }
    if (!drag) return;
    const click = !drag.moved;
    drag = null; sec.classList.remove('grab');
    if (click) knock();
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.tabIndex = 0;
  cv.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); knock(); } });

  new IntersectionObserver(es => { seen = es[0].isIntersecting; }, { rootMargin: '120px' }).observe(sec);
  addEventListener('resize', resize);
  document.addEventListener('langchange', () => { renderThumbs(); renderTags(); if (info.classList.contains('on')) renderInfo(); });
  resize(); buildRope(1); renderThumbs(); renderTags();
  requestAnimationFrame(loop);
})();
