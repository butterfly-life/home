/* 導讀模式（2026-12-29）：選單裡的「導讀」按鈕（#narrate，圖示＝聲波線條）
   - 用瀏覽器內建的語音（Web Speech API）把「目前畫面中間那一段」的文字唸出來；中文用中文語音、英文模式用英文語音
   - 捲到下一段時，自動停下來改唸新的那一段
   - 只唸看得到的字：aria-hidden、隱藏的元素、按鈕、選單、畫面外（例如輪播裡沒顯示的那幾隻）的文字都跳過
   - 唸的時候會發出 narrate 事件（detail.speaking），背景音樂收到後會把音量壓低
   - 不支援語音的瀏覽器不顯示這個按鈕 */
(() => {
  const btn = document.getElementById('narrate');
  if (!btn) return;
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) { btn.hidden = true; return; }

  const isEn = () => document.body.classList.contains('lang-en');
  const label = () => {
    const on = btn.getAttribute('aria-pressed') === 'true';
    btn.setAttribute('aria-label', on ? (isEn() ? 'Turn off guided reading' : '關閉導讀模式') : (isEn() ? 'Turn on guided reading' : '開啟導讀模式'));
  };

  // 依序對應頁面上的各段（含「知識」裡的小段落）
  const SECS = ['#hero', '#story', '#garden', '#kIntro', '#k-cycle', '#k-grow', '#k-kingdom', '#k-enemy', '#k-conserve', '#k-end', '#pupa', '#map']
    .map(s => document.querySelector(s)).filter(Boolean);
  const SKIP = '[aria-hidden="true"],script,style,noscript,nav,[hidden],.kgs-arr,.lang,.nbtn,.kgs-bar,.g-ctrl,.zi-cur,.tri-hint,.hint,.kgs-hint,.lc-next-box p';   // 操作提示（移動滑鼠、點一下蝴蝶…）不唸

  // 收集一段裡看得到的文字（依文件順序；同一個區塊的字接在一起，區塊之間斷句）
  const collect = sec => {
    const out = [], seen = new Set(), w = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
    let lastBlock = null, buf = '';
    const push = (t, el) => {
      if (!isEn() && CJK.test(t)) t = t.replace(/[A-Za-z][A-Za-z ,'’.\-]{5,}/g, ' ');   // 中文模式：中文旁邊附的英文副標不唸
      t = t.replace(/\s+/g, ' ').trim();
      if (!t || seen.has(t) || minor(t)) return;                 // 重複的（標題分字特效）和不重要的小標不唸
      seen.add(t);
      out.push({ t, h: !!(el && el.closest('h1,h2,h3,h4,h5,dt,.q-t,[class*="title"],[class*="name"]')) });
    };
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const s = n.nodeValue.replace(/\s+/g, ' ');
      if (!s.trim()) continue;
      const el = n.parentElement;
      if (!el || el.closest(SKIP)) continue;
      const r = el.getClientRects();
      if (!r.length) continue;
      const b = el.getBoundingClientRect();
      if (b.right < 0 || b.left > innerWidth) continue;          // 輪播裡畫面外的那幾張
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || +cs.opacity === 0 && !el.closest('[data-tx]')) continue;
      const block = el.closest('p,h1,h2,h3,h4,h5,li,dt,dd,blockquote,figcaption') || el.closest('div,span') || el;   // 段落裡的 span 不拆開
      if (block !== lastBlock && buf) { push(buf, lastBlock); buf = ''; }
      lastBlock = block; buf += s;
    }
    if (buf.trim()) push(buf, lastBlock);
    return out;
  };
  // 不重要的字：編號（NO.01/06、01 — 05、STAGE 02）、只有數字符號的；中文模式下純英文的小標、學名也不唸
  const CJK = /[\u3400-\u9fff]/;
  const minor = t => {
    if (!t.replace(/\b(no|stage|step|part|vol|p)\b\.?|[\d\s\/／—–\-·.:：#№()（）×‹›<>«»|]/gi, '')) return true;
    if (!isEn() && !CJK.test(t)) return true;
    if (isEn() && CJK.test(t) && !/[a-z]{3}/i.test(t)) return true;
    return false;
  };
  // 長段落切成一句一句（有些瀏覽器一次唸太長會自己停掉），每句記住停頓長短和語氣
  const sentences = list => list.flatMap(({ t, h }) => {
    const parts = (isEn() ? t.split(/(?<=[.!?;])\s+(?=[A-Z"“‘(])/) : (t.match(/[^。！？!?；;]+[。！？!?；;]?/g) || [t]))   // 英文：句點後面接大寫才算一句結束（approx. 這種不切）
      .map(s => s.trim()).filter(s => /[\p{L}\p{N}]/u.test(s));
    return parts.map((s, i) => ({
      s, h,
      q: /[？?]$/.test(s),                                       // 問句：尾音上揚
      last: i === parts.length - 1                               // 一段的最後一句：停久一點
    }));
  });

  let voices = [];
  const loadVoices = () => { voices = synth.getVoices(); };
  loadVoices();
  if ('onvoiceschanged' in synth) synth.onvoiceschanged = loadVoices;
  const pickVoice = en => {
    const pref = en ? [/^en-US/i, /^en-GB/i, /^en/i] : [/^zh-TW/i, /^zh-HK/i, /^zh/i, /cmn/i];
    for (const re of pref) {
      const list = voices.filter(v => re.test(v.lang));
      // 優先用「自然」語音（Edge 的 Natural / Online、Google 的語音），抑揚頓挫比較像真人
      const v = list.find(v => /natural|neural|online/i.test(v.name)) || list.find(v => /google/i.test(v.name)) || list[0];
      if (v) return v;
    }
    return null;
  };

  let on = false, cur = null, queue = [], gen = 0, k = 0;
  const emit = speaking => document.dispatchEvent(new CustomEvent('narrate', { detail: { speaking } }));
  const speakNext = id => {
    if (!on || id !== gen) return;
    const it = queue.shift();
    if (!it) { emit(false); return; }
    const u = new SpeechSynthesisUtterance(it.s), en = isEn(), v = pickVoice(en);
    u.lang = en ? 'en-US' : 'zh-TW'; if (v) u.voice = v;
    // 語速放慢；標題再慢一點、音調高一點，問句尾音上揚，內文句子之間音調輕微起伏，不會一直平平的
    const base = en ? .9 : .85;
    u.rate = it.h ? base - .07 : base;
    u.pitch = it.h ? 1.08 : it.q ? 1.1 : (k++ % 2 ? .98 : 1.03);
    if (v && /natural|neural|online/i.test(v.name)) u.pitch = 1;  // 自然語音本身就有語調，不另外調音高
    // 唸完停一下：標題後最久，段落結尾次之，句子之間最短
    const rest = it.h ? 750 : it.last ? 550 : 260;
    u.onend = () => setTimeout(() => speakNext(id), rest);
    u.onerror = () => speakNext(id);
    synth.speak(u);
  };
  const read = sec => {
    synth.cancel();
    gen++;
    cur = sec;
    queue = sentences(collect(sec));
    if (!queue.length) { emit(false); return; }
    emit(true);
    const id = gen;
    setTimeout(() => speakNext(id), 120);                       // cancel 之後稍等一下再唸，避免有些瀏覽器吃掉第一句
  };
  // 畫面正中央那條線碰到哪一段，就是「目前這一段」
  const inView = () => {
    const mid = innerHeight / 2;
    return SECS.find(s => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; }) || null;
  };
  let tick = 0;
  const watch = () => {
    if (!on) return;
    clearTimeout(tick);
    tick = setTimeout(() => {                                    // 捲動停下來 0.6 秒後才換段，不會一路捲一路唸
      const s = inView();
      if (s && s !== cur) read(s);
    }, 600);
  };
  addEventListener('scroll', watch, { passive: true });
  // 天敵與常識：導讀中打開一題，就唸那一題的問題和答案
  document.addEventListener('click', e => {
    const b = on && e.target.closest('.kfaq-list button');
    if (!b) return;
    setTimeout(() => {
      if (b.getAttribute('aria-expanded') !== 'true') return;
      const li = b.closest('li'), q = (b.querySelector('.q-t') || b).textContent.trim(), a = li.querySelector('.q-a');
      synth.cancel(); gen++;
      queue = sentences([{ t: q, h: true }, { t: a ? a.textContent.trim() : '', h: false }].filter(x => x.t));
      emit(true); const id = gen; setTimeout(() => speakNext(id), 120);
    }, 80);
  });

  btn.addEventListener('click', () => {
    on = !on;
    btn.setAttribute('aria-pressed', String(on));
    btn.classList.toggle('on', on);
    label();
    if (on) { const s = inView(); if (s) read(s); }
    else { gen++; synth.cancel(); cur = null; emit(false); }
  });
  document.addEventListener('langchange', () => { label(); if (on && cur) read(cur); });   // 換語言：用新語言重唸這一段
  addEventListener('pagehide', () => synth.cancel());
  label();
})();
