/* =========================================================
   生活科技 打靶挑戰（p5.js 單檔版）
   - 題庫：Google 試算表「題庫」分頁（未設定時使用下方內建題庫）
   - 成績：自動上傳到同一份試算表，每班一個分頁、依座號排序
   - 手機觸控 / 電腦滑鼠皆可操作；音效即時合成，不需外部檔案
   ========================================================= */

// ================== 老師設定區 ==================
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyNzUy-BABGFJA3ULVx4PSGNviFpreyhuqQRZhZ1iSuDj271kiSZgNjHO0_nEWhDSOjGQ/exec';      // 貼上 Apps Script「網頁應用程式」網址（/exec 結尾）；留空＝只用內建題庫、不上傳
const QUESTION_COUNT = 12;  // 每次測驗題數（題庫較多時隨機抽題）
const SCORE_EACH = 10;      // 每題分數
const TIME_LIMIT = 20;      // 每題秒數
const FONT_SCALE = 2;       // 字體倍率：1＝原始大小，數字越大字越大（放不下時自動縮）
// ===============================================

// 內建題庫（雲端載入失敗時的備用）：q 題目、a 正確答案、w 錯誤選項(1~3個)、exp 解說
const LOCAL_BANK = [
  { q: '依「科技問題解決歷程」，動手製作之前的第一步應該是？', a: '界定問題、蒐集資料', w: ['製作原型', '測試與修正', '發表與分享'], exp: '先釐清需求與限制條件，後續設計才有方向。' },
  { q: '工程圖的「三視圖」通常包含哪三個視圖？', a: '前視、俯視、右側視圖', w: ['前視、後視、底視圖', '立體、剖面、局部圖', '俯視、仰視、左側視圖'], exp: '三視圖以前視、俯視、右側視圖表達物體的長、寬、高。' },
  { q: '主動齒輪 20 齒帶動從動齒輪 40 齒，從動輪轉速是主動輪的幾倍？', a: '1/2 倍', w: ['2 倍', '1 倍', '4 倍'], exp: '轉速與齒數成反比：20 ÷ 40 = 1/2。' },
  { q: '哪一種機構可將「旋轉運動」轉換成「往復直線運動」？', a: '凸輪機構', w: ['皮帶與皮帶輪', '正齒輪組', '鏈條與鏈輪'], exp: '凸輪旋轉時推動從動件做往復運動。' },
  { q: '支點位於施力點與抗力點之間的「第一類槓桿」是哪一個？', a: '剪刀', w: ['開瓶器', '鑷子', '筷子'], exp: '開瓶器為第二類，鑷子與筷子為第三類槓桿。' },
  { q: '哪一種基本形狀受力後最不容易變形？', a: '三角形', w: ['正方形', '長方形', '平行四邊形'], exp: '三角形三邊固定時形狀唯一，最穩定。' },
  { q: '使用線鋸鋸切木材時，鋸齒方向應如何安裝？', a: '鋸齒朝下（朝握把）', w: ['鋸齒朝上（朝外）', '方向不影響切削', '每鋸一次換方向'], exp: '鋸齒朝握把，拉回時切削，鋸條不易斷。' },
  { q: '操作雷射切割機時，下列做法何者正確？', a: '全程在旁看顧', w: ['可以切割 PVC', '開始後可離開', '打開上蓋觀察'], exp: '雷射可能起火須全程看顧；PVC 會產生有毒氯氣。' },
  { q: '校園 3D 列印最常用、以玉米澱粉製成的線材是？', a: 'PLA', w: ['ABS', 'PVC', '尼龍'], exp: 'PLA 列印溫度低、氣味小、可生物分解。' },
  { q: '電壓 6V、電阻 3Ω，依歐姆定律電流為多少？', a: '2 A', w: ['18 A', '0.5 A', '9 A'], exp: 'I = V ÷ R = 6 ÷ 3 = 2 A。' },
  { q: '暫時不使用的電烙鐵應該怎麼處理？', a: '放回烙鐵架', w: ['平放在桌面', '立刻收進工具箱', '用手確認溫度'], exp: '烙鐵頭可達 300°C 以上，須放回烙鐵架。' },
  { q: 'Arduino 感應燈中，超音波感測器屬於控制系統的哪部分？', a: '輸入', w: ['處理', '輸出', '電源'], exp: '感測器把環境訊號送進控制器，屬於輸入。' },
];

const LETTERS = ['A', 'B', 'C', 'D'];

// ---------- 狀態 ----------
let state = 'start';                 // start | play | feedback | end
let bank = null, bankReady = false, bankSource = '題庫載入中…';
let quiz = [], qi = 0, score = 0, correctCount = 0, shots = 0, hits = 0;
let targets = [], particles = [], holes = [], floaters = [], flashes = [];
let results = [], qStart = 0, fb = null, lastTick = -1;
let student = { cls: '', seat: 0, name: '' }, inputs = [];
let warnMsg = '', warnT = -9999;
let startTime = 0, endTime = 0, finishStamp = '', attemptId = '';
let upload = '';                     // none | sending | ok | maybe | fail
let history = null;
let uploadToken = '', bankFailed = false;                  // 上傳成功後：{ count: 第幾次練習, best: 最高分 }
let lastPress = 0, lastMouseMove = -9999, lastTouch = -9999;
let soundOn = true, actx = null, noiseBuf = null;
let endScroll = 0, endMaxScroll = 0, dragY = null, shake = 0;
let cnv, L = {}, buttons = [];

const minDim = () => Math.min(width, height);

// =========================================================
function setup() {
  cnv = createCanvas(windowWidth, windowHeight);
  pixelDensity(Math.min(2, displayDensity()));
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  document.body.style.background = '#0b1220';
  cnv.elt.style.display = 'block';
  cnv.elt.style.touchAction = 'none';
  textFont('sans-serif');   // 不可填多個字型名稱，否則 p5 會讓字級設定失效

  const ph = ['班級（例：101）', '座號（例：5）', '姓名'];
  inputs = ph.map((p, i) => {
    const el = createInput('');
    el.attribute('placeholder', p);
    el.attribute('maxlength', i === 1 ? '2' : '12');
    if (i === 1) el.attribute('inputmode', 'numeric');
    el.style('border', '3px solid #38bdf8');
    el.style('border-radius', '14px');
    el.style('background', '#0f172a');
    el.style('color', '#ffffff');
    el.style('text-align', 'center');
    el.style('outline', 'none');
    el.style('box-sizing', 'border-box');
    el.style('padding', '0 10px');
    el.elt.addEventListener('keydown', e => { if (e.key === 'Enter') startGame(); });
    return el;
  });

  loadBank();
  layoutAll();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutAll();
}

function layoutAll() {
  L.hudFs = Math.min(constrain(minDim() * 0.03, 13, 22) * FONT_SCALE, width / 14, height * 0.055);
  L.hud = L.hudFs * 1.8;
  L.qx = width * 0.02;
  L.qw = width * 0.96;
  L.qy = L.hud + 6;
  layoutStart();
  inputs.forEach(el => (state === 'start' ? el.show() : el.hide()));
  if ((state === 'play' || state === 'feedback') && quiz.length) placeTargets(false);
}

// ---------------- 題庫載入 ----------------
function validQ(q) { return q && q.q && q.a && Array.isArray(q.w) && q.w.length >= 1; }

const sleep = ms => new Promise(r => setTimeout(r, ms));
function fetchJSON(url, opt, ms) {
  return Promise.race([fetch(url, opt).then(r => r.json()), sleep(ms).then(() => { throw new Error('timeout'); })]);
}

// 題庫載入：先隨機等待以錯開全班同時連線，失敗自動重試；不再改用內建題庫
async function loadBank() {
  if (!SCRIPT_URL) {
    bank = LOCAL_BANK; bankSource = `內建題庫（${bank.length} 題）`; bankReady = true; return;
  }
  bankReady = false; bankFailed = false; bankSource = '題庫載入中…';
  await sleep(Math.random() * 1500);
  for (let i = 0; i < 5; i++) {
    if (i > 0) { bankSource = `重新連線中（第 ${i} 次）…`; await sleep(1000 * i + Math.random() * 2000); }
    try {
      const d = await fetchJSON(SCRIPT_URL, {}, 10000);
      const qs = (d.questions || []).filter(validQ);
      if (!qs.length) throw new Error('empty');
      bank = qs; bankSource = `雲端題庫（${qs.length} 題）`; bankReady = true;
      layoutAll();
      return;
    } catch (e) { /* 重試 */ }
  }
  bankFailed = true; bankSource = '題庫連線失敗，請重新連線';
  layoutAll();
}

// =========================================================
function draw() {
  buttons = [];
  drawBackground();
  if (state === 'start') drawStart();
  else if (state === 'play' || state === 'feedback') { updateGame(); drawGame(); }
  else if (state === 'end') drawEnd();
  updateAndDrawParticles();
  drawCrosshair();
}

function drawBackground() {
  background('#0b1220');
  stroke(56, 189, 248, 18);
  strokeWeight(1);
  const g = Math.max(30, minDim() * 0.06);
  for (let x = 0; x < width; x += g) line(x, 0, x, height);
  for (let y = 0; y < height; y += g) line(0, y, width, y);
}

// ---------------- 開始畫面 ----------------
function startRules() {
  const n = bank ? Math.min(QUESTION_COUNT, bank.length) : QUESTION_COUNT;
  return [`共 ${n} 題，每題 ${SCORE_EACH} 分`, `每題限時 ${TIME_LIMIT} 秒`, '射中正確答案的標靶！'];
}

function computeStart(b) {
  const S = { b };
  S.t = Math.min(b * 1.8, width * 0.94 / 9);
  push();
  textSize(b);
  S.rules = startRules().flatMap(r => wrapText(r, width * 0.92));
  pop();
  let y = 0;
  S.titleY = y; y += S.t * 1.4;
  S.srcY = y; y += b * 0.7 * 1.6;
  S.rulesY = y; y += S.rules.length * b * 1.35 + b * 0.4;
  S.inW = Math.min(width * 0.88, b * 12);
  S.inH = b * 2.1;
  S.inY = [];
  for (let i = 0; i < 3; i++) { S.inY.push(y); y += S.inH + b * 0.4; }
  S.warnY = y; y += b * 1.4;
  S.btnH = b * 2.1; S.btnY = y; y += S.btnH + b * 0.5;
  S.sndH = b * 1.6; S.sndY = y; y += S.sndH;
  S.total = y;
  return S;
}

function layoutStart() {
  let b = Math.min(constrain(minDim() * 0.036, 14, 22) * FONT_SCALE, width * 0.92 / 10);
  let S = computeStart(b);
  while (S.total > height * 0.96 && b > 12) { b *= 0.93; S = computeStart(b); }
  S.oy = Math.max(6, (height - S.total) / 2);
  L.S = S;
  inputs.forEach((el, i) => {
    el.size(S.inW, S.inH);
    el.style('font-size', Math.round(b) + 'px');
    el.position((width - S.inW) / 2, S.oy + S.inY[i]);
  });
}

function drawStart() {
  const S = L.S, cx = width / 2, oy = S.oy;
  noStroke();
  textAlign(CENTER, TOP);
  textStyle(BOLD);
  fill('#fde047');
  textSize(S.t);
  text('生活科技 打靶挑戰', cx, oy + S.titleY);

  textStyle(NORMAL);
  textSize(S.b * 0.7);
  fill(bankFailed ? '#f87171' : (bankReady ? '#7dd3fc' : '#94a3b8'));
  text(bankSource, cx, oy + S.srcY);

  fill(226, 232, 240);
  textSize(S.b);
  S.rules.forEach((ln, i) => text(ln, cx, oy + S.rulesY + i * S.b * 1.35));

  if (millis() - warnT < 2500) {
    fill('#f87171');
    textStyle(BOLD);
    textSize(S.b * 0.85);
    text(warnMsg, cx, oy + S.warnY + S.b * 0.15);
  }

  const bw = Math.min(width * 0.8, S.b * 8);
  if (bankFailed) button('重新連線', cx - bw / 2, oy + S.btnY, bw, S.btnH, loadBank, { bg: '#2563eb', size: S.b * 1.05 });
  else button(bankReady ? '開始射擊' : '載入中…', cx - bw / 2, oy + S.btnY, bw, S.btnH, startGame, { size: S.b * 1.05 });
  const sw = Math.min(width * 0.6, S.b * 6);
  button(soundOn ? '音效：開' : '音效：關', cx - sw / 2, oy + S.sndY, sw, S.sndH,
    () => { soundOn = !soundOn; }, { bg: '#334155', size: S.b * 0.7 });
}

function warn(msg) { warnMsg = msg; warnT = millis(); }

function startGame() {
  if (!bankReady) return;
  const cls = inputs[0].value().trim();
  const seatStr = inputs[1].value().trim();
  const name = inputs[2].value().trim();
  if (!cls) return warn('請輸入班級');
  if (!/^\d{1,2}$/.test(seatStr) || parseInt(seatStr, 10) < 1) return warn('座號請輸入數字');
  if (!name) return warn('請輸入姓名');
  student = { cls, seat: parseInt(seatStr, 10), name };

  inputs.forEach(el => { el.elt.blur(); el.hide(); });
  initAudio();

  const picked = shuffle(bank).slice(0, Math.min(QUESTION_COUNT, bank.length));
  quiz = picked.map(q => ({
    q: String(q.q), exp: String(q.exp || ''), correctText: String(q.a),
    options: shuffle([{ text: String(q.a), isCorrect: true },
      ...q.w.slice(0, 3).map(t => ({ text: String(t), isCorrect: false }))]),
  }));
  qi = 0; score = 0; correctCount = 0; shots = 0; hits = 0;
  results = []; particles = []; floaters = [];
  attemptId = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  startTime = millis();
  loadQuestion();
}

function loadQuestion() {
  holes = []; flashes = []; fb = null; lastTick = -1;
  targets = quiz[qi].options.map((o, i) => ({
    text: o.text, isCorrect: o.isCorrect, letter: LETTERS[i], pop: 0, x: 0, y: 0, vx: 0, vy: 0,
  }));
  state = 'play';
  placeTargets(true);
  qStart = millis();
}

// ---------------- 版面配置（字放大，放不下時自動縮）----------------
function layoutQuestion() {
  let f = constrain(minDim() * 0.05, 18, 32) * FONT_SCALE;
  push();
  textStyle(BOLD);
  for (let k = 0; k < 60; k++) {
    textSize(f);
    const lines = wrapText(`Q${qi + 1}. ${quiz[qi].q}`, L.qw - f * 1.0);
    const h = lines.length * f * 1.3 + f * 0.7;
    if (h <= height * 0.34 || f <= 14) { L.qFont = f; L.qLines = lines; L.qh = h; break; }
    f *= 0.93;
  }
  pop();
  L.fieldTop = L.qy + L.qh + 8;
  L.fieldBot = height - 8;
}

function placeTargets(reset) {
  layoutQuestion();
  const n = targets.length;
  const fx = width * 0.02, fw = width * 0.96, fh = L.fieldBot - L.fieldTop;
  const cols = (width > height * 2 && n > 2) ? n : Math.min(2, n);
  const rows = Math.ceil(n / cols);
  const cw = fw / cols, ch = fh / rows;
  const r = constrain(Math.min(cw * 0.13, ch * 0.11), 14, 40);   // 小靶
  const lw = cw * 0.94;

  let fs = constrain(minDim() * 0.045, 16, 28) * FONT_SCALE;
  push();
  textStyle(BOLD);
  for (let k = 0; k < 60; k++) {
    textSize(fs);
    let ok = true;
    for (const t of targets) {
      t.lines = wrapText(t.text, lw - fs * 0.6);
      t.lh = t.lines.length * fs * 1.25 + fs * 0.5;
      if (t.lh > ch - r * 2 - 20) ok = false;
    }
    if (ok || fs <= 12) break;
    fs *= 0.93;
  }
  pop();

  targets.forEach((t, i) => {
    const cell = { x: fx + (i % cols) * cw, y: L.fieldTop + Math.floor(i / cols) * ch };
    t.r = r; t.fs = fs; t.lw = lw;
    const halfW = Math.max(r, lw / 2) + 2;
    t.minX = cell.x + halfW; t.maxX = cell.x + cw - halfW;
    if (t.minX > t.maxX) t.minX = t.maxX = cell.x + cw / 2;
    t.minY = cell.y + r + 6; t.maxY = cell.y + ch - r - 10 - t.lh;
    if (t.minY > t.maxY) { const m = (t.minY + t.maxY) / 2; t.minY = t.maxY = m; }
    if (reset) {
      t.x = random(t.minX, t.maxX);
      t.y = random(t.minY, t.maxY);
      const sp = minDim() * 0.01 * (0.1 + qi * 0.012);   // 緩慢移動
      const a = random(TWO_PI);
      t.vx = Math.cos(a) * sp; t.vy = Math.sin(a) * sp;
    } else {
      t.x = constrain(t.x, t.minX, t.maxX);
      t.y = constrain(t.y, t.minY, t.maxY);
    }
  });
}

// ---------------- 遊戲更新 ----------------
function updateGame() {
  const dt = Math.min(3, deltaTime / 16.67);
  if (state === 'play') {
    const left = TIME_LIMIT - (millis() - qStart) / 1000;
    const sec = Math.ceil(left);
    if (left <= 5 && sec !== lastTick && sec > 0) { lastTick = sec; tone(880, 0.05, 'square', 0.05); }
    if (left <= 0) { resolve(null); return; }
    for (const t of targets) {
      t.x += t.vx * dt; t.y += t.vy * dt;
      if (t.x < t.minX) { t.x = t.minX; t.vx = Math.abs(t.vx); }
      if (t.x > t.maxX) { t.x = t.maxX; t.vx = -Math.abs(t.vx); }
      if (t.y < t.minY) { t.y = t.minY; t.vy = Math.abs(t.vy); }
      if (t.y > t.maxY) { t.y = t.maxY; t.vy = -Math.abs(t.vy); }
    }
  }
  for (const t of targets) t.pop = Math.max(0, t.pop - 0.06 * dt);
  if (state === 'feedback' && fb.correct && millis() - fb.t > 2000) nextQuestion();
}

function shoot(x, y) {
  shots++;
  holes.push({ x, y });
  flashes.push({ x, y, t: millis() });
  sndShot();
  for (const t of targets) {
    const onRing = dist(x, y, t.x, t.y) <= t.r * 1.1;
    const lx = t.x - t.lw / 2, ly = t.y + t.r + 6;
    const onLabel = x >= lx && x <= lx + t.lw && y >= ly && y <= ly + t.lh;
    if (onRing || onLabel) { hits++; resolve(t); return; }
  }
  burst(x, y, 6, [148, 163, 184], 2);
}

function resolve(t) {
  const q = quiz[qi];
  const correct = !!(t && t.isCorrect);
  const left = Math.max(0, TIME_LIMIT - (millis() - qStart) / 1000);
  fb = { correct, timeout: !t, target: t, t: millis(), left };
  state = 'feedback';
  results.push({ q: q.q, correct, chosen: t ? t.text : '（逾時未作答）', answer: q.correctText, exp: q.exp });

  if (correct) {
    score += SCORE_EACH; correctCount++;
    t.pop = 1;
    burst(t.x, t.y, 40, [34, 197, 94], 6);
    burst(t.x, t.y, 20, [253, 224, 71], 5);
    floaters.push({ x: t.x, y: t.y - t.r, txt: `+${SCORE_EACH}`, c: [253, 224, 71], t: millis() });
    tone(660, 0.12, 'triangle', 0.15);
    setTimeout(() => tone(990, 0.2, 'triangle', 0.15), 110);
  } else {
    shake = 12;
    if (t) { t.pop = 1; burst(t.x, t.y, 30, [239, 68, 68], 5); }
    tone(220, 0.18, 'sawtooth', 0.12);
    setTimeout(() => tone(150, 0.3, 'sawtooth', 0.12), 150);
  }
}

function nextQuestion() {
  qi++;
  if (qi >= quiz.length) endGame(); else loadQuestion();
}

function endGame() {
  state = 'end';
  endTime = millis();
  endScroll = 0;
  finishStamp = new Date().toLocaleString('zh-TW', { hour12: false });
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.14), i * 130));
  if (score >= quiz.length * SCORE_EACH * 0.8) {
    for (let i = 0; i < 120; i++) {
      particles.push({ x: random(width), y: random(-height * 0.3, 0), vx: random(-1, 1), vy: random(1, 4),
        life: random(90, 160), max: 160, c: [random(120, 255), random(120, 255), random(60, 255)], s: random(5, 9), g: 0.03 });
    }
  }
  uploadScore();
}

// ---------------- 成績上傳 ----------------
// 成績上傳：隨機錯開、失敗自動重試（後端以紀錄ID去除重複，不會重複記分）
async function uploadScore() {
  if (!SCRIPT_URL) { upload = 'none'; return; }
  const token = attemptId;
  if (upload === 'sending' && uploadToken === token) return;
  uploadToken = token;
  const set = v => { if (uploadToken === token) upload = v; };
  set('sending');
  history = null;
  const payload = JSON.stringify({
    id: attemptId, cls: student.cls, seat: student.seat, name: student.name,
    score, correct: correctCount, total: quiz.length, full: quiz.length * SCORE_EACH,
    seconds: Math.round((endTime - startTime) / 1000),
    wrong: results.map((r, i) => (r.correct ? null : `${i + 1}.${r.q.slice(0, 15)}`)).filter(Boolean).join('；'),
  });
  await sleep(Math.random() * 1500);
  for (let i = 0; i < 5; i++) {
    if (i > 0) await sleep(1500 * i + Math.random() * 2500);
    try {
      const d = await fetchJSON(SCRIPT_URL, { method: 'POST', body: payload }, 20000);
      if (d && d.ok) {
        if (uploadToken === token && d.count) history = { count: d.count, best: d.best };
        set('ok');
        return;
      }
    } catch (e) { /* 重試 */ }
  }
  // 最後手段：部分瀏覽器讀不到回應，改用 no-cors 送出
  try { await fetch(SCRIPT_URL, { method: 'POST', mode: 'no-cors', body: payload }); set('maybe'); }
  catch (e) { set('fail'); }
}

// ---------------- 遊戲繪製 ----------------
function drawGame() {
  push();
  if (shake > 0) {
    translate(random(-shake, shake), random(-shake, shake));
    shake *= 0.85; if (shake < 0.5) shake = 0;
  }
  drawQuestion();
  for (const t of targets) drawTarget(t);
  drawHoles();
  drawFloaters();
  pop();
  drawHUD();
  if (state === 'feedback') drawFeedback();
}

function drawHUD() {
  const h = L.hud, fs = L.hudFs;
  noStroke();
  fill(15, 23, 42, 240);
  rect(0, 0, width, h);
  const left = state === 'play' ? Math.max(0, TIME_LIMIT - (millis() - qStart) / 1000) : fb.left;
  const ratio = left / TIME_LIMIT;
  const c = ratio > 0.5 ? lerpColor(color('#facc15'), color('#22c55e'), (ratio - 0.5) * 2)
                        : lerpColor(color('#ef4444'), color('#facc15'), ratio * 2);
  fill(c);
  rect(0, h - 6, width * ratio, 6);

  textStyle(BOLD);
  textSize(fs);
  fill(255);
  textAlign(LEFT, CENTER);
  text(`第${qi + 1}/${quiz.length}題`, 10, h / 2 - 2);
  fill(c);
  textAlign(CENTER, CENTER);
  text(`${Math.ceil(left)}秒`, width / 2, h / 2 - 2);
  fill('#fde047');
  textAlign(RIGHT, CENTER);
  text(`${score}分`, width - 10, h / 2 - 2);
  textStyle(NORMAL);
}

function drawQuestion() {
  noStroke();
  fill(30, 41, 59, 240);
  rect(L.qx, L.qy, L.qw, L.qh, 12);
  fill(255);
  textStyle(BOLD);
  textSize(L.qFont);
  textAlign(LEFT, TOP);
  L.qLines.forEach((ln, i) => text(ln, L.qx + L.qFont * 0.5, L.qy + L.qFont * 0.4 + i * L.qFont * 1.3));
  textStyle(NORMAL);
}

function drawTarget(t) {
  const inFb = state === 'feedback';
  push();
  let alpha = 1;
  if (inFb && !t.isCorrect && t !== fb.target) alpha = 0.3;
  if (inFb && fb.correct && t !== fb.target) alpha = 0.3;
  drawingContext.globalAlpha = alpha;
  const s = 1 + 0.25 * t.pop;

  if (inFb && t.isCorrect) {
    const p = 0.5 + 0.5 * Math.sin(millis() * 0.012);
    noFill(); stroke(34, 197, 94); strokeWeight(4 + 3 * p);
    circle(t.x, t.y, (t.r * 2 + 14 + 8 * p) * s);
  } else if (inFb && t === fb.target) {
    noFill(); stroke(239, 68, 68); strokeWeight(5);
    circle(t.x, t.y, t.r * 2 * s + 12);
  }

  push();
  translate(t.x, t.y);
  scale(s);
  noStroke();
  fill(0, 90);
  circle(3, 5, t.r * 2);
  const cols = ['#dc2626', '#f8fafc', '#dc2626', '#f8fafc', '#dc2626'];
  for (let i = 0; i < 5; i++) { fill(cols[i]); circle(0, 0, t.r * 2 * (1 - i * 0.18)); }
  fill(255);
  stroke(20, 20, 20, 200);
  strokeWeight(Math.max(2, t.r * 0.08));
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  textSize(t.r * 0.6);
  text(t.letter, 0, t.r * 0.02);
  if (inFb && t === fb.target && !fb.correct) {
    stroke(255); strokeWeight(t.r * 0.14);
    line(-t.r * 0.5, -t.r * 0.5, t.r * 0.5, t.r * 0.5);
    line(t.r * 0.5, -t.r * 0.5, -t.r * 0.5, t.r * 0.5);
  }
  pop();

  const lx = t.x - t.lw / 2, ly = t.y + t.r + 6;
  stroke(inFb && t.isCorrect ? '#22c55e' : (inFb && t === fb.target ? '#ef4444' : '#64748b'));
  strokeWeight(3);
  fill(30, 41, 59, 245);
  rect(lx, ly, t.lw, t.lh, 10);
  noStroke();
  fill(255);
  textStyle(BOLD);
  textSize(t.fs);
  textAlign(CENTER, TOP);
  t.lines.forEach((ln, i) => text(ln, t.x, ly + t.fs * 0.25 + i * t.fs * 1.25));
  pop();
  drawingContext.globalAlpha = 1;
}

function drawHoles() {
  const hr = Math.max(8, minDim() * 0.014);
  noStroke();
  for (const h of holes) {
    fill(255, 255, 255, 60); circle(h.x, h.y, hr * 1.6);
    fill(20); circle(h.x, h.y, hr);
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i], a = (millis() - f.t) / 180;
    if (a > 1) { flashes.splice(i, 1); continue; }
    fill(255, 230, 120, 255 * (1 - a));
    circle(f.x, f.y, hr * (2 + a * 4));
  }
}

function drawFloaters() {
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i], a = (millis() - f.t) / 1200;
    if (a > 1) { floaters.splice(i, 1); continue; }
    fill(f.c[0], f.c[1], f.c[2], 255 * (1 - a));
    stroke(0, 180 * (1 - a));
    strokeWeight(5);
    textSize(Math.min(constrain(minDim() * 0.07, 28, 54) * FONT_SCALE * 0.6, width * 0.25));
    text(f.txt, f.x, f.y - a * 60);
  }
  noStroke();
  textStyle(NORMAL);
}

function drawFeedback() {
  const q = quiz[qi];
  const w = width * 0.96, x = (width - w) / 2;
  let fs = constrain(minDim() * 0.042, 16, 26) * FONT_SCALE;
  let lines, ts, h;
  push();
  for (let k = 0; k < 60; k++) {
    ts = Math.min(fs * 1.3, (w - fs * 1.2) / 6.5);
    textSize(fs);
    lines = [];
    if (!fb.correct) wrapText('正解：' + q.correctText, w - fs * 1.2).forEach(s => lines.push({ s, c: '#4ade80', b: true }));
    if (q.exp) wrapText('說明：' + q.exp, w - fs * 1.2).forEach(s => lines.push({ s, c: '#e2e8f0', b: false }));
    h = ts * 1.5 + lines.length * fs * 1.35 + (fb.correct ? fs * 0.6 : fs * 2.2);
    if (h <= height * 0.8 || fs <= 12) break;
    fs *= 0.93;
  }
  const y = height - h - 8;
  noStroke();
  fill(0, 130);
  rect(0, 0, width, height);
  fill(15, 23, 42, 248);
  stroke(fb.correct ? '#22c55e' : '#ef4444');
  strokeWeight(4);
  rect(x, y, w, h, 16);

  noStroke();
  textAlign(LEFT, TOP);
  textStyle(BOLD);
  textSize(ts);
  fill(fb.correct ? '#4ade80' : '#f87171');
  text(fb.correct ? `命中！ +${SCORE_EACH}` : (fb.timeout ? '時間到！' : '沒射中正解！'), x + fs * 0.6, y + ts * 0.3);
  textSize(fs);
  lines.forEach((ln, i) => {
    textStyle(ln.b ? BOLD : NORMAL);
    fill(ln.c);
    text(ln.s, x + fs * 0.6, y + ts * 1.5 + i * fs * 1.35);
  });
  if (!fb.correct && millis() - fb.t > 700) {
    textStyle(BOLD);
    textAlign(CENTER, BOTTOM);
    fill(253, 224, 71, 155 + 100 * Math.sin(millis() * 0.008));
    text('點擊繼續 ▶', width / 2, y + h - fs * 0.4);
  }
  pop();
}

// ---------------- 結果畫面 ----------------
function uploadText() {
  return {
    none: ['未設定雲端，請截圖繳交', '#94a3b8'],
    sending: ['成績上傳中，請稍候…', '#fde047'],
    ok: [history ? `✓ 已上傳・第 ${history.count} 次練習・最高 ${history.best} 分` : '✓ 成績已上傳', '#4ade80'],
    maybe: ['成績已送出，建議截圖備查', '#a3e635'],
    fail: ['✗ 上傳失敗，請重新上傳或截圖', '#f87171'],
  }[upload] || ['', '#fff'];
}

function drawEnd() {
  const w = width * 0.94, x = (width - w) / 2, cx = width / 2;
  const full = quiz.length * SCORE_EACH;
  const secs = Math.round((endTime - startTime) / 1000);
  const acc = shots ? Math.round(hits / shots * 100) : 0;
  const grade = score === full ? '滿分神射手！' : score >= full * 0.8 ? '優秀射手！'
              : score >= full * 0.6 ? '合格，再加油！' : '需要再複習喔！';
  const [upTxt, upCol] = uploadText();

  // 版面計算：字放大，放不下時縮小
  let fs = Math.min(constrain(minDim() * 0.036, 14, 22) * FONT_SCALE, width / 11);
  let H;
  for (let k = 0; k < 60; k++) {
    textSize(fs);
    H = {
      who: wrapText(`${student.cls}班 ${student.seat}號 ${student.name}`, w),
      stat: wrapText(`答對 ${correctCount}/${quiz.length} 題・命中率 ${acc}%・用時 ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, w),
      stamp: wrapText(finishStamp, w),
      up: wrapText(upTxt, w),
    };
    H.score = Math.min(fs * 2.4, width * 0.9 / 4.5);
    H.h = fs * 1.5 + H.who.length * fs * 1.3 + H.score * 1.2 + fs * 1.4
        + (H.stat.length + H.stamp.length + H.up.length) * fs * 1.3 + fs * 0.6;
    if (H.h <= height * 0.55 || fs <= 12) break;
    fs *= 0.93;
  }

  let y = 10;
  noStroke();
  textAlign(CENTER, TOP);
  textStyle(BOLD);
  fill('#fde047'); textSize(fs * 1.2); text('測驗結果', cx, y); y += fs * 1.5;
  fill(255); textSize(fs);
  H.who.forEach(s => { text(s, cx, y); y += fs * 1.3; });
  fill(score === full ? '#fde047' : '#38bdf8'); textSize(H.score);
  text(`${score}/${full}`, cx, y); y += H.score * 1.2;
  fill('#f1f5f9'); textSize(fs); text(grade, cx, y); y += fs * 1.4;
  textStyle(NORMAL); fill('#cbd5e1');
  H.stat.forEach(s => { text(s, cx, y); y += fs * 1.3; });
  fill('#94a3b8');
  H.stamp.forEach(s => { text(s, cx, y); y += fs * 1.3; });
  textStyle(BOLD); fill(upCol);
  H.up.forEach(s => { text(s, cx, y); y += fs * 1.3; });
  y += fs * 0.6;

  // 作答明細（可捲動）
  const bh = Math.min(fs * 2, height * 0.09);
  const listTop = y, listBot = height - bh - 18;
  const rf = Math.max(12, fs * 0.85), pad = rf * 0.6;
  textSize(rf);
  const rows = results.map((r, i) => {
    const lines = [];
    textStyle(BOLD);
    wrapText(`${r.correct ? '✓' : '✗'} 第${i + 1}題 ${r.q}`, w - pad * 2).forEach(s => lines.push({ s, c: r.correct ? '#4ade80' : '#f87171', b: true }));
    textStyle(NORMAL);
    if (!r.correct) {
      wrapText('你的答案：' + r.chosen, w - pad * 2).forEach(s => lines.push({ s, c: '#fca5a5', b: false }));
      wrapText('正解：' + r.answer, w - pad * 2).forEach(s => lines.push({ s, c: '#86efac', b: false }));
      if (r.exp) wrapText('說明：' + r.exp, w - pad * 2).forEach(s => lines.push({ s, c: '#cbd5e1', b: false }));
    }
    return { lines, h: lines.length * rf * 1.35 + pad * 1.2, ok: r.correct };
  });
  const contentH = rows.reduce((a, r) => a + r.h + 8, 0);
  endMaxScroll = Math.max(0, contentH - (listBot - listTop));
  endScroll = constrain(endScroll, 0, endMaxScroll);

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(x, listTop, w, Math.max(0, listBot - listTop));
  drawingContext.clip();
  let ry = listTop - endScroll;
  textAlign(LEFT, TOP);
  for (const r of rows) {
    if (ry + r.h > listTop && ry < listBot) {
      noStroke();
      fill(r.ok ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.14)');
      rect(x, ry, w, r.h, 10);
      r.lines.forEach((ln, i) => {
        textStyle(ln.b ? BOLD : NORMAL);
        fill(ln.c);
        text(ln.s, x + pad, ry + pad * 0.6 + i * rf * 1.35);
      });
    }
    ry += r.h + 8;
  }
  drawingContext.restore();
  textStyle(NORMAL);

  if (endMaxScroll > 0) {
    fill('#94a3b8'); textAlign(CENTER, BOTTOM); textSize(Math.max(12, rf * 0.6));
    text('↕ 上下滑動看明細', cx, listBot + 14);
  }

  const gap = 10;
  if (upload === 'fail') {
    const bw = (w - gap) / 2;
    button('重新上傳', x, height - bh - 6, bw, bh, uploadScore, { bg: '#2563eb', size: bh * 0.42 });
    button('再挑戰', x + bw + gap, height - bh - 6, bw, bh, backToStart, { size: bh * 0.42 });
  } else {
    const bw = Math.min(w, fs * 7);
    button('再挑戰一次', cx - bw / 2, height - bh - 6, bw, bh, backToStart, { size: bh * 0.42 });
  }
}

function backToStart() {
  state = 'start';
  particles = [];
  layoutAll();
}

// ---------------- 粒子 / 準星 ----------------
function burst(x, y, n, c, sp) {
  for (let i = 0; i < n; i++) {
    const a = random(TWO_PI), v = random(0.5, 1) * sp;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: random(25, 45), max: 45, c, s: random(3, 7), g: 0.15 });
  }
}

function updateAndDrawParticles() {
  const dt = Math.min(3, deltaTime / 16.67);
  noStroke();
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt;
    if (p.life <= 0 || p.y > height + 20) { particles.splice(i, 1); continue; }
    fill(p.c[0], p.c[1], p.c[2], 255 * Math.min(1, p.life / 20));
    circle(p.x, p.y, p.s);
  }
}

function drawCrosshair() {
  const usingMouse = lastMouseMove > lastTouch + 600 && millis() - lastMouseMove < 4000;
  if ((state === 'play' || state === 'feedback') && usingMouse) {
    noCursor();
    const r = 18;
    push();
    translate(mouseX, mouseY);
    noFill();
    stroke(0, 160); strokeWeight(5); circle(0, 0, r * 2);
    stroke('#22d3ee'); strokeWeight(2); circle(0, 0, r * 2);
    line(-r - 8, 0, -6, 0); line(6, 0, r + 8, 0);
    line(0, -r - 8, 0, -6); line(0, 6, 0, r + 8);
    noStroke(); fill('#ef4444'); circle(0, 0, 4);
    pop();
  } else {
    cursor(ARROW);
  }
}

// ---------------- 輸入處理（滑鼠 + 觸控）----------------
function onCanvas(e) { return !e || !e.target || e.target === cnv.elt; }

function handlePress(x, y) {
  const now = millis();
  if (now - lastPress < 300) return;
  lastPress = now;
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { initAudio(); b.cb(); return; }
  }
  if (state === 'play') shoot(x, y);
  else if (state === 'feedback') { if (!fb.correct && now - fb.t > 700) nextQuestion(); }
  else if (state === 'end') dragY = y;
}

function mousePressed(e) {
  if (!onCanvas(e)) return;
  handlePress(mouseX, mouseY);
  return false;
}

function touchStarted(e) {
  if (!onCanvas(e)) return;
  lastTouch = millis();
  const p = touches && touches.length ? touches[0] : { x: mouseX, y: mouseY };
  handlePress(p.x, p.y);
  return false;
}

function dragTo(y) {
  if (state === 'end' && dragY !== null) {
    endScroll = constrain(endScroll + (dragY - y), 0, endMaxScroll);
    dragY = y;
  }
}

function mouseDragged(e) { if (!onCanvas(e)) return; dragTo(mouseY); return false; }
function touchMoved(e) {
  if (!onCanvas(e)) return;
  const p = touches && touches.length ? touches[0] : { y: mouseY };
  dragTo(p.y);
  return false;
}
function mouseReleased() { dragY = null; }
function touchEnded(e) { dragY = null; if (!onCanvas(e)) return; return false; }
function mouseMoved() { lastMouseMove = millis(); }
function mouseWheel(e) {
  if (state === 'end') { endScroll = constrain(endScroll + e.delta, 0, endMaxScroll); return false; }
}

// ---------------- UI 工具 ----------------
function button(label, x, y, w, h, cb, opt = {}) {
  const hover = mouseX > x && mouseX < x + w && mouseY > y && mouseY < y + h;
  push();
  noStroke();
  fill(0, 90);
  rect(x + 2, y + 4, w, h, h / 2);
  fill(opt.bg || (hover ? '#22c55e' : '#16a34a'));
  rect(x, y, w, h, h / 2);
  fill(255);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(opt.size || h * 0.42);
  text(label, x + w / 2, y + h / 2);
  pop();
  buttons.push({ x, y, w, h, cb });
}

// 中文逐字換行，英數字詞保持完整（需先設定 textSize）
function wrapText(str, maxW) {
  const tokens = String(str).match(/[A-Za-z0-9.()%:/]+|[\s\S]/g) || [];
  const lines = [];
  let line = '';
  for (const tk of tokens) {
    const test = line + tk;
    if (textWidth(test) > maxW && line.length > 0) {
      lines.push(line.trimEnd());
      line = tk.trim() ? tk : '';
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

// ---------------- 音效（Web Audio 即時合成）----------------
function initAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    const len = Math.floor(actx.sampleRate * 0.12);
    noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  if (actx.state === 'suspended') actx.resume();
}

function tone(freq, dur, type = 'square', vol = 0.1) {
  if (!actx || !soundOn) return;
  const t = actx.currentTime;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(actx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function sndShot() {
  if (!actx || !soundOn || !noiseBuf) return;
  const src = actx.createBufferSource(), g = actx.createGain();
  src.buffer = noiseBuf;
  g.gain.value = 0.35;
  src.connect(g); g.connect(actx.destination);
  src.start();
  tone(110, 0.08, 'sine', 0.2);
}