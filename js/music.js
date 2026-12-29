/* 背景音樂（2026-12-29）：選單裡的「音樂」按鈕（#music，圖示＝聲波線條）
   - 沒有音樂檔：用 Web Audio 即時合成柔和的環境音樂 —— 低音的和弦長音（pad）＋ 五聲音階的輕柔鈴音隨機落下，加一點殘響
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

  let ctx = null, master = null, verb = null, timer = 0, playing = false, step = 0;
  const VOL = .32;
  // 五聲音階（D 大調：D E F# A B），鈴音從中高音域挑
  const BASE = 293.66;                                         // D4
  const PENTA = [0, 2, 4, 7, 9];
  const freq = (deg, oct = 0) => BASE * Math.pow(2, (PENTA[((deg % 5) + 5) % 5] + 12 * (Math.floor(deg / 5) + oct)) / 12);
  // 和弦進行（以 D 為根的級數，每 8 秒換一次）：I – vi – IV – V 的柔和版本
  const CHORDS = [[-10, -8, -6], [-6, -3, -1], [-7, -5, -2], [-9, -6, -4]];

  const makeVerb = () => {                                     // 自己產生的殘響（指數衰減的雜訊）
    const len = ctx.sampleRate * 3.2, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const cv = ctx.createConvolver(); cv.buffer = buf; return cv;
  };
  const init = () => {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    verb = makeVerb();
    const wet = ctx.createGain(); wet.gain.value = .45;
    master.connect(lp); lp.connect(ctx.destination);
    master.connect(verb); verb.connect(wet); wet.connect(ctx.destination);
  };
  // 鈴音：正弦波＋高八度的泛音，快起慢收
  const bell = (f, t, v = .12) => {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.01;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0005, t + 3.2);
    g2.gain.value = .18;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
    o.start(t); o2.start(t); o.stop(t + 3.3); o2.stop(t + 3.3);
  };
  // 和弦長音：三個三角波，慢慢淡入淡出，互相微微走音 → 溫暖
  const pad = (chord, t, dur) => {
    chord.forEach((deg, k) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = freq(deg); o.detune.value = (k - 1) * 6;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + dur * .35); g.gain.linearRampToValueAtTime(0, t + dur + 1.5);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 1.6);
    });
  };
  // 排程：每 0.5 秒看一次，提前排好接下來的音
  let nextBar = 0, nextNote = 0;
  const BAR = 8;
  const schedule = () => {
    const now = ctx.currentTime, ahead = now + 1.2;
    while (nextBar < ahead) { pad(CHORDS[step % CHORDS.length], nextBar, BAR); step++; nextBar += BAR; }
    while (nextNote < ahead) {
      const chord = CHORDS[(step + CHORDS.length - 1) % CHORDS.length];
      const deg = chord[(Math.random() * 3) | 0] + 10 + ((Math.random() * 3) | 0) * 2;   // 和弦音往上兩個八度附近
      if (Math.random() < .8) bell(freq(deg), nextNote + Math.random() * .08, .07 + Math.random() * .06);
      nextNote += [.5, 1, 1, 1.5, 2][(Math.random() * 5) | 0];
    }
  };
  const start = () => {
    if (!ctx) init();
    ctx.resume();
    const t = ctx.currentTime;
    nextBar = Math.max(nextBar, t + .05); nextNote = Math.max(nextNote, t + .6);
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(VOL, t + 2.5);
    schedule(); clearInterval(timer); timer = setInterval(schedule, 500);
    playing = true;
  };
  const stop = () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + 1.2);
    clearInterval(timer); timer = 0; playing = false;
    setTimeout(() => { if (!playing && ctx) ctx.suspend(); }, 1400);
  };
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
