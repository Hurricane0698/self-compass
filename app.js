import { types, instincts, wingNotes, bonusQuestions } from './content.js';
import { reports } from './reports.js';
import {
  choices, pageSize, maxScore, closeGap, questionSets, centers,
  validAnswer, validBonusAnswer, rankScores, getWings, getTritype,
  isExtremeFlat, getBonusEasterEgg, buildShareHash, parseShareHash, getPairDynamic,
} from './scoring.js';
import { downloadPosterPng } from './poster.js';

const storageKey = 'inner-compass-v2';
const byId = (id) => document.getElementById(id);

const views = {
  home: byId('home-view'),
  quiz: byId('quiz-view'),
  report: byId('report-view'),
};
const quizForm = byId('quiz-form');
const questionList = byId('questions');
const quizError = byId('quiz-error');
const aboutDialog = byId('about-dialog');
const resetDialog = byId('reset-dialog');
const posterDialog = byId('poster-dialog');

const DEMO_RANKED = [
  { group: '5', score: 28 }, { group: '3', score: 24 }, { group: '4', score: 23 },
  { group: '1', score: 21 }, { group: '2', score: 17 }, { group: '9', score: 16 },
  { group: '6', score: 15 }, { group: '7', score: 12 }, { group: '8', score: 10 },
];
const DEMO_INSTINCT = [
  { group: 'sp', score: 27 }, { group: 'sx', score: 18 }, { group: 'so', score: 12 },
];
const DEMO_BONUS = { 'bonus-0': 'supply', 'bonus-1': 'tabs', 'bonus-2': 'fortress' };
const FAN_TRIOS = [
  ['6', '5', '7'],
  ['1', '9', '8'],
  ['4', '2', '3'],
];
let fanIdx = 0;

function renderHeroFan() {
  const stage = byId('hero-fan');
  if (!stage) return;
  const trio = FAN_TRIOS[fanIdx % FAN_TRIOS.length];
  const positions = ['is-left', 'is-center', 'is-right'];
  stage.innerHTML = trio.map((g, idx) => {
    const c = reports[g].characters[0];
    return `<button type="button" class="fan-card ${positions[idx]}" data-action="demo-type" data-type="${g}">
      <div class="fan-card-top"><span>NO. 0${g}</span><span>${types[g].name}</span></div>
      <img src="${c.image}" alt="${g}号 ${c.name}">
      <div class="fan-card-foot"><strong>${c.name}</strong><span>${c.work.replace(/[《》]/g, '')}</span></div>
    </button>`;
  }).join('');
}

function renderHomeRoster() {
  const roster = byId('home-roster');
  if (!roster) return;
  roster.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((g) => {
    const c = reports[g].characters[0];
    return `<button type="button" class="roster-chip" data-action="demo-type" data-type="${g}" title="点击预览 ${g}号 ${reports[g].archetype}">
      <img src="${c.image}" alt="${c.name}" decoding="async">
      <span class="roster-chip-num">0${g} · ${types[g].name}</span>
      <span class="roster-chip-name">${c.name}</span>
    </button>`;
  }).join('');
}

const friendCode = parseShareHash(window.location.hash);

function bonusTotalItems() {
  return questionSets.instinct.length + bonusQuestions.length;
}

function pageCount(mode) {
  if (mode === 'instinct') return Math.ceil(questionSets.instinct.length / pageSize) + 1;
  return Math.ceil(questionSets.main.length / pageSize);
}

function emptyState() {
  return {
    view: 'home',
    mode: 'main',
    demo: false,
    readType: null,
    charaIdx: 0,
    page: { main: 0, instinct: 0 },
    answers: { main: {}, instinct: {}, bonus: {} },
  };
}

function readState() {
  const state = emptyState();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved) return state;
    for (const { id } of questionSets.main) {
      const val = saved.answers?.main?.[id];
      if (validAnswer(val)) state.answers.main[id] = val;
    }
    for (const { id } of questionSets.instinct) {
      const val = saved.answers?.instinct?.[id];
      if (validAnswer(val)) state.answers.instinct[id] = val;
    }
    for (const { id } of bonusQuestions) {
      const val = saved.answers?.bonus?.[id];
      if (validBonusAnswer(id, val)) state.answers.bonus[id] = val;
    }
    for (const mode of ['main', 'instinct']) {
      const page = saved.page?.[mode];
      if (Number.isInteger(page)) state.page[mode] = Math.max(0, Math.min(page, pageCount(mode) - 1));
    }
    const mainDone = rankScores(questionSets.main, state.answers.main);
    if (saved.view === 'quiz') {
      state.view = 'quiz';
      state.mode = saved.mode === 'instinct' && mainDone ? 'instinct' : 'main';
    }
    if (saved.view === 'report' && mainDone) state.view = 'report';
    if (Object.hasOwn(types, saved.readType)) state.readType = saved.readType;
  } catch {
    // Continue safely if storage is blocked or corrupt.
  }
  return state;
}

let state = readState();
let serialClicks = 0;
let activePosterPayload = null;
const themeStorageKey = 'inner-compass-theme';

function applyTheme(theme) {
  const isDark = theme === 'dark';
  if (isDark) document.body.dataset.theme = 'dark';
  else document.body.removeAttribute('data-theme');
  const btn = byId('theme-toggle');
  if (btn) {
    btn.textContent = isDark ? '浅色' : '暗色';
    btn.setAttribute('aria-pressed', String(isDark));
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', isDark ? '#131417' : '#f7f7f4');
  try {
    localStorage.setItem(themeStorageKey, isDark ? 'dark' : 'light');
  } catch {
    // Ignore if storage unavailable.
  }
}

try {
  applyTheme(localStorage.getItem(themeStorageKey) === 'dark' ? 'dark' : 'light');
} catch {
  applyTheme('light');
}

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      view: state.demo ? 'home' : state.view,
      mode: state.mode,
      readType: state.demo ? null : state.readType,
      page: state.page,
      answers: state.answers,
    }));
  } catch {
    // Session works in memory even if localStorage is disabled.
  }
}

function setStressMode(enabled, bannerText = '') {
  document.body.classList.toggle('stress-mode', enabled);
  const banner = byId('stress-banner');
  banner.hidden = !enabled;
  if (enabled && bannerText) byId('stress-banner-text').textContent = bannerText;
}

function activeData() {
  if (state.demo) {
    return {
      ranked: DEMO_RANKED,
      instinctRanked: DEMO_INSTINCT,
      bonusAnswers: DEMO_BONUS,
    };
  }
  return {
    ranked: rankScores(questionSets.main, state.answers.main),
    instinctRanked: rankScores(questionSets.instinct, state.answers.instinct),
    bonusAnswers: state.answers.bonus,
  };
}

function show(view, focus = true) {
  state.view = view;
  const isReport = view === 'report';
  byId('report-nav').hidden = !isReport;
  byId('header-serial').hidden = !isReport;
  byId('header-pdf').hidden = !isReport;
  byId('header-poster').hidden = !isReport;

  if (!isReport) {
    document.body.removeAttribute('data-center');
    setStressMode(false);
  }
  if (view === 'quiz') renderQuiz();
  if (view === 'report') renderReport();
  if (view === 'home') renderHome();

  for (const [name, el] of Object.entries(views)) el.hidden = name !== view;
  saveState();
  if (focus) {
    const target = byId(view + '-title');
    if (target) target.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function renderHome() {
  const complete = Boolean(rankScores(questionSets.main, state.answers.main));
  const started = Object.keys(state.answers.main).length > 0;
  byId('start-button').textContent = complete ? '查看我的结果' : started ? '继续测试' : '开始测试';
  byId('home-reset').hidden = !started;

  const invite = byId('friend-invite-banner');
  if (friendCode) {
    const rep = reports[friendCode.main];
    invite.hidden = false;
    invite.innerHTML = `<strong>好友相性邀请</strong>：对方测试结果为 <strong>${friendCode.main}号 · ${rep.archetype}（${friendCode.code}）</strong>。完成你的测试后将自动解锁双人羁绊对照。`;
  } else {
    invite.hidden = true;
  }
  renderHeroFan();
  renderHomeRoster();
}

function currentQuizItems() {
  const page = state.page[state.mode];
  if (state.mode === 'instinct' && page === pageCount('instinct') - 1) {
    return { kind: 'bonus', items: bonusQuestions };
  }
  const start = page * pageSize;
  return { kind: 'scale', items: questionSets[state.mode].slice(start, start + pageSize) };
}

function updateProgress() {
  const isInstinct = state.mode === 'instinct';
  const answered = isInstinct
    ? Object.keys(state.answers.instinct).length + Object.keys(state.answers.bonus).length
    : Object.keys(state.answers.main).length;
  const total = isInstinct ? bonusTotalItems() : questionSets.main.length;
  byId('quiz-count').textContent = `已答 ${answered} / ${total}`;
  const bar = byId('progress-bar');
  bar.setAttribute('aria-valuemax', total);
  bar.setAttribute('aria-valuenow', answered);
  byId('progress-fill').style.transform = `scaleX(${answered / total})`;
}

function renderQuiz() {
  const isInstinct = state.mode === 'instinct';
  const page = state.page[state.mode];
  const pages = pageCount(state.mode);
  const { kind, items } = currentQuizItems();
  const mainDone = Boolean(rankScores(questionSets.main, state.answers.main));

  byId('quiz-kind').textContent = kind === 'bonus'
    ? 'BONUS EASTER EGG // 番外情境彩蛋 · 3 题'
    : isInstinct
      ? 'INSTINCT ADD-ON // 本能偏好加测 · 18+3 题'
      : 'MAIN ASSESSMENT // 九型人格主测 · 54 题';
  byId('quiz-title').textContent = kind === 'bonus'
    ? '最后 3 道番外情境：抽取你的隐藏称号'
    : isInstinct
      ? '你的注意力平时最先落在哪里？'
      : '凭第一直觉，选出最像平时你的程度';
  byId('quiz-instructions').textContent = kind === 'bonus'
    ? '这 3 题不计入九型与本能分数，专门决定附加题掉落的隐藏称号与黑幽默附注。'
    : isInstinct
      ? '按你一贯的真实习惯作答，尽量少选中间项；最后一页解锁 3 道二次元番外彩蛋。'
      : '请按「长期真实惯性」而非「理想中的自己」作答；读完有点心虚的句子往往最准，尽量少选中间项。';

  byId('quiz-page').textContent = `第 ${page + 1} / ${pages} 页`;
  byId('quiz-back').textContent = page > 0 ? '上一页' : isInstinct ? '回到结果' : '返回首页';
  byId('quiz-next').textContent = page + 1 < pages ? '下一页' : isInstinct ? '解锁本能与彩蛋' : '生成深度报告';
  byId('quiz-return').hidden = !mainDone;
  quizError.textContent = '';

  if (kind === 'bonus') {
    questionList.innerHTML = items.map((q, i) => `
      <fieldset class="question is-bonus" id="question-${q.id}">
        <legend class="question-legend">
          <span class="question-num">B${i + 1}</span>
          <span><span class="question-tag">${q.tag}</span>${q.text}</span>
        </legend>
        <div class="question-options is-bonus-grid">
          ${q.options.map((opt) => `
            <label class="opt-label">
              <input type="radio" name="${q.id}" value="${opt.value}" data-bonus="1"${state.answers.bonus[q.id] === opt.value ? ' checked' : ''}>
              <span>${opt.label}</span>
            </label>`).join('')}
        </div>
      </fieldset>`).join('');
  } else {
    const answers = state.answers[state.mode];
    questionList.innerHTML = items.map(({ id, text }, index) => `
      <fieldset class="question" id="question-${id}">
        <legend class="question-legend">
          <span class="question-num">${String(page * pageSize + index + 1).padStart(2, '0')}</span>
          <span>${text}</span>
        </legend>
        <div class="question-options">
          ${choices.map((label, idx) => {
            const val = idx + 1;
            return `<label class="opt-label">
              <input type="radio" name="${id}" value="${val}"${answers[id] === val ? ' checked' : ''}>
              <span>${label}</span>
            </label>`;
          }).join('')}
        </div>
      </fieldset>`).join('');
  }
  updateProgress();
}

function buildPosterPayload(group, ranked, instinctRanked, bonusInfo, charaIdx = 0) {
  const rep = reports[group];
  const activeChara = rep.characters[charaIdx % rep.characters.length];
  const wings = getWings(ranked, group);
  const tritype = getTritype(ranked);
  const wingLabel = wings[0].score === wings[1].score ? `${group}w${wings[0].group}/${wings[1].group}` : `${group}w${wings[0].group}`;
  const instCode = instinctRanked?.[0]?.group ?? 'xx';
  const instLabel = bonusInfo.subtypeKey ? `${bonusInfo.subtypeKey} ${bonusInfo.subtype.title}` : '待解锁本能副型';
  const triCode = tritype.map(({ leaders }) => leaders[0].group).join('');
  const serial = `NO. 0${group}-W${wings[0].group}-${instCode.toUpperCase()}`;

  return {
    group,
    center: types[group].center,
    plate: activeChara.image,
    activeChara: `${activeChara.name} · ${activeChara.work.replace(/[《》]/g, '')}`,
    serial,
    title: `${group}号 · ${rep.archetype}`,
    formula: `${wingLabel} · ${instLabel} · TRITYPE ${triCode}`,
    note: bonusInfo.unlocked
      ? `${rep.fieldNote} 隐藏称号「${bonusInfo.title}」已解锁。`
      : rep.fieldNote,
    characters: rep.characters.slice(0, 4).map((c) => c.name).join(' / '),
    bonusBadge: bonusInfo.unlocked ? `BONUS // ${bonusInfo.title}` : 'INNER COMPASS // ENNEAGRAM',
  };
}

function renderReport() {
  const { ranked, instinctRanked, bonusAnswers } = activeData();
  if (!ranked) {
    show('home');
    return;
  }

  const mainLeader = ranked[0].group;
  if (!state.readType || !Object.hasOwn(types, state.readType)) state.readType = mainLeader;
  const group = state.readType;
  const rep = reports[group];
  const typeMeta = types[group];
  const scoreMap = Object.fromEntries(ranked.map(({ group: g, score }) => [g, score]));
  const highest = ranked[0].score;
  const leaders = ranked.filter(({ score }) => score === highest);
  const close = ranked.filter(({ score }) => score < highest && highest - score <= closeGap);
  const wings = getWings(ranked, group);
  const wingPair = `${group}w${wings[0].group}`;
  const wingTie = wings[0].score === wings[1].score;
  const wingClose = wings[0].score - wings[1].score <= closeGap;
  const tritype = getTritype(ranked);
  const tritypeLeaders = new Set(tritype.flatMap(({ leaders: list }) => list.map(({ group: g }) => g)));
  const triString = tritype.map(({ leaders: list }) => list.map(({ group: g }) => g).join('/')).join('');
  const flatEasterEgg = isExtremeFlat(ranked);
  const bonusInfo = getBonusEasterEgg(group, instinctRanked, bonusAnswers);
  const activeChara = rep.characters[state.charaIdx % rep.characters.length];

  document.body.dataset.center = typeMeta.center;
  const centerInfo = centers.find((c) => c.id === typeMeta.center);
  activePosterPayload = buildPosterPayload(group, ranked, instinctRanked, bonusInfo, state.charaIdx);

  byId('header-serial').textContent = activePosterPayload.serial;
  if (document.body.classList.contains('stress-mode')) {
    byId('stress-banner-text').textContent = rep.stressBanner;
  }

  const demoStrip = state.demo
    ? `<div class="demo-strip"><div class="wrap demo-strip-inner">
        <span>当前为「5号 · 5w4 · sp5 · 531」完整示例预览，不会覆盖你的答题进度。</span>
        <button type="button" data-action="exit-demo">开始我的正式测试</button>
      </div></div>`
    : '';

  let pairStrip = '';
  if (friendCode && !state.demo) {
    const [pairTitle, pairDesc] = getPairDynamic(mainLeader, friendCode.main);
    pairStrip = `<div class="pair-strip"><div class="wrap"><div class="pair-strip-inner">
      <div>
        <span class="pair-strip-title">DUO COMPATIBILITY // 好友双人羁绊对照</span>
        <strong>${pairTitle}（你 ${mainLeader}号 × 好友 ${friendCode.main}号 ${reports[friendCode.main].archetype}）</strong>
        <p style="margin:4px 0 0; font-size:14px; color:var(--ink-secondary);">${pairDesc}</p>
      </div>
    </div></div></div>`;
  }

  const flatNote = flatEasterEgg
    ? `<div class="inspection-slip" style="border-left-color:var(--accent); background:var(--accent-tint);">
        <div class="inspection-slip-label" style="color:var(--accent);">RARE ANOMALY // 观测器过载 · 薛定谔的旅人</div>
        <p>你的九型最高分与最低分极差不超过 2 分！触发隐藏彩蛋：你像一台拒绝被单一标签归档的全频段观测器。建议直接点击下方 3×3 矩阵，挑最戳中你当下状态的类型阅读。</p>
      </div>`
    : '';

  const tieCandidates = ranked.filter(({ score }) => highest - score <= closeGap).slice(0, 3);
  const showTieBreaker = !state.demo && tieCandidates.length > 1 && !flatEasterEgg;
  const tieBreakerHtml = showTieBreaker
    ? `<div class="tiebreaker-box">
        <div class="tiebreaker-head">
          <span>CALIBRATION // 接近型 15 秒动机校验</span>
          <strong>你的 ${tieCandidates.map(({ group: g, score }) => `${g}号（${score}分）`).join(' 与 ')} 分差 ≤ 2 分——点选最戳中你底层恐惧的一句校准主型：</strong>
        </div>
        <div class="tiebreaker-grid">
          ${tieCandidates.map(({ group: g, score }) => `
            <button type="button" class="tie-opt ${g === group ? 'active' : ''}" data-action="pick-type" data-type="${g}">
              <span class="tie-opt-top"><strong>0${g} ${types[g].name} · ${reports[g].archetype}</strong><span>${score} / ${maxScore}</span></span>
              <span class="tie-opt-desc">${types[g].coreCheck}</span>
            </button>`).join('')}
        </div>
      </div>`
    : '';

  const viewingOtherNote = group !== mainLeader
    ? `<p class="close-note">当前展示 <strong>${group}号</strong>（你的原始最高分为 ${mainLeader}号 · ${highest} 分） · <button class="btn-text" type="button" data-action="pick-type" data-type="${mainLeader}" style="text-decoration:underline;">切回原始最高分</button></p>`
    : '';

  const bonusSectionHtml = bonusInfo.unlocked
    ? `<div class="easter-panel">
        <div class="easter-stamp">BONUS UNLOCKED // ${bonusInfo.subtypeKey.toUpperCase()}</div>
        <h3 class="easter-title">隐藏称号：${bonusInfo.title}</h3>
        <div class="easter-meta">本能主副型：${bonusInfo.subtypeKey}（${bonusInfo.subtype.title}） · 回血回路：${bonusInfo.rechargeTag}</div>
        <p><strong>掉落道具：${bonusInfo.item}</strong>——${bonusInfo.effect}</p>
        <p><strong>凌晨两点观测：</strong>${bonusInfo.nightNote}</p>
        <div class="instinct-bars">
          ${instinctRanked.map(({ group: g, score }) => `
            <div class="instinct-row">
              <strong>${instincts[g].name} · ${instincts[g].short}</strong>
              <div class="instinct-track"><div class="instinct-fill" style="width:${(score / maxScore) * 100}%"></div></div>
              <span style="font-family:var(--mono); text-align:right;">${score}/${maxScore}</span>
            </div>`).join('')}
        </div>
        <div class="worldline-grid">
          <div class="worldline-item">
            <h4>压力黑化线（${group} → 不健康 ${rep.stressTo}）</h4>
            <p>${rep.stressDesc}</p>
          </div>
          <div class="worldline-item">
            <h4>高阶进化线（${group} → 健康 ${rep.growthTo}）</h4>
            <p>${rep.growthDesc}</p>
          </div>
        </div>
        ${state.demo ? '' : `<div style="margin-top:1.25rem;"><button class="btn-sharp btn-sharp-ghost" type="button" data-action="edit-instinct">修改附加题与彩蛋答案</button></div>`}
      </div>`
    : `<div class="easter-panel">
        <div class="easter-stamp">LOCKED // 待解锁</div>
        <h3 class="easter-title">解锁你的本能「表里世界线」与隐藏称号</h3>
        <div class="easter-meta">18 道本能偏好题（SP / SO / SX）+ 3 道二次元番外情境题 · 约 3 分钟</div>
        <p>${rep.worldlineExample}</p>
        <div class="worldline-grid">
          <div class="worldline-item">
            <h4>压力黑化线（${group} → 不健康 ${rep.stressTo}）</h4>
            <p>${rep.stressDesc}</p>
          </div>
          <div class="worldline-item">
            <h4>高阶进化线（${group} → 健康 ${rep.growthTo}）</h4>
            <p>${rep.growthDesc}</p>
          </div>
        </div>
        <div style="margin-top:1.35rem;">
          <button class="btn-sharp" type="button" data-action="instinct">${Object.keys(state.answers.instinct).length ? '继续附加题与彩蛋' : '开启附加题解锁彩蛋'}</button>
        </div>
      </div>`;

  views.report.innerHTML = `
    ${demoStrip}
    ${pairStrip}
    ${tieBreakerHtml}
    <section class="report-hero">
      <div class="hero-watermark" aria-hidden="true">${rep.watermark}</div>
      <div class="wrap report-hero-grid">
        <div>
          <div class="eyebrow-row">${typeMeta.center.toUpperCase()} CENTER · ${centerInfo.name}</div>
          <h1 class="report-title" id="report-title" tabindex="-1">${group}号 · <strong>${rep.archetype}</strong></h1>

          <div class="hero-formula">
            <span><b>${wingTie ? `${group}w${wings[0].group}/${wings[1].group}` : wingPair}</b> ${wingTie ? '两翼同分' : '主侧翼'}</span>
            <span>·</span>
            <span><b>${bonusInfo.subtypeKey ? bonusInfo.subtypeKey : '待加测'}</b> ${bonusInfo.subtype ? bonusInfo.subtype.title : '本能副型'}</span>
            <span>·</span>
            <span><b>${triString}</b> 三型架构</span>
            <span>·</span>
            <span>本型得分 <b>${scoreMap[group]} / ${maxScore}</b></span>
          </div>

          <p class="hero-quote">${rep.quote}</p>
          ${flatNote}

          <div class="inspection-slip">
            <div class="inspection-slip-label">出厂检定附注 // FIELD NOTE</div>
            <p id="hero-slip-text">${state.charaIdx === 0 ? rep.fieldNote : activeChara.slip}</p>
          </div>

          <div class="hero-cta-row">
            <a href="#ch-01" class="btn-sharp">阅读完整 7 章解析</a>
            <button type="button" class="btn-sharp btn-sharp-ghost" data-action="toggle-stress">预览压力黑化态（${group}→${rep.stressTo}）</button>
          </div>
          ${viewingOtherNote}
        </div>

        <div class="hero-art-col">
          <div class="art-plate-wrap">
            <div class="art-mat">
              <img class="art-plate" id="hero-chara-img" src="${activeChara.image}" alt="${group}号 同频角色 ${activeChara.name}">
              <button type="button" class="stamp-switch" data-action="switch-chara" title="切换同频动漫角色与封面图">
                <span>SWITCH</span>
                <strong id="stamp-chara-name">${activeChara.name}</strong>
              </button>
            </div>
            <div class="art-caption">
              <span id="caption-chara-role">${activeChara.role}</span>
              <span id="caption-chara-work">${activeChara.name} · ${activeChara.work.replace(/[《》]/g, '')}</span>
            </div>
            <div class="hero-chara-strip" aria-label="切换本型同频角色">
              ${rep.characters.map((c, idx) => `
                <button type="button" class="hero-chara-dot ${idx === state.charaIdx % rep.characters.length ? 'active' : ''}" data-action="select-chara" data-idx="${idx}" data-keep-scroll="1" title="切换为 ${c.name}">
                  <img src="${c.image}" alt="${c.name}">
                  <span>${c.name}</span>
                </button>`).join('')}
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="band-white" id="matrix">
      <div class="wrap">
        <div class="sec-head">
          <div>
            <span class="sec-num">SECTION 00 // PSYCHOMETRIC MATRIX</span>
            <h2 class="sec-title">${leaders.length > 1 ? `你的最高分落在 <strong>${leaders.map(({ group: g }) => `${g}号`).join(' / ')}并列</strong>` : `你的主驱动落在 <strong>${centers.find((c) => c.id === types[mainLeader].center).name} · ${mainLeader}号${types[mainLeader].name}</strong>`}</h2>
          </div>
          <p class="sec-sub">实色块为你的三型高点（${triString}），浅底为其余倾向。点击任意编号可核对摘要或切换完整报告。</p>
        </div>

        <div class="dna-ribbon" aria-label="九型得分分布带">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((g) => {
            const pct = Math.round((scoreMap[g] / maxScore) * 100);
            const isTri = tritypeLeaders.has(g);
            const cls = isTri ? `is-${types[g].center}` : '';
            return `<button type="button" class="dna-slot ${cls} ${g === group ? 'is-active' : ''}" data-action="peek-type" data-type="${g}">
              <div class="dna-bar-track"><div class="dna-bar-fill" style="height:${pct}%"></div></div>
              <span class="dna-label">${g} · ${scoreMap[g]}</span>
            </button>`;
          }).join('')}
        </div>

        <div class="matrix-grid">
          ${centers.map((c) => `
            <div>
              <div class="center-col-head ${c.id}"><span>${c.name}</span><small>${c.focus}</small></div>
              <div class="tile-stack">
                ${c.groups.map((g) => {
                  const isSolid = tritypeLeaders.has(g);
                  const roleHint = g === mainLeader
                    ? '主型 #1'
                    : isSolid
                      ? 'TRITYPE 高点'
                      : g === wings[0].group
                        ? `侧翼 ${wingPair}`
                        : g === rep.stressTo
                          ? '压力线方向'
                          : g === rep.growthTo
                            ? '进化线方向'
                            : reports[g].characters.slice(0, 2).map((ch) => ch.name).join(' / ');
                  return `<button type="button" class="type-tile ${isSolid ? 'solid' : 'muted'}-${c.id}" data-action="peek-type" data-type="${g}" aria-pressed="${g === group}">
                    <span class="tile-num">0${g}</span>
                    <span><span class="tile-name">${types[g].name} · ${reports[g].archetype}</span><span class="tile-tag">${roleHint}</span></span>
                    <span class="tile-score">${scoreMap[g]}</span>
                  </button>`;
                }).join('')}
              </div>
            </div>`).join('')}
        </div>

        <div class="matrix-peek" id="matrix-peek">
          <div><strong>0${group} ${types[group].name}（${scoreMap[group]} / ${maxScore}）</strong><span>${rep.peekNote}</span></div>
          <span style="font-family:var(--mono); font-size:11px;">[ 当前展示此型完整报告 ]</span>
        </div>
      </div>
    </section>

    <section class="band-paper" id="spec">
      <div class="wrap">
        <div class="sec-head">
          <div>
            <span class="sec-num">EXHIBITION LABEL // 人格展签</span>
            <h2 class="sec-title">五条底层出厂参数</h2>
          </div>
        </div>
        <div class="arc-table">
          <div class="arc-row"><div class="arc-key">核心渴望</div><div class="arc-val"><strong>${typeMeta.need}</strong></div></div>
          <div class="arc-row"><div class="arc-key">核心恐惧</div><div class="arc-val">${typeMeta.fear}</div></div>
          <div class="arc-row"><div class="arc-key">侧翼修饰</div><div class="arc-val"><strong>${wingPair}</strong>：${wingNotes[wingPair]}${wingClose ? `（另一翼 ${group}w${wings[1].group} 仅差 ${wings[0].score - wings[1].score} 分：${wingNotes[`${group}w${wings[1].group}`]}）` : ''}</div></div>
          <div class="arc-row"><div class="arc-key">本能与三型</div><div class="arc-val">三型组合 <strong>${triString}</strong>${bonusInfo.subtype ? ` · 主本能 <strong>${bonusInfo.subtypeKey}（${bonusInfo.subtype.title}）</strong>：${bonusInfo.subtype.note}` : ' · 完成附加题后解锁 27 亚型精细刻画。'}</div></div>
          <div class="arc-row"><div class="arc-key">正向动漫对照</div><div class="arc-val">${rep.characters.map((c) => `<strong>${c.name}</strong>（${c.work}）`).join(' · ')}</div></div>
        </div>
      </div>
    </section>

    <section class="band-white">
      <div class="wrap editorial-layout">
        <aside class="chapter-toc" aria-label="章节目录">
          <div class="toc-heading">REPORT INDEX</div>
          <ol>
            <li><a href="#ch-01"><span>01</span> 灵魂底色</a></li>
            <li><a href="#ch-02"><span>02</span> 配方拆解与本能</a></li>
            <li><a href="#ch-03"><span>03</span> 优势与现实盲区</a></li>
            <li><a href="#ch-04"><span>04</span> 关系、友情与组队</a></li>
            <li><a href="#ch-05"><span>05</span> 附加题彩蛋与黑化线</a></li>
            <li><a href="#ch-06"><span>06</span> 动漫同频档案</a></li>
            <li><a href="#ch-07"><span>07</span> 给你的实用支线</a></li>
          </ol>
        </aside>

        <div class="chapters">
          <article class="chapter" id="ch-01">
            <div class="chapter-kicker">CHAPTER 01 // WORLDVIEW</div>
            <h2>为什么你总以这种方式感知世界</h2>
            ${rep.worldview.map((p) => `<p>${p.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</p>`).join('')}
          </article>

          <article class="chapter" id="ch-02">
            <div class="chapter-kicker">CHAPTER 02 // FORMULA BREAKDOWN</div>
            <h2>你的三层修饰：侧翼 · 本能 · 三型</h2>
            <div class="insight-stack">
              <div class="insight-block">
                <h3>侧翼主色 · ${wingPair}（相邻得分：${wings[0].group}号 ${wings[0].score} 分 vs ${wings[1].group}号 ${wings[1].score} 分）</h3>
                <p>${wingNotes[wingPair]}</p>
              </div>
              <div class="insight-block">
                <h3>本能投射领域 · ${bonusInfo.subtype ? `${bonusInfo.subtypeKey} ${bonusInfo.subtype.title}` : '世界线预告'}</h3>
                <p>${bonusInfo.subtype ? bonusInfo.subtype.note : rep.worldlineExample}</p>
              </div>
              <div class="insight-block">
                <h3>Tritype 三型架构 · ${triString}</h3>
                <p>${tritype.map(({ name, leaders: list, score }) => `${name}取 ${list.map(({ group: g }) => `${g}号 ${types[g].name}`).join('/')}（${score}分）`).join('；')}——三个中心共同决定你在情绪、思考与行动上的默认组合拳。</p>
              </div>
            </div>
          </article>

          <article class="chapter" id="ch-03">
            <div class="chapter-kicker">CHAPTER 03 // STRENGTHS &amp; BLIND SPOTS</div>
            <h2>高光优势与容易踩坑的盲区</h2>
            <div class="dual-cols">
              <div class="dual-col strengths">
                <h3>STRENGTHS // 你的底牌</h3>
                <ul>${rep.strengths.map(([t, d]) => `<li><strong>${t}</strong>${d}</li>`).join('')}</ul>
              </div>
              <div class="dual-col blindspots">
                <h3>BLIND SPOTS // 常见翻车现场</h3>
                <ul>${rep.blindSpots.map(([t, d]) => `<li><strong>${t}</strong>${d}</li>`).join('')}</ul>
              </div>
            </div>
          </article>

          <article class="chapter" id="ch-04">
            <div class="chapter-kicker">CHAPTER 04 // BONDS &amp; CO-OP</div>
            <h2>亲密关系、友情与职场组队</h2>
            <p><strong>亲密关系：</strong>${rep.bonds.love}</p>
            <p><strong>友情模式：</strong>${rep.bonds.friend}</p>
            <p><strong>团队协作：</strong>${rep.bonds.work}</p>
          </article>

          <article class="chapter" id="ch-05">
            <div class="chapter-kicker">CHAPTER 05 // BONUS EASTER EGG &amp; DYNAMIC LINES</div>
            <h2>附加题彩蛋与压力 / 进化线</h2>
            ${bonusSectionHtml}
          </article>

          <article class="chapter" id="ch-06">
            <div class="chapter-kicker">CHAPTER 06 // ANIME RESONANCE</div>
            <h2>同频动漫角色档案</h2>
            <p>在 ACGN 作品里，这几位角色身上藏着和你同频的闪光面：</p>
            <div class="chara-list">
              ${rep.characters.map((c, idx) => `
                <div class="chara-card ${idx === state.charaIdx % rep.characters.length ? 'active' : ''}" data-action="select-chara" data-idx="${idx}" role="button" tabindex="0" title="点击将 ${c.name} 设为封面角色">
                  <div class="chara-card-head">
                    <img class="chara-thumb" src="${c.image}" alt="${c.name}" loading="lazy">
                    <div>
                      <div class="chara-role">${c.role}</div>
                      <h3 class="chara-name">${c.name}</h3>
                      <div class="chara-work">${c.work}</div>
                    </div>
                  </div>
                  <p class="chara-desc">${c.desc}</p>
                </div>`).join('')}
            </div>
          </article>

          <article class="chapter" id="ch-07">
            <div class="chapter-kicker">CHAPTER 07 // PRACTICAL QUESTS</div>
            <h2>真正有用的 3 个小练习</h2>
            <div class="insight-stack">
              ${rep.quests.map(([t, d], i) => `
                <div class="insight-block ${i === 2 ? 'warn' : ''}">
                  <h3>${t}</h3>
                  <p>${d}</p>
                </div>`).join('')}
            </div>
          </article>

          <div class="report-footer-actions">
            <button class="btn-sharp" type="button" data-action="print-pdf">保存完整 PDF 报告</button>
            <button class="btn-sharp btn-sharp-ghost" type="button" data-action="open-poster">生成 3:4 档案卡 &amp; 分享相性</button>
            <a class="btn-sharp btn-sharp-ghost star-cta" href="https://github.com/Hurricane0698/self-compass" target="_blank" rel="noreferrer">★ 觉得准？去 GitHub 点颗 Star ↗</a>
            ${state.demo
              ? `<button class="btn-sharp btn-sharp-ghost" type="button" data-action="exit-demo">去做我的正式测试</button>`
              : `<button class="btn-sharp btn-sharp-ghost" type="button" data-action="edit-main">修改主测答案</button>
                 <button class="btn-text" type="button" data-action="reset">重新开始</button>`}
          </div>
        </div>
      </div>
    </section>
  `;
}

function openPosterModal() {
  if (!activePosterPayload) return;
  const p = activePosterPayload;
  byId('poster-status').textContent = '';
  byId('poster-card-preview').innerHTML = `
    <div class="poster-top">
      <span>内在罗盘 · ENNEAGRAM</span>
      <span>${p.serial}</span>
    </div>
    <div class="poster-img-wrap">
      <img src="${p.plate}" alt="${p.title}">
    </div>
    <h3 class="poster-title" id="poster-dialog-title">${p.title}</h3>
    <div class="poster-code">${p.formula}</div>
    <p class="poster-note">${p.note}</p>
    <div class="poster-foot">
      <div>
        <div style="color:#141414; font-weight:600; margin-bottom:2px;">同频：${p.characters}</div>
        <div>${p.bonusBadge}</div>
      </div>
      <div class="poster-stamp-box">0${p.group}</div>
    </div>`;
  posterDialog.showModal();
}

quizForm.addEventListener('change', ({ target }) => {
  if (!target.matches('input[type="radio"]')) return;
  if (target.dataset.bonus) {
    state.answers.bonus[target.name] = target.value;
  } else {
    state.answers[state.mode][target.name] = Number(target.value);
  }
  byId('question-' + target.name)?.classList.remove('question-missing');
  const { kind, items } = currentQuizItems();
  const allDone = items.every(({ id }) =>
    kind === 'bonus' ? validBonusAnswer(id, state.answers.bonus[id]) : validAnswer(state.answers[state.mode][id])
  );
  if (allDone) quizError.textContent = '';
  updateProgress();
  saveState();
});

quizForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const { kind, items } = currentQuizItems();
  const missing = items.filter(({ id }) =>
    kind === 'bonus' ? !validBonusAnswer(id, state.answers.bonus[id]) : !validAnswer(state.answers[state.mode][id])
  );
  if (missing.length) {
    quizError.textContent = `本页还有 ${missing.length} 道题未作答，完成后即可继续。`;
    for (const { id } of missing) byId('question-' + id)?.classList.add('question-missing');
    byId('question-' + missing[0].id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  if (state.page[state.mode] + 1 < pageCount(state.mode)) {
    state.page[state.mode] += 1;
    show('quiz');
    return;
  }
  const ranked = rankScores(questionSets[state.mode], state.answers[state.mode]);
  if (!ranked) {
    const firstMissing = questionSets[state.mode].findIndex(({ id }) => !validAnswer(state.answers[state.mode][id]));
    state.page[state.mode] = Math.floor(firstMissing / pageSize);
    show('quiz');
    return;
  }
  state.demo = false;
  if (state.mode === 'main') {
    state.readType = ranked[0].group;
    state.charaIdx = 0;
  }
  show('report');
  if (state.mode === 'instinct') {
    byId('ch-05')?.scrollIntoView({ behavior: 'smooth' });
  }
});

function launchQuiz(mode, firstPage = false) {
  state.demo = false;
  state.mode = mode;
  if (firstPage) state.page[mode] = 0;
  show('quiz');
}

document.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;

  switch (action) {
    case 'home':
      state.demo = false;
      show('home');
      break;
    case 'about':
      aboutDialog.showModal();
      break;
    case 'toggle-theme':
      applyTheme(document.body.dataset.theme === 'dark' ? 'light' : 'dark');
      break;
    case 'reset':
      resetDialog.returnValue = 'cancel';
      resetDialog.showModal();
      break;
    case 'start':
      state.demo = false;
      if (rankScores(questionSets.main, state.answers.main)) show('report');
      else launchQuiz('main');
      break;
    case 'demo':
      state.demo = true;
      state.readType = '5';
      state.charaIdx = 0;
      show('report');
      break;
    case 'demo-type':
      state.demo = true;
      state.readType = target.dataset.type || '5';
      state.charaIdx = 0;
      show('report');
      break;
    case 'cycle-fan':
      fanIdx = (fanIdx + 1) % FAN_TRIOS.length;
      renderHeroFan();
      break;
    case 'exit-demo':
      state.demo = false;
      if (rankScores(questionSets.main, state.answers.main)) show('report');
      else launchQuiz('main');
      break;
    case 'report':
      state.demo = false;
      show('report');
      break;
    case 'back':
      if (state.page[state.mode] > 0) {
        state.page[state.mode] -= 1;
        show('quiz');
      } else {
        show(state.mode === 'instinct' ? 'report' : 'home');
      }
      break;
    case 'instinct':
      launchQuiz('instinct');
      break;
    case 'edit-instinct':
      launchQuiz('instinct', true);
      break;
    case 'edit-main':
      launchQuiz('main', true);
      break;
    case 'peek-type': {
      const picked = target.dataset.type;
      const { ranked } = activeData();
      const score = ranked.find((item) => item.group === picked)?.score ?? 0;
      const peek = byId('matrix-peek');
      if (peek) {
        peek.innerHTML = `
          <div><strong>0${picked} ${types[picked].name} · ${reports[picked].archetype}（${score} / ${maxScore}）</strong><span>${reports[picked].peekNote}</span></div>
          ${picked === state.readType
            ? `<span style="font-family:var(--mono); font-size:11px;">[ 当前展示此型完整报告 ]</span>`
            : `<button class="btn-sharp btn-sharp-ghost" type="button" data-action="pick-type" data-type="${picked}">切换到 0${picked} 完整报告</button>`}`;
      }
      break;
    }
    case 'pick-type':
      state.readType = target.dataset.type;
      state.charaIdx = 0;
      setStressMode(false);
      renderReport();
      saveState();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    case 'switch-chara':
    case 'select-chara': {
      const rep = reports[state.readType];
      state.charaIdx = action === 'select-chara'
        ? Number(target.dataset.idx)
        : (state.charaIdx + 1) % rep.characters.length;
      const cur = rep.characters[state.charaIdx];
      const imgEl = byId('hero-chara-img');
      if (imgEl) {
        imgEl.src = cur.image;
        imgEl.alt = `${state.readType}号 同频角色 ${cur.name}`;
      }
      byId('stamp-chara-name').textContent = cur.name;
      byId('caption-chara-role').textContent = cur.role;
      byId('caption-chara-work').textContent = `${cur.name} · ${cur.work.replace(/[《》]/g, '')}`;
      byId('hero-slip-text').textContent = cur.slip;
      views.report.querySelectorAll('.chara-card').forEach((card, idx) => {
        card.classList.toggle('active', idx === state.charaIdx);
      });
      views.report.querySelectorAll('.hero-chara-dot').forEach((dot, idx) => {
        dot.classList.toggle('active', idx === state.charaIdx);
      });
      const { ranked, instinctRanked, bonusAnswers } = activeData();
      const bonusInfo = getBonusEasterEgg(state.readType, instinctRanked, bonusAnswers);
      activePosterPayload = buildPosterPayload(state.readType, ranked, instinctRanked, bonusInfo, state.charaIdx);
      if (action === 'select-chara' && !target.dataset.keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    }
    case 'toggle-stress': {
      const rep = reports[state.readType];
      const next = !document.body.classList.contains('stress-mode');
      setStressMode(next, rep.stressBanner);
      break;
    }
    case 'exit-stress':
      setStressMode(false);
      break;
    case 'serial-click': {
      serialClicks += 1;
      if (serialClicks >= 3) {
        serialClicks = 0;
        const rep = reports[state.readType];
        const next = !document.body.classList.contains('stress-mode');
        setStressMode(next, rep.stressBanner);
      }
      break;
    }
    case 'open-poster':
      openPosterModal();
      break;
    case 'print-pdf': {
      const prevTitle = document.title;
      const rep = reports[state.readType];
      if (rep) document.title = `内在罗盘-${state.readType}号-${rep.archetype}-深度报告`;
      const restore = () => {
        document.title = prevTitle;
        window.removeEventListener('afterprint', restore);
      };
      window.addEventListener('afterprint', restore);
      window.print();
      break;
    }
    case 'close-poster':
      posterDialog.close();
      break;
    case 'download-poster':
      if (!activePosterPayload) return;
      byId('poster-status').textContent = '正在生成高清 3:4 PNG…';
      try {
        await downloadPosterPng(activePosterPayload);
        byId('poster-status').textContent = '已下载 inner-compass-type' + activePosterPayload.group + '.png';
      } catch {
        byId('poster-status').textContent = '导出失败：请通过本地/线上 HTTP 服务访问以支持 Canvas 导出。';
      }
      break;
    case 'copy-share': {
      const { ranked, instinctRanked } = activeData();
      const hash = buildShareHash(ranked, instinctRanked);
      const url = `${window.location.origin}${window.location.pathname}${hash}`;
      try {
        await navigator.clipboard.writeText(url);
        byId('poster-status').textContent = '已复制相性分享链接，发给好友测完即可看双人羁绊！';
      } catch {
        byId('poster-status').textContent = `分享链接：${url}`;
      }
      break;
    }
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const el = event.target.closest('[role="button"][data-action]');
  if (!el) return;
  event.preventDefault();
  el.click();
});

resetDialog.addEventListener('close', () => {
  if (resetDialog.returnValue !== 'reset') return;
  state = emptyState();
  saveState();
  launchQuiz('main');
});

show(state.view, false);

// Quietly hydrate live GitHub star count when available
fetch('https://api.github.com/repos/Hurricane0698/self-compass')
  .then((r) => (r.ok ? r.json() : null))
  .then((data) => {
    const count = data?.stargazers_count;
    const badge = byId('star-count');
    if (badge && Number.isInteger(count) && count > 0) {
      badge.textContent = String(count);
      badge.hidden = false;
    }
  })
  .catch(() => {});
