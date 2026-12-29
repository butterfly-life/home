/* 背景音樂（2026-12-29 改版：更歡樂，風格參考「台灣蝴蝶樂園」https://butterfly-life.github.io/park/ 的配樂做法）
   選單裡的「音樂」按鈕（#music，圖示＝聲波線條）
   - 沒有音樂檔：用 Web Audio 即時合成一首輕快的小曲（自己的旋律，不是照抄樂園的）
     104 BPM、C 大調；樂器：低音（bass）、和弦長音（pad）、像吉他撥弦的分解和弦（pick）、沙鈴（shake）、
     大鼓（drum）、拍手（clap）、主旋律用撥弦（pluck）和長笛（flute）輪流／一起演奏，再加一點回音
   - 預設關閉（瀏覽器不允許自動播放聲音）；按一下開始（淡入），再按一下停止（淡出）
   - 切到別的分頁時自動靜音，回來再恢復
   - 播放中按鈕的線條會跟著上下跳動 */
(() => {
  const btn = document.getElementById('music');
  if (!btn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { btn.hidden = true; return; }

  const isEn = () => document.body.classList.contains('lang-en');
  const label = () => {
    const on = btn.getAttribute('aria-pressed') === 'true';
    btn.setAttribute('aria-label', on ? (isEn() ? 'Pause background music' : '暫停背景音樂') : (isEn() ? 'Play background music' : '播放背景音樂'));
  };
  document.addEventListener('langchange', label);
  label();

  /* ---------- 曲子（每小節 8 個八分音符；「.」＝延長前一個音） ---------- */
  const BPM = 104, E8 = 30 / BPM;                             // 一個八分音符的秒數
  const VOICE = {                                             // 和弦：第一個是低音，其餘是和弦音
    C: ['C3', 'E4', 'G4', 'C5'], G: ['G2', 'D4', 'G4', 'B4'], Am: ['A2', 'E4', 'A4', 'C5'], F: ['F2', 'F4', 'A4', 'C5'],
    Em: ['E3', 'E4', 'G4', 'B4'], Dm: ['D3', 'D4', 'F4', 'A4']
  };
  const PART_A = {
    chords: ['C', 'G', 'Am', 'F', 'C', 'F', 'G', 'C'],
    tune: ['G5 . E5 G5 C6 . G5 .', 'D5 . G5 . B5 A5 G5 .', 'A5 . E5 . C5 . E5 A5', 'F5 . A5 . C6 . A5 .',
      'G5 E5 G5 . C6 . E6 .', 'D6 C6 A5 . F5 . A5 .', 'G5 . F5 . D5 . B4 .', 'C5 . . E5 G5 . . .']
  };
  const PART_B = {
    chords: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'F G', 'C'],
    tune: ['A5 . C6 . A5 F5 . .', 'B5 . D6 . B5 G5 . .', 'G5 . B5 . E5 . G5 .', 'A5 . . E5 . . C5 .',
      'F5 . A5 . D6 . C6 .', 'B5 . G5 . D5 . G5 .', 'A5 . C6 . B5 . D6 .', 'C6 . . . G5 E5 C5 .']
  };
  // 段落順序與主旋律的樂器：撥弦 → 長笛 → 兩個一起 → …
  const FORM = [[PART_A, 'pluck'], [PART_A, 'flute'], [PART_B, 'both'], [PART_A, 'both'], [PART_B, 'pluck'], [PART_A, 'flute']];
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const hz = n => 440 * Math.pow(2, (SEMI[n[0]] + 12 * (+n.slice(-1) - 4) - 9) / 12);
  const build = () => {
    const notes = []; let t = 0;
    for (const [part, lead] of FORM) {
      part.chords.forEach((ch, bar) => {
        const cs = ch.split(' ');
        for (let s = 0; s < 8; s++) {
          const [bass, ...tones] = VOICE[cs[cs.length > 1 && s > 3 ? 1 : 0]];
          if (s % 4 === 0) notes.push([t + s, 'bass', hz(bass), 3.4]);
          if (s === 0 || (cs.length > 1 && s === 4)) tones.forEach(n => notes.push([t + s, 'pad', hz(n) / 2, cs.length > 1 ? 4 : 8]));
          notes.push([t + s, 'pick', hz(tones[[0, 1, 2, 1, 0, 2, 1, 2][s]]), 2]);
          if (s % 2) notes.push([t + s, 'shake', 0, 1]);
          if (s === 0 || s === 3 || s === 5) notes.push([t + s, 'drum', 0, 1]);
          if (s === 2 || s === 6) notes.push([t + s, 'clap', 0, 1]);
        }
        const mel = part.tune[bar].split(' ');
        mel.forEach((n, i) => {
          if (n === '.') return;
          let len = 1; while (i + len < 8 && mel[i + len] === '.') len++;
          if (lead !== 'flute') notes.push([t + i, 'pluck', hz(n), len]);
          if (lead !== 'pluck') notes.push([t + i, 'flute', hz(n) * (lead === 'both' ? .5 : 1), len]);
        });
        t += 8;
      });
    }
    return { notes: notes.sort((a, b) => a[0] - b[0]), length: t };
  };
  const PIECE = build();

  /* ---------- 音色 ---------- */
  let ctx = null, master = null, out = null, noise = null, timer = 0, playing = false, k = 0, t0 = null;
  const VOL = .55;
  const init = () => {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    // 樂器 → 高通（去掉轟轟聲）→ 低通（柔和）→ 主音量；另外分一點送進回音（約 0.3 秒、會重複幾次）
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    const dl = ctx.createDelay(1); dl.delayTime.value = E8;
    const fb = ctx.createGain(); fb.gain.value = .24;
    hp.connect(lp); lp.connect(master);
    lp.connect(dl); dl.connect(fb); fb.connect(dl); fb.connect(master);
    out = hp;
    const n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    noise = buf;
  };
  // 一個振盪器：指數起音 a 秒 → 持續 h 秒 → 指數收尾 r 秒
  const osc = (type, f, peak, t, a, h, r) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a);
    if (h) g.gain.setValueAtTime(peak, t + a + h);
    g.gain.exponentialRampToValueAtTime(.0001, t + a + h + r);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + a + h + r + .05);
    return o;
  };
  const hit = (type, freq, q, peak, t, dec) => {             // 雜訊打擊（沙鈴、大鼓、拍手）
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(.0001, t + dec);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dec + .02);
  };
  const note = (kind, t, f, dur) => {
    t = Math.max(t, ctx.currentTime);
    if (kind === 'pluck') { osc('sine', f, .24, t, .006, 0, .9); osc('sine', f * 3.01, .05, t, .003, 0, .18); osc('triangle', f * 2, .04, t, .004, 0, .35); }
    else if (kind === 'flute') {
      const o = osc('triangle', f, .12, t, .06, Math.max(.05, dur - .16), .16);
      const lfo = ctx.createOscillator(), lg = ctx.createGain();       // 顫音：吹一下之後才慢慢出現
      lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .006, t + .35);
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + .3);
    }
    else if (kind === 'pick') osc('triangle', f, .05, t, .005, 0, .4);
    else if (kind === 'bass') { osc('triangle', f, .16, t, .012, dur * .4, dur * .5); osc('sine', f * 2, .05, t, .012, 0, .45); }
    else if (kind === 'pad') { osc('sine', f * 2, .026, t, .35, dur * .55, dur * .4); osc('sine', f * 2.008, .018, t, .35, dur * .55, dur * .4); }
    else if (kind === 'shake') hit('highpass', 4200, .7, .018, t, .06);
    else if (kind === 'drum') {
      hit('lowpass', 180, .7, .3, t, .12);
      const o = ctx.createOscillator(), g = ctx.createGain();           // 大鼓的「咚」：音高快速往下掉
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + .14);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .2);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + .25);
    }
    else if (kind === 'clap') { hit('bandpass', 1500, 1.2, .05, t, .09); hit('bandpass', 1500, 1.2, .035, t + .012, .07); }
  };

  /* ---------- 排程：每 0.25 秒往後排 1.2 秒內的音 ---------- */
  const AHEAD = 1.2;
  const schedule = () => {
    const now = ctx.currentTime, { notes, length } = PIECE;
    if (t0 === null) t0 = now + .15 - (notes[k][0] % length) * E8;
    for (;;) {
      const [s, kind, f, d] = notes[k], at = t0 + s * E8;
      if (at > now + AHEAD) return;
      if (at >= now - .02) note(kind, at + (Math.random() - .5) * .01, f, d * E8);   // 一點點人味的時間誤差
      if (++k === notes.length) { k = 0; t0 += length * E8; }
    }
  };
  const start = () => {
    if (!ctx) init();
    ctx.resume();
    t0 = null;                                                // 從目前的位置接著播
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(level(), t + 1.5);
    schedule(); clearInterval(timer); timer = setInterval(schedule, 250);
    playing = true;
  };
  const stop = () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + 1);
    clearInterval(timer); timer = 0; playing = false;
    setTimeout(() => { if (!playing && ctx) ctx.suspend(); }, 1300);
  };
  // 導讀模式在唸的時候，音樂音量壓低到三成，唸完再回來
  let duck = false;
  const level = () => VOL * (duck ? .3 : 1);
  document.addEventListener('narrate', e => {
    duck = !!(e.detail && e.detail.speaking);
    if (!ctx || !playing) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(level(), t + .5);
  });
  btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on));
    btn.classList.toggle('on', on);
    label();
    if (on) start(); else stop();
  });
  document.addEventListener('visibilitychange', () => {
    if (!ctx || btn.getAttribute('aria-pressed') !== 'true') return;
    if (document.hidden) stop(); else start();
  });
})();
