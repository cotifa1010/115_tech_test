/* =========================================================
   生活科技 雷射切割挑戰（p5.js 單檔版・校園闖關視角）
   - 題庫：Google 試算表「題庫」分頁（未設定時使用下方內建題庫）
   - 成績：自動上傳到同一份試算表，每班一個分頁、依座號排序
   - 手機觸控 / 電腦滑鼠皆可操作；音效即時合成，不需外部檔案
   ========================================================= */

// ================== 老師設定區 ==================
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyNzUy-BABGFJA3ULVx4PSGNviFpreyhuqQRZhZ1iSuDj271kiSZgNjHO0_nEWhDSOjGQ/exec'; // 貼上 Apps Script「網頁應用程式」網址（/exec 結尾）；留空＝只用內建題庫、不上傳
const QUESTION_COUNT = 12; // 每次測驗題數（題庫較多時隨機抽題）
const SCORE_EACH = 10; // 每題分數
const TIME_LIMIT = 20; // 每題秒數
const LONG_OPTION_CHARS = 8; // 選項超過幾個字算「長選項」
const LONG_OPTION_EXTRA = 10; // 有長選項的題目，多給幾秒
const SCHOOL_NAME = '國立台南二中高級中學'; // 校門口招牌文字
const FONT_SCALE = 2; // 字體倍率：1＝原始大小，數字越大字越大（放不下時自動縮）
// ===============================================

// 內建題庫（雲端載入失敗時的備用）：q 題目、a 正確答案、w 錯誤選項(1~3個)、exp 解說
const LOCAL_BANK = [
  {
    q: '依「科技問題解決歷程」，動手製作之前的第一步應該是？',
    a: '界定問題、蒐集資料',
    w: ['製作原型', '測試與修正', '發表與分享'],
    exp: '先釐清需求與限制條件，後續設計才有方向。',
  },
  {
    q: '工程圖的「三視圖」通常包含哪三個視圖？',
    a: '前視、俯視、右側視圖',
    w: ['前視、後視、底視圖', '立體、剖面、局部圖', '俯視、仰視、左側視圖'],
    exp: '三視圖以前視、俯視、右側視圖表達物體的長、寬、高。',
  },
  {
    q: '主動齒輪 20 齒帶動從動齒輪 40 齒，從動輪轉速是主動輪的幾倍？',
    a: '1/2 倍',
    w: ['2 倍', '1 倍', '4 倍'],
    exp: '轉速與齒數成反比：20 ÷ 40 = 1/2。',
  },
  {
    q: '哪一種機構可將「旋轉運動」轉換成「往復直線運動」？',
    a: '凸輪機構',
    w: ['皮帶與皮帶輪', '正齒輪組', '鏈條與鏈輪'],
    exp: '凸輪旋轉時推動從動件做往復運動。',
  },
  {
    q: '支點位於施力點與抗力點之間的「第一類槓桿」是哪一個？',
    a: '剪刀',
    w: ['開瓶器', '鑷子', '筷子'],
    exp: '開瓶器為第二類，鑷子與筷子為第三類槓桿。',
  },
  {
    q: '哪一種基本形狀受力後最不容易變形？',
    a: '三角形',
    w: ['正方形', '長方形', '平行四邊形'],
    exp: '三角形三邊固定時形狀唯一，最穩定。',
  },
  {
    q: '使用線鋸鋸切木材時，鋸齒方向應如何安裝？',
    a: '鋸齒朝下（朝握把）',
    w: ['鋸齒朝上（朝外）', '方向不影響切削', '每鋸一次換方向'],
    exp: '鋸齒朝握把，拉回時切削，鋸條不易斷。',
  },
  {
    q: '操作雷射切割機時，下列做法何者正確？',
    a: '全程在旁看顧',
    w: ['可以切割 PVC', '開始後可離開', '打開上蓋觀察'],
    exp: '雷射可能起火須全程看顧；PVC 會產生有毒氯氣。',
  },
  { q: '校園 3D 列印最常用、以玉米澱粉製成的線材是？', a: 'PLA', w: ['ABS', 'PVC', '尼龍'], exp: 'PLA 列印溫度低、氣味小、可生物分解。' },
  { q: '電壓 6V、電阻 3Ω，依歐姆定律電流為多少？', a: '2 A', w: ['18 A', '0.5 A', '9 A'], exp: 'I = V ÷ R = 6 ÷ 3 = 2 A。' },
  {
    q: '暫時不使用的電烙鐵應該怎麼處理？',
    a: '放回烙鐵架',
    w: ['平放在桌面', '立刻收進工具箱', '用手確認溫度'],
    exp: '烙鐵頭可達 300°C 以上，須放回烙鐵架。',
  },
  {
    q: 'Arduino 感應燈中，超音波感測器屬於控制系統的哪部分？',
    a: '輸入',
    w: ['處理', '輸出', '電源'],
    exp: '感測器把環境訊號送進控制器，屬於輸入。',
  },
];

const LETTERS = ['A', 'B', 'C', 'D'];

// ---------- 狀態 ----------
let state = 'start'; // start | walk | play | cutting | feedback | finale | end
let bank = null,
  bankReady = false,
  bankSource = '題庫載入中…';
let quiz = [],
  qi = 0,
  score = 0,
  correctCount = 0,
  shots = 0,
  hits = 0;
let targets = [],
  particles = [],
  holes = [],
  floaters = [],
  flashes = [];
let results = [],
  qStart = 0,
  fb = null,
  lastTick = -1;
let student = { cls: '', seat: 0, name: '' },
  inputs = [];
let warnMsg = '',
  warnT = -9999;
let startTime = 0,
  endTime = 0,
  finishStamp = '',
  attemptId = '';
let upload = ''; // none | sending | ok | maybe | fail
let history = null;
let token = '', // 開放碼驗證通過後拿到的作答憑證（交成績時要用）
  starting = false;
let uploadToken = '',
  bankFailed = false; // 上傳成功後：{ count: 第幾次練習, best: 最高分 }
let lastPress = 0,
  lastMouseMove = -9999,
  lastTouch = -9999;
let soundOn = true,
  actx = null,
  noiseBuf = null;
let endScroll = 0,
  endMaxScroll = 0,
  dragY = null,
  shake = 0;
let cnv,
  L = {},
  buttons = [];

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
  textFont('sans-serif');
  buildWorld(); // 不可填多個字型名稱，否則 p5 會讓字級設定失效

  const ph = ['班級（例：101）', '座號（例：5）', '姓名'];
  if (SCRIPT_URL) {
    ph.push('開放碼（老師公布）');
  }
  inputs = ph.map((p, i) => {
    const el = createInput('');
    el.attribute('placeholder', p);
    el.attribute('maxlength', i === 1 ? '2' : '12');
    if (i === 1) {
      el.attribute('inputmode', 'numeric');
    }
    el.style('border', '3px solid #38bdf8');
    el.style('border-radius', '14px');
    el.style('background', '#0f172a');
    el.style('color', '#ffffff');
    el.style('text-align', 'center');
    el.style('outline', 'none');
    el.style('box-sizing', 'border-box');
    el.style('padding', '0 10px');
    el.elt.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        startGame();
      }
    });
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
  L.cx = width / 2;
  L.cy = height * 0.5;
  L.f = minDim() * 0.95;
  layoutStart();
  inputs.forEach((el) => (state === 'start' ? el.show() : el.hide()));
  if ((state === 'play' || state === 'cutting' || state === 'feedback') && quiz.length) {
    placeTargets(false);
  }
}

// ---------------- 題庫載入 ----------------
function validQ(q) {
  return q && q.q && q.a && Array.isArray(q.w) && q.w.length >= 1;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function fetchJSON(url, opt, ms) {
  return Promise.race([
    fetch(url, opt).then((r) => r.json()),
    sleep(ms).then(() => {
      throw new Error('timeout');
    }),
  ]);
}

// 題庫載入：先隨機等待以錯開全班同時連線，失敗自動重試；不再改用內建題庫
function loadBank() {
  if (!SCRIPT_URL) {
    bank = LOCAL_BANK;
    bankSource = `內建題庫（${bank.length} 題）`;
  } else {
    bankSource = '雲端題庫・輸入開放碼後開始';
  }
  bankReady = true;
  bankFailed = false;
}

// =========================================================
function draw() {
  buttons = [];
  updateCamera();
  if (state === 'start' || state === 'end') {
    drawScene(state === 'start' ? 110 : 175);
  }
  if (state === 'start') {
    drawStart();
  } else if (state === 'walk' || state === 'play' || state === 'cutting' || state === 'feedback' || state === 'finale') {
    updateGame();
    drawGame();
  } else if (state === 'end') {
    drawEnd();
  }
  updateAndDrawParticles();
  drawCrosshair();
}

// ---------------- 開始畫面 ----------------
function startRules() {
  const n = bank ? Math.min(QUESTION_COUNT, bank.length) : QUESTION_COUNT;
  return [`共 ${n} 題，每題 ${SCORE_EACH} 分`, `每題限時 ${TIME_LIMIT} 秒（選項較長加 ${LONG_OPTION_EXTRA} 秒）`, '雷射切下正確答案！'];
}

function computeStart(b) {
  const S = { b };
  S.t = Math.min(b * 1.8, (width * 0.94) / 10);
  push();
  textSize(b);
  S.rules = startRules().flatMap((r) => wrapText(r, width * 0.92));
  pop();
  let y = 0;
  S.titleY = y;
  y += S.t * 1.4;
  S.srcY = y;
  y += b * 0.7 * 1.6;
  S.rulesY = y;
  y += S.rules.length * b * 1.35 + b * 0.4;
  S.inW = Math.min(width * 0.88, b * 12);
  S.inH = b * 2.1;
  S.inY = [];
  for (let i = 0; i < inputs.length; i++) {
    S.inY.push(y);
    y += S.inH + b * 0.4;
  }
  S.warnY = y;
  y += b * 1.4;
  S.btnH = b * 2.1;
  S.btnY = y;
  y += S.btnH + b * 0.5;
  S.sndH = b * 1.6;
  S.sndY = y;
  y += S.sndH;
  S.total = y;
  return S;
}

function layoutStart() {
  let b = Math.min(constrain(minDim() * 0.036, 14, 22) * FONT_SCALE, (width * 0.92) / 10);
  let S = computeStart(b);
  while (S.total > height * 0.96 && b > 12) {
    b *= 0.93;
    S = computeStart(b);
  }
  S.oy = Math.max(6, (height - S.total) / 2);
  L.S = S;
  inputs.forEach((el, i) => {
    el.size(S.inW, S.inH);
    el.style('font-size', Math.round(b) + 'px');
    el.position((width - S.inW) / 2, S.oy + S.inY[i]);
  });
}

function drawStart() {
  const S = L.S,
    cx = width / 2,
    oy = S.oy;
  noStroke();
  textAlign(CENTER, TOP);
  textStyle(BOLD);
  fill('#fde047');
  textSize(S.t);
  text('生活科技 雷射切割挑戰', cx, oy + S.titleY);

  textStyle(NORMAL);
  textSize(S.b * 0.7);
  fill(bankFailed ? '#f87171' : bankReady ? '#7dd3fc' : '#94a3b8');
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
  button(starting ? '連線中…' : '開始切割', cx - bw / 2, oy + S.btnY, bw, S.btnH, startGame, {
    size: S.b * 1.05,
    bg: starting ? '#475569' : null,
  });
  const sw = Math.min(width * 0.6, S.b * 6);
  button(
    soundOn ? '音效：開' : '音效：關',
    cx - sw / 2,
    oy + S.sndY,
    sw,
    S.sndH,
    () => {
      soundOn = !soundOn;
    },
    { bg: '#334155', size: S.b * 0.7 },
  );
}

function warn(msg) {
  warnMsg = msg;
  warnT = millis();
}

// 向雲端索取題目（需要班級＋開放碼）
async function fetchQuestions(cls, accessCode) {
  const url = `${SCRIPT_URL}?cls=${encodeURIComponent(cls)}&code=${encodeURIComponent(accessCode)}&n=${QUESTION_COUNT}`;
  await sleep(Math.random() * 1200); // 錯開全班同時連線
  for (let i = 0; i < 4; i++) {
    if (i > 0) {
      await sleep(1000 * i + Math.random() * 1500);
    }
    try {
      const d = await fetchJSON(url, {}, 12000);
      if (d && (d.ok || d.error === 'code' || d.error === 'empty')) {
        return d;
      }
    } catch (e) {
      /* 重試 */
    }
  }
  return { ok: false, error: 'net' };
}

async function startGame() {
  if (!bankReady || starting) {
    return;
  }
  const cls = inputs[0].value().trim();
  const seatStr = inputs[1].value().trim();
  const name = inputs[2].value().trim();
  if (!cls) {
    return warn('請輸入班級');
  }
  if (!/^\d{1,2}$/.test(seatStr) || parseInt(seatStr, 10) < 1) {
    return warn('座號請輸入數字');
  }
  if (!name) {
    return warn('請輸入姓名');
  }
  initAudio();
  let pool = bank;
  if (SCRIPT_URL) {
    const accessCode = inputs[3].value().trim();
    if (!accessCode) {
      return warn('請輸入老師公布的開放碼');
    }
    starting = true;
    const d = await fetchQuestions(cls, accessCode);
    starting = false;
    if (!d.ok) {
      return warn(d.error === 'code' ? '班級或開放碼不正確' : d.error === 'empty' ? '題庫沒有可用的題目' : '連線失敗，請再按一次');
    }
    token = d.token;
    pool = d.questions.filter(validQ);
  }
  student = { cls, seat: parseInt(seatStr, 10), name };
  inputs.forEach((el) => {
    el.elt.blur();
    el.hide();
  });
  enableGyro();

  const picked = shuffle(pool).slice(0, Math.min(QUESTION_COUNT, pool.length));
  quiz = picked.map((q) => {
    const options = shuffle([
      { text: String(q.a), isCorrect: true },
      ...q.w.slice(0, 3).map((t) => ({ text: String(t), isCorrect: false })),
    ]);
    const longest = Math.max(...options.map((o) => Array.from(o.text.replace(/\s/g, '')).length));
    const extra = longest > LONG_OPTION_CHARS ? LONG_OPTION_EXTRA : 0;
    return { q: String(q.q), exp: String(q.exp || ''), correctText: String(q.a), options, extra, limit: TIME_LIMIT + extra };
  });
  qi = 0;
  score = 0;
  correctCount = 0;
  shots = 0;
  hits = 0;
  results = [];
  upload = '';
  particles = [];
  floaters = [];
  attemptId = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  startTime = millis();
  player.s = 0;
  lastArea = '';
  banner = null;
  startWalk(0);
}

// ================= 3D 校園場景（校門 → 教學大樓大廳 → 穿堂 → 藝能大樓 → 樓梯 → 3F 生活科技教室）=================
// 世界座標（單位：公分）：x 向東、y 向上、z 向北；地面 y = 0，眼睛高 160
const CAM = { yaw: 0, pitch: 0, x: 0, y: 160, z: 0, lookYaw: 0, lookPitch: 0, shift: 0, heading: 0, pathPitch: 0, glance: 0 };
const BOARD_Z = 900; // 答案板與眼睛的距離
const EYE = 160;
const WALK_SPEED = 520; // 每秒走幾公分
const ACRYLIC = [
  [56, 189, 248],
  [244, 114, 182],
  [251, 191, 36],
  [163, 230, 53],
];
let gyro = { on: false, base: null, a: 0, b: 0 };
let cutting = null,
  beam = null,
  scorches = [];
let player = { s: 0 },
  walk = null,
  banner = null,
  lastArea = '',
  finaleT = 0;
let WORLD = [],
  ZONE = 'out';

// ---------- 行走路線 ----------
// [x, 地板高度, z, 這段可否停下出題]
const ROUTE_PTS = [
  [0, 0, -900, 1], // 校門外
  [0, 0, 3350, 1], // 教學大樓大廳（正面是「教官室 →」門牌），右轉
  [2750, 0, 3350, 0], // 穿過穿堂，進入藝能大樓 1F，左轉
  [2750, 0, 3900, 0], // 樓梯 1F → 2F（折返式）
  [2750, 175, 4250, 0],
  [2750, 175, 4420, 0],
  [3050, 175, 4420, 0],
  [3050, 175, 4250, 0],
  [3050, 350, 3900, 0],
  [3050, 350, 3800, 0], // 2F 平台
  [2750, 350, 3800, 0],
  [2750, 350, 3900, 0], // 樓梯 2F → 3F
  [2750, 525, 4250, 0],
  [2750, 525, 4420, 0],
  [3050, 525, 4420, 0],
  [3050, 525, 4250, 0],
  [3050, 700, 3900, 0],
  [3050, 700, 3800, 1], // 3F，往東走進走廊
  [4800, 700, 3800, 1], // 左轉進生活科技教室
  [4800, 700, 5000, 0], // 最後一題的位置
  [4800, 700, 5290, 0], // 終點：黑板前
];
let SEG = [],
  PATH_LEN = 0;
function buildPath() {
  SEG = [];
  PATH_LEN = 0;
  for (let i = 0; i < ROUTE_PTS.length - 1; i++) {
    const a = ROUTE_PTS[i],
      b = ROUTE_PTS[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    SEG.push({ a, b, s0: PATH_LEN, len, stop: !!a[3] && i < ROUTE_PTS.length - 2 });
    PATH_LEN += len;
  }
}
function posAt(s) {
  s = constrain(s, 0, PATH_LEN);
  for (const g of SEG) {
    if (s <= g.s0 + g.len || g === SEG[SEG.length - 1]) {
      const u = g.len ? (s - g.s0) / g.len : 0;
      return { x: lerp(g.a[0], g.b[0], u), y: lerp(g.a[1], g.b[1], u), z: lerp(g.a[2], g.b[2], u) };
    }
  }
  return { x: 0, y: 0, z: 0 };
}
const S_FIRST = 900; // 第 1 題：校門口
function sOfPoint(i) {
  return SEG[i] ? SEG[i].s0 : PATH_LEN;
}
// 出題位置：平均分佈在「可停下」的路段（不會停在樓梯上）
function stationS(i) {
  const n = quiz.length || QUESTION_COUNT;
  const sLast = sOfPoint(ROUTE_PTS.length - 2);
  const parts = SEG.filter((g) => g.stop)
    .map((g) => [Math.max(g.s0, S_FIRST), Math.min(g.s0 + g.len, sLast)])
    .filter((p) => p[1] > p[0]);
  const total = parts.reduce((a, p) => a + p[1] - p[0], 0);
  let want = n > 1 ? (total * i) / (n - 1) : 0;
  for (const p of parts) {
    if (want <= p[1] - p[0] + 0.01) {
      return p[0] + want;
    }
    want -= p[1] - p[0];
  }
  return sLast;
}

// ---------- 場景建構工具 ----------
function rgbOf(h) {
  if (Array.isArray(h)) {
    return h;
  }
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function P(pts, col, bias = 0, n = null) {
  const c = [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length);
  const r = Math.max(...pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])));
  WORLD.push({ t: 'poly', pts, col: rgbOf(col), bias, n, c, r, zone: ZONE });
}
function floorGrid(x0, x1, y, z0, z1, col, col2, sx, sz, bias = 0) {
  let ix = 0;
  for (let x = x0; x < x1; x += sx, ix++) {
    let iz = 0;
    for (let z = z0; z < z1; z += sz, iz++) {
      const xx = Math.min(x1, x + sx),
        zz = Math.min(z1, z + sz);
      P(
        [
          [x, y, z],
          [xx, y, z],
          [xx, y, zz],
          [x, y, zz],
        ],
        col2 && (ix + iz) % 2 ? col2 : col,
        bias,
      );
    }
  }
}
function minusHole(a0, a1, y0, y1, hole) {
  if (!hole) {
    return [[a0, a1, y0, y1]];
  }
  const [h0, h1, hy0, hy1] = hole,
    r = [];
  if (h0 > a0) {
    r.push([a0, h0, y0, y1]);
  }
  if (h1 < a1) {
    r.push([h1, a1, y0, y1]);
  }
  if (hy1 < y1) {
    r.push([h0, h1, hy1, y1]);
  }
  if (hy0 > y0) {
    r.push([h0, h1, y0, hy0]);
  }
  return r;
}
// 牆面（x 固定，沿 z 延伸）；hole = [z0, z1, y0, y1]
function wallX(x, z0, z1, y0, y1, col, hole = null, stp = 300, bias = 0) {
  for (const [a0, a1, b0, b1] of minusHole(z0, z1, y0, y1, hole)) {
    for (let a = a0; a < a1; a += stp) {
      const aa = Math.min(a1, a + stp);
      P(
        [
          [x, b0, a],
          [x, b0, aa],
          [x, b1, aa],
          [x, b1, a],
        ],
        col,
        bias,
      );
    }
  }
}
// 牆面（z 固定，沿 x 延伸）；hole = [x0, x1, y0, y1]
function wallZ(z, x0, x1, y0, y1, col, hole = null, stp = 300, bias = 0) {
  for (const [a0, a1, b0, b1] of minusHole(x0, x1, y0, y1, hole)) {
    for (let a = a0; a < a1; a += stp) {
      const aa = Math.min(a1, a + stp);
      P(
        [
          [a, b0, z],
          [aa, b0, z],
          [aa, b1, z],
          [a, b1, z],
        ],
        col,
        bias,
      );
    }
  }
}
function cube(x0, y0, z0, x1, y1, z1, col) {
  const c = rgbOf(col),
    sh = (k) => c.map((v) => Math.round(v * k));
  P(
    [
      [x0, y1, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    sh(1.0),
    0,
    [0, 1, 0],
  );
  P(
    [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ],
    sh(0.5),
    0,
    [0, -1, 0],
  );
  P(
    [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y1, z0],
      [x0, y1, z0],
    ],
    sh(0.86),
    0,
    [0, 0, -1],
  );
  P(
    [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    sh(0.7),
    0,
    [0, 0, 1],
  );
  P(
    [
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
      [x0, y1, z0],
    ],
    sh(0.74),
    0,
    [-1, 0, 0],
  );
  P(
    [
      [x1, y0, z0],
      [x1, y0, z1],
      [x1, y1, z1],
      [x1, y1, z0],
    ],
    sh(0.78),
    0,
    [1, 0, 0],
  );
}
function circ(x, y, z, r, col, bias = 0) {
  WORLD.push({ t: 'circ', p: [x, y, z], r, col: rgbOf(col), bias, zone: ZONE });
}
// 地上的黃色工作區框線
function zoneLines(x0, z0, x1, z1, y) {
  const w = 6,
    c = '#facc15';
  P(
    [
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z0 + w],
      [x0, y, z0 + w],
    ],
    c,
    -4,
  );
  P(
    [
      [x0, y, z1 - w],
      [x1, y, z1 - w],
      [x1, y, z1],
      [x0, y, z1],
    ],
    c,
    -4,
  );
  P(
    [
      [x0, y, z0],
      [x0 + w, y, z0],
      [x0 + w, y, z1],
      [x0, y, z1],
    ],
    c,
    -4,
  );
  P(
    [
      [x1 - w, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x1 - w, y, z1],
    ],
    c,
    -4,
  );
}

// ---------- 貼在牆上的平面圖（門牌、標示牌、黑板）----------
// facing：圖面朝向哪個方向（觀看者站在那一側）
function decal(cx, cy, cz, facing, w, h, draw, bias = -40) {
  const N = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] }[facing];
  const R = { '+x': [0, 0, 1], '-x': [0, 0, -1], '+z': [-1, 0, 0], '-z': [1, 0, 0] }[facing];
  const c = [cx + N[0] * 1.5, cy, cz + N[2] * 1.5];
  const pt = (u, v) => [c[0] + R[0] * u, c[1] + v, c[2] + R[2] * u];
  WORLD.push({
    t: 'decal',
    pts: [pt(-w / 2, h / 2), pt(w / 2, h / 2), pt(w / 2, -h / 2), pt(-w / 2, -h / 2)],
    n: N,
    c,
    w,
    h,
    draw,
    bias,
    zone: ZONE,
    img: null,
  });
}
function decalImage(o) {
  if (!o.img) {
    const k = Math.min(2.2, 1600 / Math.max(o.w, o.h));
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(o.w * k);
    cv.height = Math.ceil(o.h * k);
    const g = cv.getContext('2d');
    g.scale(k, k);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    o.draw(g, o.w, o.h);
    o.img = cv;
    o.k = k;
  }
  return o.img;
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function fitFont(g, label, maxW, size, weight = 'bold') {
  let fs = size;
  g.font = `${weight} ${fs}px sans-serif`;
  while (g.measureText(label).width > maxW && fs > 3) {
    fs *= 0.92;
    g.font = `${weight} ${fs}px sans-serif`;
  }
  return fs;
}
// 門牌：金色外框＋深色底＋白色粗體字
function plateArt(label, bg = '#1f3a5f', fg = '#ffffff', border = '#c9a227') {
  return (g, W, H) => {
    g.fillStyle = border;
    rr(g, 0, 0, W, H, H * 0.16);
    g.fill();
    g.fillStyle = bg;
    rr(g, H * 0.09, H * 0.09, W - H * 0.18, H * 0.82, H * 0.1);
    g.fill();
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fitFont(g, label, W - H * 0.5, H * 0.52);
    g.fillText(label, W / 2, H * 0.54);
  };
}
// 工作區標示牌：圖示＋名稱
function signArt(name, band, icon) {
  return (g, W, H) => {
    g.fillStyle = '#ffffff';
    rr(g, 0, 0, W, H, 8);
    g.fill();
    g.fillStyle = band;
    rr(g, 0, 0, W, H * 0.16, 8);
    g.fill();
    g.fillRect(0, H * 0.08, W, H * 0.08);
    g.strokeStyle = band;
    g.lineWidth = 3;
    rr(g, 1.5, 1.5, W - 3, H - 3, 8);
    g.stroke();
    g.save();
    g.translate(W * 0.15, H * 0.2);
    icon(g, W * 0.7, H * 0.52);
    g.restore();
    g.fillStyle = '#111827';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fitFont(g, name, W * 0.9, H * 0.17);
    g.fillText(name, W / 2, H * 0.86);
  };
}
// ---- 小圖示（在 0~w, 0~h 的範圍內作畫）----
function iconScrollSaw(g, w, h) {
  g.fillStyle = '#1e3a8a';
  g.fillRect(w * 0.15, h * 0.62, w * 0.7, h * 0.12);
  g.fillRect(w * 0.25, h * 0.74, w * 0.5, h * 0.22);
  g.strokeStyle = '#2563eb';
  g.lineWidth = w * 0.07;
  g.beginPath();
  g.moveTo(w * 0.62, h * 0.6);
  g.lineTo(w * 0.85, h * 0.6);
  g.lineTo(w * 0.85, h * 0.05);
  g.lineTo(w * 0.4, h * 0.05);
  g.lineTo(w * 0.4, h * 0.2);
  g.stroke();
  g.strokeStyle = '#6b7280';
  g.lineWidth = w * 0.02;
  g.beginPath();
  g.moveTo(w * 0.4, h * 0.2);
  g.lineTo(w * 0.4, h * 0.66);
  g.stroke();
  g.fillStyle = '#d4a373';
  g.beginPath();
  g.moveTo(w * 0.05, h * 0.62);
  g.lineTo(w * 0.36, h * 0.62);
  g.quadraticCurveTo(w * 0.3, h * 0.5, w * 0.36, h * 0.44);
  g.lineTo(w * 0.05, h * 0.44);
  g.closePath();
  g.fill();
}
function iconDrill(g, w, h) {
  g.fillStyle = '#374151';
  g.fillRect(w * 0.15, h * 0.88, w * 0.6, h * 0.1);
  g.fillStyle = '#9ca3af';
  g.fillRect(w * 0.2, h * 0.1, w * 0.1, h * 0.8);
  g.fillStyle = '#dc2626';
  rr(g, w * 0.18, h * 0.02, w * 0.55, h * 0.26, 6);
  g.fill();
  g.fillStyle = '#d1d5db';
  g.fillRect(w * 0.52, h * 0.28, w * 0.1, h * 0.12);
  g.strokeStyle = '#6b7280';
  g.lineWidth = w * 0.025;
  g.beginPath();
  g.moveTo(w * 0.57, h * 0.4);
  g.lineTo(w * 0.57, h * 0.6);
  g.stroke();
  g.fillStyle = '#6b7280';
  g.fillRect(w * 0.32, h * 0.66, w * 0.5, h * 0.07);
  g.strokeStyle = '#f59e0b';
  g.lineWidth = w * 0.03;
  g.beginPath();
  g.arc(w * 0.57, h * 0.5, w * 0.16, -0.4, 1.6);
  g.stroke();
  g.beginPath();
  g.moveTo(w * 0.62, h * 0.66);
  g.lineTo(w * 0.52, h * 0.64);
  g.lineTo(w * 0.58, h * 0.56);
  g.stroke();
}
function iconSolder(g, w, h) {
  g.fillStyle = '#15803d';
  rr(g, w * 0.05, h * 0.6, w * 0.6, h * 0.34, 4);
  g.fill();
  g.fillStyle = '#fde68a';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(w * (0.12 + i * 0.11), h * 0.77, w * 0.025, 0, Math.PI * 2);
    g.fill();
  }
  g.save();
  g.translate(w * 0.62, h * 0.5);
  g.rotate(-0.7);
  g.fillStyle = '#f59e0b';
  rr(g, 0, -h * 0.07, w * 0.42, h * 0.14, 6);
  g.fill();
  g.fillStyle = '#9ca3af';
  g.fillRect(-w * 0.2, -h * 0.03, w * 0.2, h * 0.06);
  g.fillStyle = '#ef4444';
  g.beginPath();
  g.moveTo(-w * 0.2, -h * 0.03);
  g.lineTo(-w * 0.28, 0);
  g.lineTo(-w * 0.2, h * 0.03);
  g.fill();
  g.restore();
  g.strokeStyle = '#9ca3af';
  g.lineWidth = w * 0.02;
  g.beginPath();
  g.moveTo(w * 0.42, h * 0.55);
  g.bezierCurveTo(w * 0.35, h * 0.4, w * 0.5, h * 0.3, w * 0.42, h * 0.12);
  g.stroke();
}
function iconLaser(g, w, h) {
  g.fillStyle = '#2b2f36';
  rr(g, w * 0.05, h * 0.42, w * 0.9, h * 0.5, 6);
  g.fill();
  g.fillStyle = 'rgba(249,115,22,0.85)';
  g.beginPath();
  g.moveTo(w * 0.08, h * 0.42);
  g.lineTo(w * 0.92, h * 0.42);
  g.lineTo(w * 0.85, h * 0.08);
  g.lineTo(w * 0.15, h * 0.08);
  g.closePath();
  g.fill();
  g.strokeStyle = '#ef4444';
  g.lineWidth = w * 0.03;
  g.beginPath();
  g.moveTo(w * 0.5, h * 0.12);
  g.lineTo(w * 0.5, h * 0.55);
  g.stroke();
  g.strokeStyle = '#fde047';
  g.lineWidth = w * 0.02;
  g.beginPath();
  g.moveTo(w * 0.28, h * 0.6);
  g.lineTo(w * 0.36, h * 0.54);
  g.lineTo(w * 0.44, h * 0.6);
  g.lineTo(w * 0.5, h * 0.56);
  g.stroke();
  g.fillStyle = '#ef4444';
  g.beginPath();
  g.arc(w * 0.82, h * 0.78, w * 0.04, 0, Math.PI * 2);
  g.fill();
}
function icon3DP(g, w, h) {
  g.strokeStyle = '#111827';
  g.lineWidth = w * 0.05;
  g.strokeRect(w * 0.12, h * 0.05, w * 0.76, h * 0.9);
  g.fillStyle = '#374151';
  g.fillRect(w * 0.12, h * 0.3, w * 0.76, h * 0.06);
  g.fillStyle = '#f59e0b';
  g.beginPath();
  g.moveTo(w * 0.42, h * 0.36);
  g.lineTo(w * 0.58, h * 0.36);
  g.lineTo(w * 0.5, h * 0.48);
  g.fill();
  const cols = ['#22c55e', '#16a34a', '#22c55e', '#16a34a'];
  for (let i = 0; i < 4; i++) {
    g.fillStyle = cols[i];
    g.fillRect(w * (0.3 + i * 0.03), h * (0.82 - i * 0.07), w * (0.4 - i * 0.06), h * 0.07);
  }
  g.fillStyle = '#9ca3af';
  g.fillRect(w * 0.18, h * 0.88, w * 0.64, h * 0.04);
}
function iconGoggles(g, w, h) {
  g.fillStyle = '#38bdf8';
  rr(g, w * 0.08, h * 0.3, w * 0.38, h * 0.4, h * 0.18);
  g.fill();
  rr(g, w * 0.54, h * 0.3, w * 0.38, h * 0.4, h * 0.18);
  g.fill();
  g.strokeStyle = '#1e3a8a';
  g.lineWidth = w * 0.04;
  rr(g, w * 0.08, h * 0.3, w * 0.38, h * 0.4, h * 0.18);
  g.stroke();
  rr(g, w * 0.54, h * 0.3, w * 0.38, h * 0.4, h * 0.18);
  g.stroke();
  g.beginPath();
  g.moveTo(w * 0.46, h * 0.45);
  g.lineTo(w * 0.54, h * 0.45);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fillRect(w * 0.14, h * 0.36, w * 0.08, h * 0.08);
  g.fillRect(w * 0.6, h * 0.36, w * 0.08, h * 0.08);
}
// 洞洞板＋手工具（手工線鋸、鐵鎚、尖嘴鉗、直尺）
function pegboardArt(g, W, H) {
  g.fillStyle = '#d6b98c';
  rr(g, 0, 0, W, H, 6);
  g.fill();
  g.fillStyle = '#a8865a';
  for (let x = 12; x < W; x += 16) {
    for (let y = 30; y < H; y += 16) {
      g.beginPath();
      g.arc(x, y, 2, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillStyle = '#7c2d12';
  rr(g, 0, 0, W, 24, 6);
  g.fill();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitFont(g, '手工具區', W * 0.8, 17);
  g.fillText('手工具區', W / 2, 13);
  // 手工線鋸（紅色 C 形鋸弓）
  g.strokeStyle = '#dc2626';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(25, 120);
  g.lineTo(25, 45);
  g.lineTo(125, 45);
  g.lineTo(125, 120);
  g.stroke();
  g.strokeStyle = '#9ca3af';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(25, 118);
  g.lineTo(125, 118);
  g.stroke();
  g.fillStyle = '#a16207';
  rr(g, 118, 118, 14, 45, 5);
  g.fill();
  g.fillStyle = '#7c2d12';
  g.font = 'bold 12px sans-serif';
  g.fillText('手工線鋸', 75, 85);
  // 鐵鎚
  g.fillStyle = '#a16207';
  rr(g, 168, 60, 9, 95, 4);
  g.fill();
  g.fillStyle = '#4b5563';
  rr(g, 152, 45, 42, 18, 3);
  g.fill();
  // 尖嘴鉗
  g.strokeStyle = '#2563eb';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(215, 150);
  g.lineTo(228, 95);
  g.moveTo(245, 150);
  g.lineTo(232, 95);
  g.stroke();
  g.strokeStyle = '#6b7280';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(228, 95);
  g.lineTo(230, 50);
  g.moveTo(232, 95);
  g.lineTo(230, 50);
  g.stroke();
  // 直尺
  g.fillStyle = '#facc15';
  g.fillRect(265, 40, 18, 125);
  g.strokeStyle = '#111827';
  g.lineWidth = 1;
  for (let y = 45; y < 165; y += 8) {
    g.beginPath();
    g.moveTo(265, y);
    g.lineTo(y % 16 ? 271 : 276, y);
    g.stroke();
  }
}
// 黑板：小小的粉筆字＋趣味小插圖（歡呼的小人拿著「學分」小旗）
function chalkStar(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      rad = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  g.closePath();
  g.stroke();
}
function chalkboardArt(g, W, H) {
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.fillRect(W * 0.05, H * 0.15, W * 0.3, H * 0.2);
  g.fillRect(W * 0.55, H * 0.6, W * 0.25, H * 0.15);
  g.fillStyle = 'rgba(248,250,252,0.92)';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.save();
  g.textAlign = 'center';
  g.translate(W * 0.5, H * 0.2);
  g.rotate(-0.04);
  g.font = 'bold 15px sans-serif';
  g.fillText('我拿到學分了~~耶', 0, 0);
  g.strokeStyle = 'rgba(253,230,138,0.9)';
  g.lineWidth = 1.6;
  g.beginPath();
  for (let x = -62; x <= 62; x += 5) {
    g.lineTo(x, 13 + Math.sin(x * 0.35) * 2);
  }
  g.stroke();
  g.restore();
  // 小人
  const cx = W * 0.49,
    cy = H * 0.47;
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(cx, cy, 15, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(cx - 5, cy - 2, 3, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
  g.beginPath();
  g.arc(cx + 5, cy - 2, 3, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
  g.beginPath();
  g.arc(cx, cy + 3, 7, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
  g.fillStyle = 'rgba(244,114,182,0.75)';
  g.beginPath();
  g.arc(cx - 9, cy + 4, 2.5, 0, Math.PI * 2);
  g.arc(cx + 9, cy + 4, 2.5, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(cx, cy + 15);
  g.lineTo(cx, cy + 42);
  g.moveTo(cx, cy + 22);
  g.lineTo(cx - 18, cy + 2);
  g.moveTo(cx, cy + 22);
  g.lineTo(cx + 18, cy + 4);
  g.moveTo(cx, cy + 42);
  g.lineTo(cx - 10, cy + 60);
  g.moveTo(cx, cy + 42);
  g.lineTo(cx + 10, cy + 60);
  g.stroke();
  // 小旗「學分 +2」
  g.beginPath();
  g.moveTo(cx + 18, cy + 4);
  g.lineTo(cx + 22, cy - 30);
  g.stroke();
  g.fillStyle = 'rgba(253,224,71,0.9)';
  g.beginPath();
  g.moveTo(cx + 22, cy - 30);
  g.lineTo(cx + 58, cy - 24);
  g.lineTo(cx + 21, cy - 14);
  g.closePath();
  g.fill();
  g.fillStyle = '#2f5d50';
  g.font = 'bold 8px sans-serif';
  g.fillText('學分+2', cx + 24, cy - 22);
  // 星星與彩帶
  g.strokeStyle = 'rgba(253,224,71,0.9)';
  g.lineWidth = 1.6;
  chalkStar(g, cx - 34, cy - 22, 7);
  chalkStar(g, cx + 50, cy + 18, 5);
  chalkStar(g, cx - 26, cy + 30, 4);
  g.strokeStyle = 'rgba(125,211,252,0.85)';
  g.beginPath();
  g.moveTo(cx - 55, cy - 5);
  g.bezierCurveTo(cx - 48, cy - 15, cx - 44, cy + 5, cx - 38, cy - 4);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillRect(W * 0.08, H * 0.86, 22, 4);
}

function buildWorld() {
  buildPath();
  WORLD = [];
  // ======== 戶外 ========
  ZONE = 'out';
  [
    [-4200, 3000, 0.9],
    [-3300, 3250, 1.1],
    [-2400, 2950, 0.8],
    [2600, 3400, 1.0],
    [3500, 3150, 1.2],
    [4400, 3350, 0.9],
  ].forEach(([x, y, k]) => circ(x, y, 16000, 650 * k, '#ffffff'));
  // 地面（草地 → 人行道 → 道路 → 標線，依序疊上）
  floorGrid(-6000, 7200, -1, -2000, 9000, '#5aa64a', '#54a044', 1300, 1300, 1e6);
  floorGrid(-450, 450, 0, -1500, 3000, '#cfc7b5', '#c6bea9', 450, 300, 5e5);
  floorGrid(-300, 300, 1, -1500, 2900, '#8d929a', '#878c94', 300, 300, 4e5);
  floorGrid(800, 2600, 1, 3200, 3500, '#d1d5db', '#c4c9d1', 300, 300, 4e5);
  for (let z = -1400; z < 2600; z += 400) {
    P(
      [
        [-12, 2, z],
        [12, 2, z],
        [12, 2, z + 200],
        [-12, 2, z + 200],
      ],
      '#f1f1f1',
      3e5,
    );
  }
  // 校門
  cube(-540, 0, 560, -380, 340, 650, '#b9b2a6');
  cube(380, 0, 560, 540, 340, 650, '#b9b2a6');
  cube(-560, 340, 570, 560, 420, 640, '#7b5638');
  decal(0, 380, 570, '-z', 700, 64, plateArt(SCHOOL_NAME, '#5b3a22', '#fff7e0', '#d4a373'));
  cube(-1900, 0, 590, -540, 170, 615, '#c8c0b2');
  cube(540, 0, 590, 1900, 170, 615, '#c8c0b2');
  for (let x = -1800; x < -560; x += 160) {
    cube(x, 170, 595, x + 20, 260, 610, '#4b5563');
  }
  for (let x = 600; x < 1880; x += 160) {
    cube(x, 170, 595, x + 20, 260, 610, '#4b5563');
  }
  // 警衛室
  cube(-1150, 0, 750, -720, 270, 1050, '#ddd5c6');
  cube(-1180, 270, 730, -690, 300, 1070, '#8b5e3c');
  P(
    [
      [-719, 110, 800],
      [-719, 110, 1000],
      [-719, 220, 1000],
      [-719, 220, 800],
    ],
    '#8fc3ea',
    -5,
  );
  decal(-935, 235, 750, '-z', 160, 42, plateArt('警衛室', '#374151'));
  // 行道樹
  for (let z = 1000; z <= 2600; z += 400) {
    for (const x of [-640, 640]) {
      cube(x - 18, 0, z - 18, x + 18, 230, z + 18, '#7a5230');
      circ(x, 330, z, 175, '#3f8f3a');
      circ(x + (x < 0 ? 40 : -40), 390, z - 30, 120, '#52a648', -3);
    }
  }
  // 升旗台
  cube(-1000, 0, 1650, -700, 40, 1950, '#d6d0c4');
  cube(-858, 40, 1792, -842, 900, 1808, '#9ca3af');
  P(
    [
      [-842, 760, 1800],
      [-642, 760, 1800],
      [-642, 880, 1800],
      [-842, 880, 1800],
    ],
    '#d63c3c',
    -5,
  );
  // 教學大樓（正面 z = 3000，東側牆 x = 800 有通往穿堂的出口）
  wallZ(3000, -1900, 800, 0, 1150, '#e9dcc4', [-170, 170, 0, 260]);
  wallX(800, 3000, 3800, 0, 1150, '#e2d3b8', [3250, 3450, 0, 270]);
  wallX(-1900, 3000, 3800, 0, 1150, '#e2d3b8');
  for (const y of [420, 730]) {
    for (let x = -1750; x < 700; x += 300) {
      if (y < 500 && x > -400 && x < 300) {
        continue;
      }
      P(
        [
          [x, y, 2998],
          [x + 190, y, 2998],
          [x + 190, y + 150, 2998],
          [x, y + 150, 2998],
        ],
        '#6fa3d6',
        -10,
      );
    }
  }
  decal(0, 340, 3000, '-z', 380, 80, plateArt('教學大樓', '#1f5135', '#ffffff', '#d1d5db'));
  cube(-420, 0, 2860, 420, 14, 3000, '#bdb6aa');
  // 穿堂（有屋頂的走廊）
  cube(800, 300, 3190, 2600, 320, 3510, '#94a3b8');
  for (let x = 900; x < 2600; x += 450) {
    cube(x, 0, 3190, x + 22, 300, 3212, '#cbd5e1');
    cube(x, 0, 3488, x + 22, 300, 3510, '#cbd5e1');
  }
  // 藝能大樓外觀（正面 x = 2600 朝西）
  wallX(2600, 2700, 4700, 0, 1450, '#f0e2c8', [3250, 3450, 0, 270]);
  wallZ(2700, 2600, 5500, 0, 1450, '#e3d3b6', null, 400);
  for (const y of [430, 780, 1130]) {
    for (let z = 2800; z < 4600; z += 280) {
      if (y < 500 && z > 3150 && z < 3500) {
        continue;
      }
      P(
        [
          [2598, y, z],
          [2598, y, z + 180],
          [2598, y + 150, z + 180],
          [2598, y + 150, z],
        ],
        '#6fa3d6',
        -10,
      );
    }
  }
  decal(2600, 340, 3350, '-x', 380, 78, plateArt('藝能大樓', '#7c2d12', '#fff7e0', '#d4a373'));
  // 穿堂屋頂下的吊牌（屋頂會擋住大樓上方的招牌，所以在穿堂裡再掛兩塊）
  for (const [hx, label] of [
    [1500, '藝能大樓'],
    [2420, '藝能大樓'],
  ]) {
    cube(hx - 3, 265, 3270, hx + 3, 300, 3276, '#475569');
    cube(hx - 3, 265, 3424, hx + 3, 300, 3430, '#475569');
    cube(hx, 200, 3250, hx + 6, 270, 3450, '#d4a373');
    decal(hx, 235, 3350, '-x', 190, 60, plateArt(label, '#7c2d12', '#fff7e0', '#d4a373'), -10);
  }

  // ======== 室內：教學大樓大廳 ========
  ZONE = 'in';
  floorGrid(-800, 800, 0, 3000, 3800, '#ddd7c9', '#cbc3b2', 200, 200);
  floorGrid(-800, 800, 400, 3000, 3800, '#f4f1ea', null, 400, 400);
  wallX(-799, 3000, 3800, 0, 400, '#eee5d4');
  wallZ(3001, -800, 800, 0, 400, '#ede4d3', [-170, 170, 0, 260]);
  wallZ(3800, -800, 800, 0, 400, '#ede4d3');
  // 正面門牌：教官室 →
  decal(0, 300, 3800, '-z', 300, 70, plateArt('教官室 →'));
  // 右側：教官室的門
  P(
    [
      [799, 0, 3560],
      [799, 0, 3740],
      [799, 225, 3740],
      [799, 225, 3560],
    ],
    '#7b4a2a',
    -6,
  );
  P(
    [
      [798, 140, 3590],
      [798, 140, 3650],
      [798, 200, 3650],
      [798, 200, 3590],
    ],
    '#cde7f7',
    -9,
  );
  decal(800, 265, 3650, '-x', 190, 52, plateArt('教官室'));
  // 公布欄與獎盃櫃
  P(
    [
      [-600, 120, 3799],
      [-200, 120, 3799],
      [-200, 280, 3799],
      [-600, 280, 3799],
    ],
    '#8a5a36',
    -8,
  );
  [
    [-580, '#fde68a'],
    [-480, '#bfdbfe'],
    [-380, '#fecaca'],
    [-290, '#bbf7d0'],
  ].forEach(([x, c]) =>
    P(
      [
        [x, 150, 3797],
        [x + 80, 150, 3797],
        [x + 80, 250, 3797],
        [x, 250, 3797],
      ],
      c,
      -12,
    ),
  );
  cube(-795, 0, 3150, -690, 230, 3650, '#6b4a2f');
  for (let z = 3200; z < 3800; z += 400) {
    P(
      [
        [-150, 399, z],
        [150, 399, z],
        [150, 399, z + 60],
        [-150, 399, z + 60],
      ],
      '#ffffff',
      -5,
    );
  }

  // ======== 室內：藝能大樓 1F 大廳 ========
  floorGrid(2600, 3200, 0, 3000, 4600, '#ddd7c9', '#cbc3b2', 200, 200);
  cube(2600, 330, 3000, 3200, 350, 3700, '#e7e2d8');
  wallZ(3000, 2600, 3200, 0, 330, '#eee5d4');
  wallX(3200, 3000, 3700, 0, 330, '#eee5d4');
  // 學生作品展示
  cube(3080, 0, 3100, 3190, 90, 3220, '#e5e7eb');
  cube(3110, 90, 3130, 3160, 140, 3190, '#f97316');
  cube(3080, 0, 3480, 3190, 90, 3600, '#e5e7eb');
  cube(3115, 90, 3510, 3155, 160, 3570, '#3b82f6');
  decal(3200, 220, 3350, '-x', 220, 70, plateArt('學生作品展', '#065f46'));

  // ======== 室內：樓梯間（折返式：1F → 2F → 3F）========
  wallX(2600, 3700, 4600, 0, 1050, '#ece4d4');
  wallX(3200, 3700, 4600, 0, 1050, '#ece4d4', [3720, 3880, 700, 925]);
  wallZ(4600, 2600, 3200, 0, 1050, '#ece4d4');
  wallZ(3700, 2600, 3200, 350, 1050, '#ece4d4');
  floorGrid(2600, 3200, 1050, 3700, 4600, '#f5f3ee', null, 600, 450);
  cube(2895, 0, 3900, 2905, 1050, 4250, '#d6cfc0'); // 兩段樓梯中間的隔牆
  const flight = (x0, x1, y0, upNorth) => {
    for (let i = 0; i < 10; i++) {
      const top = y0 + (i + 1) * 17.5;
      const za = upNorth ? 3900 + i * 35 : 4250 - (i + 1) * 35;
      const bottom = y0 === 0 && upNorth ? 0 : top - 28;
      cube(x0, bottom, za, x1, top, za + 35, i % 2 ? '#c9c2b4' : '#d6cfc0');
    }
  };
  flight(2610, 2890, 0, true);
  cube(2600, 155, 4250, 3200, 175, 4600, '#cfc8b9');
  flight(2910, 3190, 175, false);
  cube(2600, 330, 3700, 3200, 350, 3900, '#cfc8b9');
  flight(2610, 2890, 350, true);
  cube(2600, 505, 4250, 3200, 525, 4600, '#cfc8b9');
  flight(2910, 3190, 525, false);
  cube(2600, 680, 3700, 3200, 700, 3900, '#cfc8b9');
  // 扶手
  for (const y0 of [0, 350]) {
    P(
      [
        [2612, y0 + 95, 3900],
        [2612, y0 + 270, 4250],
        [2612, y0 + 282, 4250],
        [2612, y0 + 107, 3900],
      ],
      '#64748b',
      -4,
    );
    P(
      [
        [3188, y0 + 270, 4250],
        [3188, y0 + 445, 3900],
        [3188, y0 + 457, 3900],
        [3188, y0 + 282, 4250],
      ],
      '#64748b',
      -4,
    );
  }
  // 窗戶、樓層牌、2F 美術教室
  for (const y of [230, 580, 930]) {
    P(
      [
        [2750, y, 4599],
        [3050, y, 4599],
        [3050, y + 90, 4599],
        [2750, y + 90, 4599],
      ],
      '#a8d1f0',
      -6,
    );
  }
  decal(2750, 560, 3700, '+z', 150, 74, plateArt('2F'));
  P(
    [
      [2960, 350, 3701],
      [3150, 350, 3701],
      [3150, 565, 3701],
      [2960, 565, 3701],
    ],
    '#9b6b43',
    -6,
  );
  decal(3055, 600, 3700, '+z', 200, 46, plateArt('美術教室', '#1f3a5f'));
  decal(2750, 910, 3700, '+z', 150, 74, plateArt('3F'));
  decal(3020, 910, 3700, '+z', 280, 58, plateArt('← 生活科技教室', '#7c2d12'));
  for (let z = 3800; z < 4600; z += 400) {
    P(
      [
        [2850, 1049, z],
        [2950, 1049, z],
        [2950, 1049, z + 80],
        [2850, 1049, z + 80],
      ],
      '#ffffff',
      -5,
    );
  }

  // ======== 室內：3F 走廊（沿 x 方向）========
  const F3 = 700;
  floorGrid(3200, 5000, F3, 3650, 3950, '#ddd7ca', '#c7bfae', 225, 150);
  floorGrid(3200, 5000, F3 + 300, 3650, 3950, '#f5f3ee', null, 450, 300);
  wallX(3200, 3650, 3700, F3, F3 + 300, '#eee6d6');
  wallX(3200, 3900, 3950, F3, F3 + 300, '#eee6d6');
  wallZ(3650, 3200, 5000, F3, F3 + 300, '#eee6d6');
  wallZ(3950, 3200, 5000, F3, F3 + 300, '#eee6d6', [4700, 4900, F3, F3 + 225]);
  wallX(5000, 3650, 3950, F3, F3 + 300, '#eee6d6');
  wallZ(3651, 3200, 5000, F3, F3 + 90, '#9fb7c9', null, 300, -3);
  wallZ(3949, 3200, 5000, F3, F3 + 90, '#9fb7c9', [4700, 4900, F3, F3 + 225], 300, -3);
  for (let x = 3350; x < 4950; x += 380) {
    P(
      [
        [x, F3 + 140, 3652],
        [x + 260, F3 + 140, 3652],
        [x + 260, F3 + 260, 3652],
        [x, F3 + 260, 3652],
      ],
      '#a8d1f0',
      -6,
    );
  }
  for (let x = 3300; x < 5000; x += 450) {
    P(
      [
        [x, F3 + 299, 3770],
        [x + 120, F3 + 299, 3770],
        [x + 120, F3 + 299, 3830],
        [x, F3 + 299, 3830],
      ],
      '#ffffff',
      -5,
    );
  }
  for (const [x0, label] of [
    [3500, '301'],
    [4050, '302'],
  ]) {
    P(
      [
        [x0, F3, 3949],
        [x0 + 170, F3, 3949],
        [x0 + 170, F3 + 215, 3949],
        [x0, F3 + 215, 3949],
      ],
      '#9b6b43',
      -6,
    );
    P(
      [
        [x0 + 130, F3 + 120, 3947],
        [x0 + 155, F3 + 120, 3947],
        [x0 + 155, F3 + 128, 3947],
        [x0 + 130, F3 + 128, 3947],
      ],
      '#e5e7eb',
      -9,
    );
    decal(x0, F3 + 255, 3910, '-x', 70, 38, plateArt(label, '#ffffff', '#1f2937', '#9ca3af'), -10);
  }
  decal(4800, F3 + 262, 3950, '-z', 260, 56, plateArt('生活科技教室'));
  decal(4700, F3 + 255, 3895, '-x', 110, 40, plateArt('生活科技', '#1f3a5f'), -10);

  // ======== 室內：生活科技教室 ========
  floorGrid(4200, 5400, F3, 3950, 5600, '#c9a875', '#bf9d69', 1200, 160);
  floorGrid(4200, 5400, F3 + 350, 3950, 5600, '#f6f4ef', null, 600, 420);
  wallZ(3951, 4200, 5400, F3, F3 + 350, '#f1ece2', [4700, 4900, F3, F3 + 225]);
  wallZ(5600, 4200, 5400, F3, F3 + 350, '#f1ece2');
  wallX(4200, 3950, 5600, F3, F3 + 350, '#f1ece2');
  wallX(5400, 3950, 5600, F3, F3 + 350, '#f1ece2');
  for (let z = 4100; z < 5500; z += 450) {
    P(
      [
        [4700, F3 + 349, z],
        [4900, F3 + 349, z],
        [4900, F3 + 349, z + 100],
        [4700, F3 + 349, z + 100],
      ],
      '#ffffff',
      -5,
    );
  }
  for (let z = 4000; z < 5550; z += 260) {
    P(
      [
        [5399, F3 + 290, z],
        [5399, F3 + 290, z + 200],
        [5399, F3 + 335, z + 200],
        [5399, F3 + 335, z],
      ],
      '#9cc9ef',
      -6,
    );
  }
  // 黑板
  P(
    [
      [4430, F3 + 115, 5599],
      [5170, F3 + 115, 5599],
      [5170, F3 + 315, 5599],
      [4430, F3 + 315, 5599],
    ],
    '#8b6a43',
    -6,
  );
  P(
    [
      [4445, F3 + 127, 5598],
      [5155, F3 + 127, 5598],
      [5155, F3 + 303, 5598],
      [4445, F3 + 303, 5598],
    ],
    '#2f5d50',
    -8,
  );
  decal(4800, F3 + 215, 5597, '-z', 700, 170, chalkboardArt, -20);
  cube(4300, F3, 5300, 4560, F3 + 95, 5470, '#8b5a2b'); // 講桌
  // 學生桌椅
  for (const z of [4250, 4600]) {
    for (const x of [4440, 4980]) {
      cube(x, F3, z, x + 180, F3 + 76, z + 80, '#c79a5b');
      cube(x + 40, F3, z + 120, x + 140, F3 + 45, z + 180, '#4a6fa5');
    }
  }
  // 左側：線鋸機
  zoneLines(4205, 4150, 4400, 4410, F3 + 1);
  cube(4220, F3, 4180, 4380, F3 + 80, 4370, '#1e3a8a');
  cube(4210, F3 + 80, 4170, 4400, F3 + 92, 4380, '#cbd5e1');
  cube(4225, F3 + 40, 4200, 4270, F3 + 80, 4250, '#111827');
  cube(4220, F3 + 92, 4260, 4245, F3 + 205, 4290, '#2563eb');
  cube(4220, F3 + 190, 4260, 4335, F3 + 208, 4290, '#2563eb');
  cube(4318, F3 + 92, 4272, 4322, F3 + 190, 4278, '#e5e7eb');
  cube(4290, F3 + 92, 4300, 4360, F3 + 100, 4355, '#d4a373');
  decal(4200, F3 + 265, 4275, '+x', 150, 110, signArt('線鋸機', '#2563eb', iconScrollSaw));
  // 左側：鑽床
  zoneLines(4205, 4560, 4390, 4760, F3 + 1);
  cube(4220, F3, 4580, 4360, F3 + 15, 4720, '#374151');
  cube(4225, F3 + 15, 4635, 4245, F3 + 240, 4665, '#9ca3af');
  cube(4245, F3 + 100, 4600, 4340, F3 + 108, 4700, '#6b7280');
  cube(4290, F3 + 108, 4630, 4330, F3 + 125, 4670, '#1f2937');
  cube(4230, F3 + 195, 4610, 4350, F3 + 255, 4690, '#dc2626');
  cube(4315, F3 + 165, 4645, 4325, F3 + 195, 4655, '#d1d5db');
  cube(4318, F3 + 140, 4648, 4322, F3 + 165, 4652, '#e5e7eb');
  cube(4280, F3 + 222, 4690, 4285, F3 + 228, 4735, '#111827');
  decal(4200, F3 + 300, 4660, '+x', 150, 110, signArt('鑽床', '#dc2626', iconDrill));
  // 左側：焊接區（焊槍）
  zoneLines(4205, 4930, 4400, 5240, F3 + 1);
  cube(4210, F3, 4950, 4380, F3 + 80, 5220, '#8b5a2b');
  cube(4225, F3 + 80, 4970, 4290, F3 + 112, 5030, '#1f2937');
  cube(4300, F3 + 80, 5060, 4320, F3 + 115, 5080, '#9ca3af');
  cube(4285, F3 + 115, 5065, 4345, F3 + 123, 5075, '#f59e0b');
  cube(4345, F3 + 117, 5068, 4365, F3 + 121, 5072, '#d1d5db');
  cube(4300, F3 + 80, 5120, 4360, F3 + 83, 5190, '#15803d');
  cube(4225, F3 + 80, 5150, 4260, F3 + 135, 5200, '#60a5fa');
  decal(4200, F3 + 230, 5085, '+x', 150, 110, signArt('焊接區', '#d97706', iconSolder));
  // 右側：雷射切割機
  zoneLines(5160, 4080, 5395, 4520, F3 + 1);
  cube(5180, F3, 4100, 5390, F3 + 100, 4500, '#2b2f36');
  cube(5190, F3 + 100, 4115, 5380, F3 + 128, 4485, '#c2410c');
  cube(5180, F3 + 75, 4440, 5195, F3 + 100, 4495, '#111827');
  P(
    [
      [5179, F3 + 82, 4455],
      [5179, F3 + 82, 4470],
      [5179, F3 + 92, 4470],
      [5179, F3 + 92, 4455],
    ],
    '#ef4444',
    -8,
  );
  decal(5400, F3 + 230, 4300, '-x', 150, 110, signArt('雷射切割機', '#ea580c', iconLaser));
  // 右側：3D 印表機
  zoneLines(5205, 4620, 5395, 4930, F3 + 1);
  cube(5220, F3, 4640, 5390, F3 + 85, 4910, '#9ca3af');
  cube(5250, F3 + 85, 4680, 5370, F3 + 100, 4870, '#111827');
  cube(5250, F3 + 100, 4680, 5262, F3 + 250, 4692, '#111827');
  cube(5250, F3 + 100, 4858, 5262, F3 + 250, 4870, '#111827');
  cube(5250, F3 + 240, 4680, 5262, F3 + 252, 4870, '#111827');
  cube(5262, F3 + 180, 4680, 5290, F3 + 190, 4870, '#374151');
  cube(5290, F3 + 160, 4765, 5305, F3 + 180, 4780, '#f59e0b');
  cube(5300, F3 + 100, 4755, 5330, F3 + 115, 4790, '#22c55e');
  cube(5303, F3 + 115, 4758, 5327, F3 + 128, 4787, '#16a34a');
  circ(5380, F3 + 200, 4900, 20, '#3b82f6', -3);
  decal(5400, F3 + 300, 4775, '-x', 150, 110, signArt('3D 印表機', '#16a34a', icon3DP));
  // 右側：洞洞板與手工具（手工線鋸）
  decal(5400, F3 + 180, 5230, '-x', 300, 175, pegboardArt);
  cube(5250, F3, 5110, 5390, F3 + 80, 5350, '#8b5a2b');
  // 安全海報
  decal(4200, F3 + 190, 4040, '+x', 110, 140, signArt('戴護目鏡', '#0284c7', iconGoggles));
  ZONE = 'out';
}

// ---------- 投影 ----------
function toCam(x, y, z) {
  x -= CAM.x;
  y -= CAM.y;
  z -= CAM.z;
  const cy = Math.cos(CAM.yaw),
    sy = Math.sin(CAM.yaw);
  const x1 = x * cy - z * sy,
    z1 = x * sy + z * cy;
  const cp = Math.cos(CAM.pitch),
    sp = Math.sin(CAM.pitch);
  return { x: x1, y: y * cp - z1 * sp, z: y * sp + z1 * cp };
}
function projCam(c) {
  return { x: L.cx + (L.f * c.x) / c.z, y: L.cy - (L.f * c.y) / c.z, s: L.f / c.z };
}
function proj(x, y, z) {
  const c = toCam(x, y, z);
  return c.z < 5 ? null : projCam(c);
}
// 答案板：跟著主角的視線（只受手機轉動 / 滑鼠的微小影響）
function projLocal(x, y, z) {
  x -= CAM.shift;
  const cy = Math.cos(CAM.lookYaw),
    sy = Math.sin(CAM.lookYaw);
  const x1 = x * cy - z * sy,
    z1 = x * sy + z * cy;
  const cp = Math.cos(CAM.lookPitch),
    sp = Math.sin(CAM.lookPitch);
  const c = { x: x1, y: y * cp - z1 * sp, z: y * sp + z1 * cp };
  return c.z < 5 ? null : projCam(c);
}
function clipNear(cs, n = 8) {
  const out = [];
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i],
      b = cs[(i + 1) % cs.length],
      ain = a.z >= n,
      bin = b.z >= n;
    if (ain) {
      out.push(a);
    }
    if (ain !== bin) {
      const t = (n - a.z) / (b.z - a.z);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: n });
    }
  }
  return out;
}
function inArtsBuilding() {
  return CAM.x > 2650;
}

// 平面圖：切成幾條直條各自做仿射變換，近似透視效果
function drawDecal(ctx, o, cs) {
  const p = cs.map(projCam);
  const span = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y);
  if (span < 4) {
    return;
  }
  const img = decalImage(o);
  const n = constrain(Math.round(span / 45), 1, 12);
  const W = img.width,
    H = img.height;
  for (let i = 0; i < n; i++) {
    const u0 = i / n,
      u1 = (i + 1) / n;
    const top0 = lerpPt(cs[0], cs[1], u0),
      top1 = lerpPt(cs[0], cs[1], u1),
      bot0 = lerpPt(cs[3], cs[2], u0);
    const a = projCam(top0),
      b = projCam(top1),
      c = projCam(bot0);
    const sx = u0 * W,
      sw = (u1 - u0) * W;
    ctx.save();
    ctx.transform((b.x - a.x) / sw, (b.y - a.y) / sw, (c.x - a.x) / H, (c.y - a.y) / H, a.x, a.y);
    ctx.drawImage(img, sx, 0, Math.min(sw + 1, W - sx), H, 0, 0, Math.min(sw + 1, W - sx), H);
    ctx.restore();
  }
}
function lerpPt(a, b, u) {
  // 在相機空間做透視正確的插值
  const za = 1 / a.z,
    zb = 1 / b.z;
  const iz = za + (zb - za) * u;
  const t = (u * zb) / iz;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

// ---------- 繪製場景（由遠到近）----------
function drawScene(dim) {
  const ctx = drawingContext;
  const indoor = inArtsBuilding();
  if (!indoor) {
    const g = ctx.createLinearGradient(0, 0, 0, Math.max(10, L.cy));
    g.addColorStop(0, '#5aa9f0');
    g.addColorStop(1, '#dff1ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = '#e9e4da';
    ctx.fillRect(0, 0, width, height);
  }
  const fogC = indoor ? [246, 241, 232] : [223, 241, 255];
  const fogA = indoor ? 0.3 : 0.55;

  const fx = Math.sin(CAM.yaw),
    fz = Math.cos(CAM.yaw);
  const skipOut = CAM.x > 2700;
  const items = [];
  for (const o of WORLD) {
    if (skipOut && o.zone === 'out') {
      continue;
    }
    if (o.t === 'poly') {
      const dx = o.c[0] - CAM.x,
        dy = o.c[1] - CAM.y,
        dz = o.c[2] - CAM.z;
      if (dx * fx + dz * fz < -o.r - 10) {
        continue;
      }
      if (dx * dx + dy * dy + dz * dz > (9500 + o.r) * (9500 + o.r) && o.bias < 1e5) {
        continue;
      }
      if (o.n && -dx * o.n[0] - dy * o.n[1] - dz * o.n[2] <= 0) {
        continue;
      }
      const cl = clipNear(o.pts.map((q) => toCam(q[0], q[1], q[2])));
      if (cl.length < 3) {
        continue;
      }
      let d = 0;
      cl.forEach((c) => {
        d += c.z;
      });
      items.push({ o, pts: cl.map(projCam), d: d / cl.length + o.bias });
    } else if (o.t === 'decal') {
      const dx = CAM.x - o.c[0],
        dy = CAM.y - o.c[1],
        dz = CAM.z - o.c[2];
      if (dx * o.n[0] + dy * o.n[1] + dz * o.n[2] <= 0) {
        continue;
      }
      const cs = o.pts.map((q) => toCam(q[0], q[1], q[2]));
      if (cs.some((c) => c.z < 20)) {
        continue;
      }
      let d = 0;
      cs.forEach((c) => {
        d += c.z;
      });
      items.push({ o, cs, d: d / 4 + o.bias });
    } else {
      const c = toCam(o.p[0], o.p[1], o.p[2]);
      if (c.z < 30) {
        continue;
      }
      items.push({ o, c: projCam(c), d: c.z + o.bias });
    }
  }
  items.sort((a, b) => b.d - a.d);

  ctx.lineJoin = 'round';
  for (const it of items) {
    const o = it.o;
    if (o.t === 'decal') {
      drawDecal(ctx, o, it.cs);
      continue;
    }
    const dd = it.d > 1e5 ? it.d % 1e5 : it.d;
    const k = o.t === 'circ' && dd > 12000 ? 0.25 : constrain((dd - 250) / 7000, 0, 1) * fogA;
    const r = Math.round(o.col[0] + (fogC[0] - o.col[0]) * k);
    const g = Math.round(o.col[1] + (fogC[1] - o.col[1]) * k);
    const b = Math.round(o.col[2] + (fogC[2] - o.col[2]) * k);
    const css = `rgb(${r},${g},${b})`;
    if (o.t === 'poly') {
      ctx.beginPath();
      ctx.moveTo(it.pts[0].x, it.pts[0].y);
      for (let i = 1; i < it.pts.length; i++) {
        ctx.lineTo(it.pts[i].x, it.pts[i].y);
      }
      ctx.closePath();
      ctx.fillStyle = css;
      ctx.fill();
      ctx.strokeStyle = css;
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (o.t === 'circ') {
      ctx.fillStyle = css;
      ctx.beginPath();
      ctx.arc(it.c.x, it.c.y, o.r * it.c.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (dim) {
    noStroke();
    fill(3, 6, 12, dim);
    rect(0, 0, width, height);
  }
}

// ---------- 區域與移動 ----------
function areaOf(p) {
  if (p.x > 2600) {
    if (p.y >= 690) {
      return p.z > 3960 ? '生活科技教室' : '藝能大樓 3F';
    }
    if (p.y > 0 && p.y < 340) {
      return '樓梯 → 2F';
    }
    if (p.y >= 340 && p.y <= 360 && p.z < 3910) {
      return '藝能大樓 2F';
    }
    if (p.y > 0) {
      return '樓梯 → 3F';
    }
    return '藝能大樓 1F';
  }
  if (p.x > 800) {
    return '穿堂 → 藝能大樓';
  }
  if (p.z >= 3000) {
    return '教學大樓大廳';
  }
  if (p.z < 700) {
    return '校門口';
  }
  return '校園大道';
}
function startWalk(i, finale) {
  const to = finale ? PATH_LEN : stationS(i),
    d = Math.abs(to - player.s);
  walk = { from: player.s, to, start: millis(), dur: Math.max(1.2, d / WALK_SPEED) * 1000, steps: 0, next: i, finale: !!finale };
  state = 'walk';
  cutting = null;
  beam = null;
  scorches = [];
}
function updateWalk() {
  const u = Math.min(1, (millis() - walk.start) / walk.dur);
  const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  player.s = lerp(walk.from, walk.to, e);
  const traveled = Math.abs(player.s - walk.from);
  const steps = Math.floor(traveled / 80);
  if (steps !== walk.steps) {
    walk.steps = steps;
    tone(steps % 2 ? 95 : 80, 0.06, 'sine', 0.12);
  }
  const a = areaOf(posAt(player.s));
  if (a !== lastArea) {
    lastArea = a;
    banner = { txt: a, t: millis() };
  }
  if (u >= 1) {
    player.s = walk.to;
    const fin = walk.finale;
    walk = null;
    if (fin) {
      state = 'finale';
      finaleT = millis();
      tone(784, 0.2, 'triangle', 0.12);
      setTimeout(() => tone(1046, 0.3, 'triangle', 0.12), 160);
    } else {
      loadQuestion();
    }
  }
}

// ---------- 相機 ----------
function enableGyro() {
  gyro.base = null;
  if (gyro.listening) {
    return;
  }
  const add = () => {
    gyro.listening = true;
    window.addEventListener('deviceorientation', (e) => {
      if (e.alpha == null || e.beta == null) {
        return;
      }
      gyro.on = true;
      gyro.a = e.alpha;
      gyro.b = e.beta;
      if (!gyro.base) {
        gyro.base = { a: e.alpha, b: e.beta };
      }
    });
  };
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission()
        .then((s) => {
          if (s === 'granted') {
            add();
          }
        })
        .catch(() => {});
    } else {
      add();
    }
  } catch (e) {
    /* 不支援就用自動微晃 */
  }
}

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) {
    d -= 2 * Math.PI;
  }
  while (d < -Math.PI) {
    d += 2 * Math.PI;
  }
  return d;
}

function updateCamera() {
  if (!SEG.length) {
    return;
  }
  const t = millis() / 1000;
  let ty = Math.sin(t * 0.23) * 0.035,
    tp = Math.sin(t * 0.17) * 0.015;
  const usingMouse = lastMouseMove > lastTouch + 600;
  if (gyro.on && gyro.base) {
    let da = gyro.a - gyro.base.a;
    if (da > 180) {
      da -= 360;
    }
    if (da < -180) {
      da += 360;
    }
    ty = ((constrain(-da, -25, 25) * Math.PI) / 180) * 0.45;
    tp = ((constrain(gyro.b - gyro.base.b, -25, 25) * Math.PI) / 180) * 0.3;
  } else if (usingMouse && state !== 'start' && state !== 'end' && state !== 'walk') {
    ty = (mouseX / width - 0.5) * 0.16;
    tp = -(mouseY / height - 0.5) * 0.08;
  }
  CAM.lookYaw += (ty - CAM.lookYaw) * 0.06;
  CAM.lookPitch += (tp - CAM.lookPitch) * 0.06;

  // 沿路線：往前方看，轉角自然轉身；上樓梯時抬頭
  const p = posAt(player.s);
  const ahead = posAt(Math.min(PATH_LEN, player.s + 260));
  let hd = CAM.heading,
    pp = 0;
  const hx = ahead.x - p.x,
    hz = ahead.z - p.z;
  if (Math.hypot(hx, hz) > 20) {
    hd = Math.atan2(hx, hz);
  }
  if (Math.hypot(hx, hz) > 1) {
    pp = Math.atan2(ahead.y - p.y, Math.hypot(hx, hz)) * 0.45;
  }
  if (state === 'finale') {
    pp = 0.13; // 終點：抬頭看黑板
  }
  CAM.heading += angDiff(hd, CAM.heading) * 0.12;
  CAM.pathPitch += (pp - CAM.pathPitch) * 0.1;

  const walking = state === 'walk' && walk;
  const bob = walking ? Math.abs(Math.sin((Math.abs(player.s - walk.from) / 80) * Math.PI)) * 7 : 0;
  // 走進教室時左右張望，看看教室裡的機具
  let glance = 0;
  if (walking && p.y >= 690 && p.z > 4000 && p.z < 5000) {
    glance = Math.sin(((p.z - 4000) / 1000) * Math.PI * 2) * 0.65;
  }
  CAM.glance += (glance - CAM.glance) * 0.08;
  CAM.shift = CAM.lookYaw * 200;
  const rx = Math.cos(CAM.heading),
    rz = -Math.sin(CAM.heading);
  CAM.x = p.x + rx * CAM.shift;
  CAM.z = p.z + rz * CAM.shift;
  CAM.y = p.y + EYE + bob;
  CAM.yaw = CAM.heading + CAM.lookYaw + CAM.glance;
  CAM.pitch = CAM.pathPitch + CAM.lookPitch;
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
    if (h <= height * 0.32 || f <= 14) {
      L.qFont = f;
      L.qLines = lines;
      L.qh = h;
      break;
    }
    f *= 0.93;
  }
  pop();
}

function layoutField() {
  L.fieldTop = L.qy + L.qh + 10;
  L.fieldBot = height - minDim() * 0.14;
}

function placeTargets(reset) {
  layoutQuestion();
  layoutField();
  const n = targets.length;
  const fw = width * 0.96,
    fx = width * 0.02,
    fh = L.fieldBot - L.fieldTop;
  // 版面：很寬的螢幕排一列；直式手機只有兩個選項時上下排，讓字有空間；其他排成兩欄
  let cols = width > height * 2 && n > 2 ? n : Math.min(2, n);
  if (n === 2 && width < height) {
    cols = 1;
  }
  const rows = Math.ceil(n / cols);
  const cw = fw / cols,
    ch = fh / rows;
  const sw = cw * 0.8,
    sh = ch * 0.66; // 板子在螢幕上的大小

  let fs = constrain(minDim() * 0.045, 16, 28) * FONT_SCALE;
  push();
  textStyle(BOLD);
  for (let k = 0; k < 60; k++) {
    textSize(fs);
    let ok = true;
    for (const t of targets) {
      t.lines = wrapText(t.text, sw - fs * 2.2);
      if (t.lines.length * fs * 1.25 + fs * 0.8 > sh) {
        ok = false;
      }
    }
    if (ok || fs <= 12) {
      break;
    }
    fs *= 0.93;
  }
  pop();

  const k = BOARD_Z / L.f; // 螢幕尺寸 → 世界尺寸
  targets.forEach((t, i) => {
    const rowStart = Math.floor(i / cols) * cols;
    const inRow = Math.min(cols, n - rowStart); // 最後一列不滿時置中
    const sx = fx + ((i % cols) + 0.5 + (cols - inRow) / 2) * cw,
      sy = L.fieldTop + (Math.floor(i / cols) + 0.5) * ch;
    t.wx = (sx - L.cx) * k;
    t.wy = -(sy - L.cy) * k;
    t.ww = sw * k;
    t.wh = sh * k;
    t.fs = fs;
    t.col = ACRYLIC[i % 4];
    if (reset) {
      t.ph = random(TWO_PI);
      t.cut = null;
      t.done = false;
      t.fall = null;
      t.appear = millis() + i * 110;
    }
  });
}

function loadBoards() {
  targets = quiz[qi].options.map((o, i) => ({ text: o.text, isCorrect: o.isCorrect, letter: LETTERS[i] }));
}

// 每一幀計算板子在螢幕上的四個角（含緩慢漂浮）
function updateBoards() {
  const tm = millis() / 1000;
  for (const t of targets) {
    const still = t.cut || t.done;
    const bx = t.wx + (still ? 0 : Math.sin(tm * 0.45 + t.ph) * t.ww * 0.03);
    const by = t.wy + (still ? 0 : Math.sin(tm * 0.6 + t.ph * 1.3) * t.wh * 0.05);
    const u = constrain((millis() - t.appear) / 380, 0, 1);
    const popK = u <= 0 ? 0 : 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2); // 彈出動畫
    const hw = (t.ww / 2) * popK,
      hh = (t.wh / 2) * popK,
      bz = BOARD_Z;
    if (popK <= 0.02) {
      t.poly = null;
      t.center = null;
      continue;
    }
    const c = [
      [bx - hw, by + hh],
      [bx + hw, by + hh],
      [bx + hw, by - hh],
      [bx - hw, by - hh],
    ].map((p) => projLocal(p[0], p[1], bz));
    t.poly = c.every(Boolean) ? c : null;
    t.center = projLocal(bx, by, bz);
    t.popS = popK;
  }
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

// 沿外框的位置（u: 0~1）
function perimeterPoint(poly, u) {
  const segs = poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);
  const lens = segs.map((s) => dist(s[0].x, s[0].y, s[1].x, s[1].y));
  let d = u * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < segs.length; i++) {
    if (d <= lens[i]) {
      const r = lens[i] ? d / lens[i] : 0;
      return { i, x: lerp(segs[i][0].x, segs[i][1].x, r), y: lerp(segs[i][0].y, segs[i][1].y, r) };
    }
    d -= lens[i];
  }
  return { i: 3, x: poly[0].x, y: poly[0].y };
}

// ---------------- 遊戲更新 ----------------
const CUT_MS = 950;

function loadQuestion() {
  scorches = [];
  fb = null;
  lastTick = -1;
  cutting = null;
  beam = null;
  loadBoards();
  state = 'play';
  placeTargets(true);
  lastAim = null;
  qStart = millis();
}

// 本題的作答時間（選項文字較長時自動延長）
function qLimit() {
  return quiz[qi] && quiz[qi].limit ? quiz[qi].limit : TIME_LIMIT;
}

function timeLeft() {
  if (state === 'walk' || state === 'finale') {
    return qLimit();
  }
  if (state === 'play') {
    return Math.max(0, qLimit() - (millis() - qStart) / 1000);
  }
  if (state === 'cutting') {
    return cutting.left;
  }
  return fb ? fb.left : qLimit();
}

function updateGame() {
  if (state === 'walk') {
    updateWalk();
    return;
  }
  if (state === 'finale') {
    if (frameCount % 3 === 0) {
      burst(random(width), random(height * 0.2, height * 0.5), 3, [random(150, 255), random(150, 255), 80], 3);
    }
    if (millis() - finaleT > 3200) {
      endGame();
    }
    return;
  }
  updateBoards();

  if (state === 'play') {
    const left = timeLeft();
    const sec = Math.ceil(left);
    if (left <= 5 && sec !== lastTick && sec > 0) {
      lastTick = sec;
      tone(880, 0.05, 'square', 0.05);
    }
    if (left <= 0) {
      resolve(null);
      return;
    }
  }

  if (state === 'cutting') {
    const t = cutting.t,
      u = (millis() - cutting.start) / CUT_MS;
    if (t.poly && u < 1) {
      const p = perimeterPoint(t.poly, u);
      beam = { x: p.x, y: p.y, until: millis() + 60 };
      if (frameCount % 2 === 0) {
        burst(p.x, p.y, 3, [255, 170, 60], 3);
      }
      if (frameCount % 5 === 0) {
        smoke(p.x, p.y, 1);
      }
    }
    if (u >= 1) {
      t.done = true;
      t.cut = null;
      resolve(t);
    }
  }

  // 切錯的板子持續冒煙
  if (state === 'feedback' && fb.target && !fb.correct && fb.target.center && frameCount % 6 === 0) {
    smoke(fb.target.center.x, fb.target.center.y, 1);
  }

  if (state === 'feedback' && fb.correct && millis() - fb.t > 2000) {
    nextQuestion();
  }
}

function fire(x, y) {
  shots++;
  lastAim = { x, y };
  sndLaser();
  for (const t of targets) {
    if (t.poly && pointInPoly(x, y, t.poly)) {
      hits++;
      t.cut = true;
      cutting = { t, start: millis(), left: timeLeft() };
      state = 'cutting';
      sndCut(CUT_MS / 1000);
      return;
    }
  }
  // 沒打到板子：光束打到後方，留下焦痕
  beam = { x, y, until: millis() + 220 };
  scorches.push({ x, y, t: millis() });
  burst(x, y, 10, [255, 150, 60], 3);
  smoke(x, y, 2);
}

function resolve(t) {
  const q = quiz[qi];
  const correct = !!(t && t.isCorrect);
  const left = timeLeft();
  fb = { correct, timeout: !t, target: t, t: millis(), left };
  state = 'feedback';
  beam = null;
  results.push({ q: q.q, correct, chosen: t ? t.text : '（逾時未作答）', answer: q.correctText, exp: q.exp });

  if (correct) {
    score += SCORE_EACH;
    correctCount++;
    t.fall = { start: millis() };
    if (t.center) {
      burst(t.center.x, t.center.y, 40, [34, 197, 94], 6);
      burst(t.center.x, t.center.y, 20, [253, 224, 71], 5);
      floaters.push({ x: t.center.x, y: t.center.y, txt: `+${SCORE_EACH}`, c: [253, 224, 71], t: millis() });
    }
    tone(660, 0.12, 'triangle', 0.15);
    setTimeout(() => tone(990, 0.2, 'triangle', 0.15), 110);
  } else {
    shake = 10;
    if (t && t.center) {
      burst(t.center.x, t.center.y, 25, [239, 68, 68], 5);
      smoke(t.center.x, t.center.y, 6);
    }
    tone(220, 0.18, 'sawtooth', 0.12);
    setTimeout(() => tone(150, 0.3, 'sawtooth', 0.12), 150);
  }
}

function nextQuestion() {
  qi++;
  if (qi >= quiz.length) {
    qi = quiz.length - 1;
    startWalk(qi, true);
  } else {
    startWalk(qi);
  }
}

function endGame() {
  state = 'end';
  endTime = millis();
  endScroll = 0;
  finishStamp = new Date().toLocaleString('zh-TW', { hour12: false });
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.14), i * 130));
  if (score >= quiz.length * SCORE_EACH * 0.8) {
    for (let i = 0; i < 120; i++) {
      particles.push({
        x: random(width),
        y: random(-height * 0.3, 0),
        vx: random(-1, 1),
        vy: random(1, 4),
        life: random(90, 160),
        max: 160,
        c: [random(120, 255), random(120, 255), random(60, 255)],
        s: random(5, 9),
        g: 0.03,
      });
    }
  }
  uploadScore();
}

// ---------------- 遊戲繪製 ----------------
function drawGame() {
  push();
  if (shake > 0) {
    translate(random(-shake, shake), random(-shake, shake));
    shake *= 0.85;
    if (shake < 0.5) {
      shake = 0;
    }
  }
  drawScene(0);
  if (state !== 'walk' && state !== 'finale') {
    drawScorches();
    for (const t of targets) {
      drawBoard(t);
    }
    drawBeam();
  }
  pop();
  if (state === 'walk') {
    drawBanner();
  } else if (state === 'finale') {
    drawFinale();
  } else {
    drawQuestion();
  }
  if (state !== 'finale') {
    drawTool();
  }
  drawFloaters();
  drawHUD();
  if (state === 'feedback') {
    drawFeedback();
  }
}

function polyPath(poly, ox = 0, oy = 0) {
  beginShape();
  poly.forEach((p) => vertex(p.x - ox, p.y - oy));
  endShape(CLOSE);
}

function drawBoard(t) {
  if (!t.poly) {
    return;
  }
  const inFb = state === 'feedback';
  const [r, g, b] = t.col;
  const isTarget = inFb && fb.target === t;
  let alph = 1;
  if (inFb && !t.isCorrect && !isTarget) {
    alph = 0.3;
  }
  if (inFb && fb.correct && !isTarget) {
    alph = 0.3;
  }
  if (state === 'cutting' && cutting.t !== t) {
    alph = 0.55;
  }

  push();
  drawingContext.globalAlpha = alph;

  // 切對：留下發光的切割孔，板子旋轉掉落
  if (t.fall) {
    noFill();
    stroke(255, 120, 80, 200);
    strokeWeight(3);
    polyPath(t.poly);
    const tau = (millis() - t.fall.start) / 1000;
    const c = t.center;
    push();
    translate(c.x + tau * 40, c.y + 0.5 * 2600 * tau * tau);
    rotate(tau * 0.9);
    scale(Math.max(0.2, 1 - tau * 0.35));
    drawingContext.globalAlpha = alph * Math.max(0, 1 - tau * 0.7);
    drawAcrylic(t, c.x, c.y, r, g, b, false);
    pop();
    pop();
    drawingContext.globalAlpha = 1;
    return;
  }

  drawAcrylic(t, 0, 0, r, g, b, isTarget && !fb.correct);

  // 切割進度：已切過的外框發紅光
  if (state === 'cutting' && cutting.t === t) {
    const u = Math.min(1, (millis() - cutting.start) / CUT_MS);
    const p = perimeterPoint(t.poly, u);
    stroke(255, 60, 40, 220);
    strokeWeight(5);
    noFill();
    beginShape();
    vertex(t.poly[0].x, t.poly[0].y);
    for (let i = 1; i <= p.i; i++) {
      vertex(t.poly[i].x, t.poly[i].y);
    }
    vertex(p.x, p.y);
    endShape();
    stroke(255, 230, 200);
    strokeWeight(2);
    beginShape();
    vertex(t.poly[0].x, t.poly[0].y);
    for (let i = 1; i <= p.i; i++) {
      vertex(t.poly[i].x, t.poly[i].y);
    }
    vertex(p.x, p.y);
    endShape();
  }

  // 回饋：標出正解
  if (inFb && t.isCorrect && !fb.correct) {
    const pulse = 0.5 + 0.5 * Math.sin(millis() * 0.012);
    noFill();
    stroke(34, 197, 94);
    strokeWeight(4 + 3 * pulse);
    polyPath(t.poly);
    const c = t.center,
      tw = t.fs * 3.2,
      th = t.fs * 1.4;
    noStroke();
    fill('#22c55e');
    rect(c.x - tw / 2, t.poly[0].y - th - 6, tw, th, th / 2);
    fill(255);
    textStyle(BOLD);
    textSize(t.fs);
    textAlign(CENTER, CENTER);
    text('正解', c.x, t.poly[0].y - th / 2 - 6);
  }
  pop();
  drawingContext.globalAlpha = 1;
}

// 壓克力板本體（ox, oy：繪製原點偏移，用於掉落動畫）
function drawAcrylic(t, ox, oy, r, g, b, burnt) {
  const poly = t.poly,
    c = t.center;
  noStroke();
  fill(0, 0, 0, 70);
  beginShape();
  poly.forEach((p) => vertex(p.x - ox + 6, p.y - oy + 8));
  endShape(CLOSE);
  if (burnt) {
    fill(60, 30, 20, 230);
  } else {
    fill(r * 0.3, g * 0.3, b * 0.3, 175);
  }
  polyPath(poly, ox, oy);
  fill(r, g, b, burnt ? 20 : 45);
  polyPath(poly, ox, oy);
  // 玻璃反光
  stroke(255, 255, 255, burnt ? 20 : 70);
  strokeWeight(2);
  const a = poly[0],
    d = poly[3];
  line(lerp(a.x, poly[1].x, 0.08) - ox, lerp(a.y, d.y, 0.1) - oy, lerp(a.x, poly[1].x, 0.45) - ox, lerp(a.y, d.y, 0.1) - oy);
  // 霓虹邊框
  noFill();
  stroke(burnt ? 239 : r, burnt ? 68 : g, burnt ? 68 : b, 230);
  strokeWeight(3);
  polyPath(poly, ox, oy);

  // 選項文字
  const s = (c.s / (L.f / BOARD_Z)) * (t.popS || 1);
  const fs = t.fs * s;
  noStroke();
  textStyle(BOLD);
  textSize(fs);
  textAlign(CENTER, TOP);
  const h = t.lines.length * fs * 1.25;
  t.lines.forEach((ln, i) => {
    fill(0, 0, 0, 160);
    text(ln, c.x - ox + 2, c.y - oy - h / 2 + i * fs * 1.25 + 2);
    fill(burnt ? 200 : 255);
    text(ln, c.x - ox, c.y - oy - h / 2 + i * fs * 1.25);
  });
  // 角落代號
  const tr = fs * 0.55;
  fill(r, g, b);
  stroke(255);
  strokeWeight(2);
  circle(a.x - ox + tr * 0.9, a.y - oy + tr * 0.9, tr * 2);
  noStroke();
  fill(15, 23, 42);
  textAlign(CENTER, CENTER);
  textSize(tr * 1.2);
  text(t.letter, a.x - ox + tr * 0.9, a.y - oy + tr * 0.95);
  if (burnt) {
    stroke(239, 68, 68);
    strokeWeight(fs * 0.25);
    const m = fs * 1.2;
    line(c.x - ox - m, c.y - oy - m, c.x - ox + m, c.y - oy + m);
    line(c.x - ox + m, c.y - oy - m, c.x - ox - m, c.y - oy + m);
  }
}

function drawScorches() {
  noStroke();
  for (const s of scorches) {
    fill(255, 120, 40, Math.max(0, 180 - (millis() - s.t) / 8));
    circle(s.x, s.y, 14);
    fill(20, 10, 5, 200);
    circle(s.x, s.y, 7);
  }
}

function nozzle() {
  const T = L.tool || toolPose();
  const r = T.len + T.w * 0.35;
  return { x: T.px + Math.cos(T.ang) * r, y: T.py + Math.sin(T.ang) * r };
}

function drawBeam() {
  if (!beam || millis() > beam.until) {
    return;
  }
  const n = nozzle();
  strokeCap(ROUND);
  stroke(255, 40, 40, 70);
  strokeWeight(14);
  line(n.x, n.y, beam.x, beam.y);
  stroke(255, 60, 60, 200);
  strokeWeight(5);
  line(n.x, n.y, beam.x, beam.y);
  stroke(255, 240, 230);
  strokeWeight(1.8);
  line(n.x, n.y, beam.x, beam.y);
  noStroke();
  fill(255, 80, 60, 120);
  circle(beam.x, beam.y, 26 + Math.random() * 8);
  fill(255, 255, 230);
  circle(beam.x, beam.y, 9);
}

// 手持雷射切割頭（第一人稱視角，跟著瞄準方向轉動）
let toolAng = -Math.PI / 2,
  lastAim = null;
function toolPose() {
  const len = minDim() * 0.42,
    w = len * 0.3;
  const bob = state === 'walk' && walk ? Math.sin((Math.abs(player.s - walk.from) / 80) * Math.PI) * 8 : Math.sin(millis() * 0.002) * 2;
  const px = width * 0.5,
    py = height + len * 0.35 + bob;
  let ax = width / 2,
    ay = L.cy;
  if (beam && millis() < beam.until) {
    ax = beam.x;
    ay = beam.y;
  } else if (state !== 'walk' && lastMouseMove > lastTouch + 600) {
    ax = mouseX;
    ay = mouseY;
  } else if (lastAim && state !== 'walk') {
    ax = lastAim.x;
    ay = lastAim.y;
  }
  const ang = constrain(Math.atan2(ay - py, ax - px), -Math.PI + 0.35, -0.35);
  toolAng += (ang - toolAng) * 0.25;
  return { px, py, len, w, ang: toolAng };
}

function drawTool() {
  const T = toolPose();
  L.tool = T;
  const { len, w } = T;
  push();
  translate(T.px, T.py);
  rotate(T.ang + HALF_PI);
  noStroke();
  fill(0, 0, 0, 90);
  rect(-w / 2 + 6, -len + 6, w, len, w * 0.2);
  fill(55, 65, 81);
  rect(-w / 2, -len * 0.55, w, len * 0.55, w * 0.18);
  fill(75, 85, 99);
  rect(-w / 2, -len, w, len * 0.5, w * 0.2);
  fill(249, 115, 22);
  rect(-w / 2, -len * 0.62, w, len * 0.06);
  fill(30, 41, 59);
  rect(-w * 0.32, -len * 0.93, w * 0.64, len * 0.22, w * 0.1);
  fill(248, 113, 113);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(w * 0.22);
  text('LASER', 0, -len * 0.82);
  stroke(31, 41, 55);
  strokeWeight(2);
  for (let i = 0; i < 4; i++) {
    const yy = -len * 0.45 + i * len * 0.07;
    line(-w * 0.38, yy, w * 0.38, yy);
  }
  noStroke();
  fill(203, 213, 225);
  beginShape();
  vertex(-w * 0.3, -len);
  vertex(w * 0.3, -len);
  vertex(w * 0.1, -len - w * 0.35);
  vertex(-w * 0.1, -len - w * 0.35);
  endShape(CLOSE);
  const on = beam && millis() < beam.until;
  fill(on ? color(255, 80, 60) : color(127, 29, 29));
  circle(0, -len - w * 0.35, w * 0.16);
  pop();
}

// 終點：看黑板
function drawFinale() {
  const a = Math.min(1, (millis() - finaleT) / 600);
  const fs = Math.min(minDim() * 0.07, width / 12);
  push();
  noStroke();
  fill(15, 23, 42, 170 * a);
  rect(0, height * 0.8, width, fs * 2);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(fs);
  fill(253, 224, 71, 255 * a);
  text('抵達生活科技教室！', width / 2, height * 0.8 + fs);
  pop();
}

// 前進時顯示區域名稱
function drawBanner() {
  if (!banner) {
    return;
  }
  const a = (millis() - banner.t) / 2400;
  if (a > 1) {
    return;
  }
  const al = a < 0.12 ? a / 0.12 : a > 0.75 ? (1 - a) / 0.25 : 1;
  const fs = Math.min(minDim() * 0.1, width / (banner.txt.length + 2));
  const y = L.hud + fs * 1.3;
  push();
  noStroke();
  fill(15, 23, 42, 170 * al);
  rect(0, y - fs * 1.05, width, fs * 2.3);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(fs);
  fill(253, 224, 71, 255 * al);
  text(banner.txt, width / 2, y - fs * 0.15);
  textSize(fs * 0.38);
  fill(255, 255, 255, 230 * al);
  text('前進中…', width / 2, y + fs * 0.8);
  pop();
}

function drawHUD() {
  const h = L.hud,
    fs = L.hudFs;
  noStroke();
  fill(15, 23, 42, 235);
  rect(0, 0, width, h);
  const left = timeLeft();
  const ratio = left / qLimit();
  const c =
    ratio > 0.5
      ? lerpColor(color('#facc15'), color('#22c55e'), (ratio - 0.5) * 2)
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
  const ext = quiz[qi] && quiz[qi].extra ? `(+${quiz[qi].extra})` : '';
  text(state === 'walk' ? '前進中' : state === 'finale' ? '完成！' : `${Math.ceil(left)}秒${ext}`, width / 2, h / 2 - 2);
  fill('#fde047');
  textAlign(RIGHT, CENTER);
  text(`${score}分`, width - 10, h / 2 - 2);
  textStyle(NORMAL);
}

function drawQuestion() {
  noStroke();
  fill(15, 23, 42, 225);
  stroke(56, 189, 248, 150);
  strokeWeight(2);
  rect(L.qx, L.qy, L.qw, L.qh, 12);
  noStroke();
  fill(255);
  textStyle(BOLD);
  textSize(L.qFont);
  textAlign(LEFT, TOP);
  L.qLines.forEach((ln, i) => text(ln, L.qx + L.qFont * 0.5, L.qy + L.qFont * 0.4 + i * L.qFont * 1.3));
  textStyle(NORMAL);
}

function drawFloaters() {
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i],
      a = (millis() - f.t) / 1200;
    if (a > 1) {
      floaters.splice(i, 1);
      continue;
    }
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
  const w = width * 0.96,
    x = (width - w) / 2;
  let fs = constrain(minDim() * 0.042, 16, 26) * FONT_SCALE;
  let lines, ts, h;
  push();
  for (let k = 0; k < 60; k++) {
    ts = Math.min(fs * 1.3, (w - fs * 1.2) / 6.5);
    textSize(fs);
    lines = [];
    if (!fb.correct) {
      wrapText('正解：' + q.correctText, w - fs * 1.2).forEach((s) => lines.push({ s, c: '#4ade80', b: true }));
    }
    if (q.exp) {
      wrapText('說明：' + q.exp, w - fs * 1.2).forEach((s) => lines.push({ s, c: '#e2e8f0', b: false }));
    }
    h = ts * 1.5 + lines.length * fs * 1.35 + (fb.correct ? fs * 0.6 : fs * 2.2);
    if (h <= height * 0.8 || fs <= 12) {
      break;
    }
    fs *= 0.93;
  }
  const y = height - h - 8;
  noStroke();
  fill(0, 120);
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
  text(fb.correct ? `切割成功！ +${SCORE_EACH}` : fb.timeout ? '時間到！' : '切錯了！', x + fs * 0.6, y + ts * 0.3);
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

// 成績上傳：隨機錯開、失敗自動重試（後端以紀錄ID去除重複，不會重複記分）
async function uploadScore() {
  if (!SCRIPT_URL) {
    upload = 'none';
    return;
  }
  const tk = attemptId;
  if (upload === 'sending' && uploadToken === tk) {
    return;
  }
  uploadToken = tk;
  const setUp = (v) => {
    if (uploadToken === tk) {
      upload = v;
    }
  };
  setUp('sending');
  history = null;
  const payload = JSON.stringify({
    id: attemptId,
    token,
    cls: student.cls,
    seat: student.seat,
    name: student.name,
    score,
    correct: correctCount,
    total: quiz.length,
    full: quiz.length * SCORE_EACH,
    seconds: Math.round((endTime - startTime) / 1000),
    wrong: results
      .map((r, i) => (r.correct ? null : `${i + 1}.${r.q.slice(0, 15)}`))
      .filter(Boolean)
      .join('；'),
  });
  await sleep(Math.random() * 1500);
  for (let i = 0; i < 5; i++) {
    if (i > 0) {
      await sleep(1500 * i + Math.random() * 2500);
    }
    try {
      const d = await fetchJSON(SCRIPT_URL, { method: 'POST', body: payload }, 20000);
      if (d && (d.error === 'expired' || d.error === 'code')) {
        setUp('expired');
        return;
      }
      if (d && d.ok) {
        if (uploadToken === tk && d.count) {
          history = { count: d.count, best: d.best };
        }
        setUp('ok');
        return;
      }
    } catch (e) {
      /* 重試 */
    }
  }
  // 最後手段：部分瀏覽器讀不到回應，改用 no-cors 送出
  try {
    await fetch(SCRIPT_URL, { method: 'POST', mode: 'no-cors', body: payload });
    setUp('maybe');
  } catch (e) {
    setUp('fail');
  }
}

// ---------------- 結果畫面 ----------------
function uploadText() {
  return (
    {
      none: ['未設定雲端，請截圖繳交', '#94a3b8'],
      sending: ['成績上傳中，請稍候…', '#fde047'],
      expired: ['✗ 作答時間超過老師規定的上限，成績未記錄', '#f87171'],
      ok: [history ? `✓ 已上傳・第 ${history.count} 次練習・最高 ${history.best} 分` : '✓ 成績已上傳', '#4ade80'],
      maybe: ['成績已送出，建議截圖備查', '#a3e635'],
      fail: ['✗ 上傳失敗，請重新上傳或截圖', '#f87171'],
    }[upload] || ['', '#fff']
  );
}

function drawEnd() {
  const w = width * 0.94,
    x = (width - w) / 2,
    cx = width / 2;
  const full = quiz.length * SCORE_EACH;
  const secs = Math.round((endTime - startTime) / 1000);
  const acc = shots ? Math.round((hits / shots) * 100) : 0;
  const grade =
    score === full ? '滿分神射手！' : score >= full * 0.8 ? '優秀射手！' : score >= full * 0.6 ? '合格，再加油！' : '需要再複習喔！';
  const [upTxt, upCol] = uploadText();

  // 版面計算：字放大，放不下時縮小
  let fs = Math.min(constrain(minDim() * 0.036, 14, 22) * FONT_SCALE, width / 11);
  let H;
  for (let k = 0; k < 60; k++) {
    textSize(fs);
    H = {
      who: wrapText(`${student.cls}班 ${student.seat}號 ${student.name}`, w),
      stat: wrapText(
        `答對 ${correctCount}/${quiz.length} 題・命中率 ${acc}%・用時 ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`,
        w,
      ),
      stamp: wrapText(finishStamp, w),
      up: wrapText(upTxt, w),
    };
    H.score = Math.min(fs * 2.4, (width * 0.9) / 4.5);
    H.h =
      fs * 1.5 + H.who.length * fs * 1.3 + H.score * 1.2 + fs * 1.4 + (H.stat.length + H.stamp.length + H.up.length) * fs * 1.3 + fs * 0.6;
    if (H.h <= height * 0.55 || fs <= 12) {
      break;
    }
    fs *= 0.93;
  }

  let y = 10;
  noStroke();
  textAlign(CENTER, TOP);
  textStyle(BOLD);
  fill('#fde047');
  textSize(fs * 1.2);
  text('測驗結果', cx, y);
  y += fs * 1.5;
  fill(255);
  textSize(fs);
  H.who.forEach((s) => {
    text(s, cx, y);
    y += fs * 1.3;
  });
  fill(score === full ? '#fde047' : '#38bdf8');
  textSize(H.score);
  text(`${score}/${full}`, cx, y);
  y += H.score * 1.2;
  fill('#f1f5f9');
  textSize(fs);
  text(grade, cx, y);
  y += fs * 1.4;
  textStyle(NORMAL);
  fill('#cbd5e1');
  H.stat.forEach((s) => {
    text(s, cx, y);
    y += fs * 1.3;
  });
  fill('#94a3b8');
  H.stamp.forEach((s) => {
    text(s, cx, y);
    y += fs * 1.3;
  });
  textStyle(BOLD);
  fill(upCol);
  H.up.forEach((s) => {
    text(s, cx, y);
    y += fs * 1.3;
  });
  y += fs * 0.6;

  // 作答明細（可捲動）
  const bh = Math.min(fs * 2, height * 0.09);
  const listTop = y,
    listBot = height - bh - 18;
  const rf = Math.max(12, fs * 0.85),
    pad = rf * 0.6;
  textSize(rf);
  const rows = results.map((r, i) => {
    const lines = [];
    textStyle(BOLD);
    wrapText(`${r.correct ? '✓' : '✗'} 第${i + 1}題 ${r.q}`, w - pad * 2).forEach((s) =>
      lines.push({ s, c: r.correct ? '#4ade80' : '#f87171', b: true }),
    );
    textStyle(NORMAL);
    if (!r.correct) {
      wrapText('你的答案：' + r.chosen, w - pad * 2).forEach((s) => lines.push({ s, c: '#fca5a5', b: false }));
      wrapText('正解：' + r.answer, w - pad * 2).forEach((s) => lines.push({ s, c: '#86efac', b: false }));
      if (r.exp) {
        wrapText('說明：' + r.exp, w - pad * 2).forEach((s) => lines.push({ s, c: '#cbd5e1', b: false }));
      }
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
    fill('#94a3b8');
    textAlign(CENTER, BOTTOM);
    textSize(Math.max(12, rf * 0.6));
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
  player.s = 0;
  particles = [];
  layoutAll();
}

// ---------------- 粒子 / 準星 ----------------
function burst(x, y, n, c, sp) {
  for (let i = 0; i < n; i++) {
    const a = random(TWO_PI),
      v = random(0.5, 1) * sp;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: random(25, 45), max: 45, c, s: random(3, 7), g: 0.15 });
  }
}

function smoke(x, y, n) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x: x + random(-6, 6),
      y,
      vx: random(-0.4, 0.4),
      vy: random(-1.4, -0.6),
      life: random(50, 80),
      max: 80,
      c: [148, 163, 184],
      s: random(10, 18),
      g: -0.005,
      smoke: true,
    });
  }
}

function updateAndDrawParticles() {
  const dt = Math.min(3, deltaTime / 16.67);
  noStroke();
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.g * dt;
    p.life -= dt;
    if (p.life <= 0 || p.y > height + 20) {
      particles.splice(i, 1);
      continue;
    }
    if (p.smoke) {
      fill(p.c[0], p.c[1], p.c[2], 70 * (p.life / p.max));
      circle(p.x, p.y, p.s * (2 - p.life / p.max));
    } else {
      fill(p.c[0], p.c[1], p.c[2], 255 * Math.min(1, p.life / 20));
      circle(p.x, p.y, p.s);
    }
  }
}

function drawCrosshair() {
  const usingMouse = lastMouseMove > lastTouch + 600 && millis() - lastMouseMove < 4000;
  if ((state === 'walk' || state === 'play' || state === 'cutting' || state === 'feedback') && usingMouse) {
    noCursor();
    const r = 18;
    push();
    translate(mouseX, mouseY);
    noFill();
    stroke(0, 160);
    strokeWeight(5);
    circle(0, 0, r * 2);
    stroke('#f87171');
    strokeWeight(2);
    circle(0, 0, r * 2);
    line(-r - 8, 0, -6, 0);
    line(6, 0, r + 8, 0);
    line(0, -r - 8, 0, -6);
    line(0, 6, 0, r + 8);
    noStroke();
    fill('#ef4444');
    circle(0, 0, 4);
    pop();
  } else {
    cursor(ARROW);
  }
}

// ---------------- 輸入處理（滑鼠 + 觸控）----------------
function onCanvas(e) {
  return !e || !e.target || e.target === cnv.elt;
}

function handlePress(x, y) {
  const now = millis();
  if (now - lastPress < 300) {
    return;
  }
  lastPress = now;
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      initAudio();
      b.cb();
      return;
    }
  }
  if (state === 'play') {
    fire(x, y);
  } else if (state === 'feedback') {
    if (!fb.correct && now - fb.t > 700) {
      nextQuestion();
    }
  } else if (state === 'end') {
    dragY = y;
  }
}

function mousePressed(e) {
  if (!onCanvas(e)) {
    return;
  }
  handlePress(mouseX, mouseY);
  return false;
}

function touchStarted(e) {
  if (!onCanvas(e)) {
    return;
  }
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

function mouseDragged(e) {
  if (!onCanvas(e)) {
    return;
  }
  dragTo(mouseY);
  return false;
}
function touchMoved(e) {
  if (!onCanvas(e)) {
    return;
  }
  const p = touches && touches.length ? touches[0] : { y: mouseY };
  dragTo(p.y);
  return false;
}
function mouseReleased() {
  dragY = null;
}
function touchEnded(e) {
  dragY = null;
  if (!onCanvas(e)) {
    return;
  }
  return false;
}
function mouseMoved() {
  lastMouseMove = millis();
}
function mouseWheel(e) {
  if (state === 'end') {
    endScroll = constrain(endScroll + e.delta, 0, endMaxScroll);
    return false;
  }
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
function wrapText(src, maxW) {
  const tokens = String(src).match(/[A-Za-z0-9.()%:/]+|[\s\S]/g) || [];
  const lines = [];
  let cur = '';
  for (const tk of tokens) {
    const test = cur + tk;
    if (textWidth(test) > maxW && cur.length > 0) {
      lines.push(cur.trimEnd());
      cur = tk.trim() ? tk : '';
    } else {
      cur = test;
    }
  }
  if (cur) {
    lines.push(cur);
  }
  return lines;
}

// ---------------- 音效（Web Audio 即時合成）----------------
function initAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      return;
    }
    actx = new AC();
    const len = Math.floor(actx.sampleRate * 0.12);
    noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
  }
  if (actx.state === 'suspended') {
    actx.resume();
  }
}

function tone(freq, dur, type = 'square', vol = 0.1) {
  if (!actx || !soundOn) {
    return;
  }
  const t = actx.currentTime;
  const o = actx.createOscillator(),
    g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(actx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function sndShot() {
  if (!actx || !soundOn || !noiseBuf) {
    return;
  }
  const src = actx.createBufferSource(),
    g = actx.createGain();
  src.buffer = noiseBuf;
  g.gain.value = 0.35;
  src.connect(g);
  g.connect(actx.destination);
  src.start();
  tone(110, 0.08, 'sine', 0.2);
}

function sndLaser() {
  if (!actx || !soundOn) {
    return;
  }
  const t = actx.currentTime;
  const o = actx.createOscillator(),
    g = actx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(1600, t);
  o.frequency.exponentialRampToValueAtTime(240, t + 0.25);
  g.gain.setValueAtTime(0.1, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  o.connect(g);
  g.connect(actx.destination);
  o.start(t);
  o.stop(t + 0.3);
}

// 切割聲：帶通濾波的噪音（嘶嘶聲）＋高頻嗡鳴
function sndCut(dur) {
  if (!actx || !soundOn || !noiseBuf) {
    return;
  }
  const t = actx.currentTime;
  const src = actx.createBufferSource(),
    f = actx.createBiquadFilter(),
    g = actx.createGain();
  src.buffer = noiseBuf;
  src.loop = true;
  f.type = 'bandpass';
  f.frequency.value = 3000;
  f.Q.value = 1.5;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.05);
  g.gain.setValueAtTime(0.25, t + dur - 0.1);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(actx.destination);
  src.start(t);
  src.stop(t + dur + 0.05);
  tone(2200, dur, 'sine', 0.03);
}
