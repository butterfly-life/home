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
  const SECS = ['#hero', '#story', '#garden', '#kIntro', '#k-cycle', '#k-grow', '#k-kingdom', '#k-enemy', '#k-conserve', '#k-end', '#pupa', '#map', '#foot']
    .map(s => document.querySelector(s)).filter(Boolean);
  const SKIP = '[aria-hidden="true"],script,style,noscript,nav,[hidden],.kgs-arr,.lang,.nbtn,.kgs-bar,.g-ctrl,.zi-cur,.tri-hint';

  // 收集一段裡看得到的文字（依文件順序；同一個區塊的字接在一起，區塊之間斷句）
  const collect = sec => {
    const out = [], w = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
    let lastBlock = null, buf = '';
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
      const block = el.closest('p,h1,h2,h3,h4,h5,li,dt,dd,blockquote,figcaption,div,span') || el;
      if (block !== lastBlock && buf) { out.push(buf.trim()); buf = ''; }
      lastBlock = block; buf += s;
    }
    if (buf.trim()) out.push(buf.trim());
    // 去掉重複的（同一句話出現兩次，例如標題的分字特效）
    return out.filter((t, i) => t && out.indexOf(t) === i);
  };
  // 長段落切成一句一句（有些瀏覽器一次唸太長會自己停掉）
  const sentences = list => list.flatMap(t => (t.match(/[^。！？!?.;；]+[。！？!?.;；]?/g) || [t]).map(s => s.trim()).filter(s => /[\p{L}\p{N}]/u.test(s)));   // 只有符號的（‹ › ×）不唸

  let voices = [];
  const loadVoices = () => { voices = synth.getVoices(); };
  loadVoices();
  if ('onvoiceschanged' in synth) synth.onvoiceschanged = loadVoices;
  const pickVoice = en => {
    const pref = en ? [/^en-US/i, /^en-GB/i, /^en/i] : [/^zh-TW/i, /^zh-HK/i, /^zh/i, /cmn/i];
    for (const re of pref) { const v = voices.find(v => re.test(v.lang)); if (v) return v; }
    return null;
  };

  let on = false, cur = null, queue = [], gen = 0;
  const emit = speaking => document.dispatchEvent(new CustomEvent('narrate', { detail: { speaking } }));
  const speakNext = id => {
    if (!on || id !== gen) return;
    const s = queue.shift();
    if (!s) { emit(false); return; }
    const u = new SpeechSynthesisUtterance(s), en = isEn(), v = pickVoice(en);
    u.lang = en ? 'en-US' : 'zh-TW'; if (v) u.voice = v;
    u.rate = en ? 1 : 1.05; u.pitch = 1.05;
    u.onend = u.onerror = () => speakNext(id);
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
      queue = sentences([q, a ? a.textContent.trim() : ''].filter(Boolean));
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
