import { types, instincts, bonusQuestions, bonusDrops, nightFlavor, subtypes } from './content.js';

export const choices = ['完全不像我', '较少这样', '看情况居中', '经常这样', '简直是我本人'];
export const pageSize = 6;
export const maxScore = 30;
export const closeGap = 2;

function interleave(bank, order) {
  const itemsPerType = bank[order[0]].questions.length;
  return Array.from({ length: itemsPerType }, (_, round) =>
    order.map((_, position) => {
      const group = order[(position + round * 2) % order.length];
      return { id: group + '-' + round, group, text: bank[group].questions[round] };
    })
  ).flat();
}

export const questionSets = {
  main: interleave(types, [3, 9, 7, 1, 5, 2, 8, 4, 6]),
  instinct: interleave(instincts, ['sx', 'sp', 'so']),
  bonus: bonusQuestions,
};

export const centers = [
  { id: 'heart', name: '心中心 · 情感', focus: '关系与价值感', groups: ['2', '3', '4'] },
  { id: 'head', name: '脑中心 · 思维', focus: '安全感与理解', groups: ['5', '6', '7'] },
  { id: 'gut', name: '腹中心 · 本能', focus: '边界与控制', groups: ['8', '9', '1'] },
];

export function validAnswer(value) {
  return Number.isInteger(value) && value >= 1 && value <= choices.length;
}

export function validBonusAnswer(questionId, value) {
  const q = bonusQuestions.find((item) => item.id === questionId);
  return Boolean(q && q.options.some((opt) => opt.value === value));
}

export function rankScores(questions, answers) {
  if (!questions.every(({ id }) => validAnswer(answers[id]))) return null;
  const scores = {};
  for (const { id, group } of questions) {
    scores[group] = (scores[group] ?? 0) + answers[id];
  }
  return Object.entries(scores)
    .map(([group, score]) => ({ group, score }))
    .sort((a, b) => b.score - a.score || a.group.localeCompare(b.group));
}

export function getWings(ranked, type) {
  const number = Number(type);
  const neighbors = [String(number === 1 ? 9 : number - 1), String(number === 9 ? 1 : number + 1)];
  return ranked.filter(({ group }) => neighbors.includes(group));
}

export function getTritype(ranked) {
  return centers
    .map(({ id, name, focus, groups }) => {
      const members = ranked.filter(({ group }) => groups.includes(group));
      return {
        id,
        name,
        focus,
        score: members[0].score,
        leaders: members.filter(({ score }) => score === members[0].score),
      };
    })
    .sort((a, b) => b.score - a.score);
}

export function isExtremeFlat(ranked) {
  if (!ranked || !ranked.length) return false;
  return ranked[0].score - ranked[ranked.length - 1].score <= closeGap;
}

export function getBonusEasterEgg(mainGroup, instinctRanked, bonusAnswers) {
  const topInstinct = instinctRanked?.[0]?.group ?? null;
  const subtypeKey = topInstinct ? `${topInstinct}${mainGroup}` : null;
  const subtype = subtypeKey ? subtypes[subtypeKey] : null;
  const roleChoice = bonusAnswers?.['bonus-0'];
  const nightChoice = bonusAnswers?.['bonus-1'];
  const rechargeChoice = bonusAnswers?.['bonus-2'];

  const prefixByInstinct = {
    sp: '深夜结界',
    so: '全场观测',
    sx: '高能共振',
  };
  const drop = bonusDrops[roleChoice] ?? bonusDrops.analyze;
  const prefix = prefixByInstinct[topInstinct] ?? '高维漫游';
  const title = `${prefix}${drop.suffix}`;
  const nightNote = nightFlavor[nightChoice] ?? nightFlavor.tabs;
  const rechargeLabels = {
    fortress: '独处关门充电型',
    deep: '深夜掏心回血型',
    win: '拿回掌控回血型',
    escape: '即刻开新副本型',
  };

  return {
    unlocked: Boolean(instinctRanked),
    subtypeKey,
    subtype,
    title,
    item: drop.item,
    effect: drop.effect,
    nightNote,
    rechargeTag: rechargeLabels[rechargeChoice] ?? '未知充能回路',
  };
}

export function buildShareHash(ranked, instinctRanked) {
  if (!ranked) return '';
  const main = ranked[0].group;
  const wing = getWings(ranked, main)[0].group;
  const inst = instinctRanked?.[0]?.group ?? 'xx';
  const tri = getTritype(ranked).map(({ leaders }) => leaders[0].group).join('');
  return `#r=${main}w${wing}-${inst}-${tri}`;
}

export function parseShareHash(hash) {
  const match = /^#r=([1-9])w([1-9])-(sp|so|sx|xx)-([1-9]{3})$/.exec(hash || '');
  if (!match) return null;
  const [, main, wing, instinct, tritype] = match;
  return {
    main,
    wing,
    instinct: instinct === 'xx' ? null : instinct,
    tritype,
    code: `${main}w${wing}${instinct === 'xx' ? '' : ` · ${instinct}${main}`} · ${tritype}`,
  };
}

export function getPairDynamic(typeA, typeB) {
  const a = Number(typeA);
  const b = Number(typeB);
  const key = a <= b ? `${a}-${b}` : `${b}-${a}`;
  const special = {
    '1-5': ['精密校准组', '零废话高效搭档：一个盯紧标准底线，一个看穿底层逻辑，合体后几乎没人能糊弄过去。'],
    '1-7': ['严谨与自由的跷跷板', '7 号负责把 1 号从过度紧绷里拽出来看风景，1 号负责帮 7 号把天马行空的点子真正落地。'],
    '2-5': ['热可可与观测塔', '像高冷侦探与唯一能不敲门送来热可可的搭档：一个教对方放松边界，一个帮对方守住自我。'],
    '2-8': ['温暖与锋芒的双向守护', '同样重情护短，一个用温柔托住后方，一个在前面直接替彼此遮风挡雨。'],
    '3-5': ['破壁与交付王牌', '5 号提供深水区洞见，3 号把它变成全场瞩目的成果——极少数能把想法打成现实的黄金配置。'],
    '4-5': ['深夜美学与深海哲学', '共享极高审美浓度与独处需求，不用刻意寒暄也能一拍即合聊到凌晨三点。'],
    '4-9': ['静水与造梦的治愈系', '9 号的松弛接得住 4 号的所有敏感起伏，4 号的真挚唤醒 9 号被搁置的热爱。'],
    '5-8': ['军师与破局者', '经典动漫王炸组合：5 号看清全局棋盘，8 号二话不说亲手劈开障碍，默契拉满。'],
    '6-9': ['最稳的后背托付', '彼此都没有花哨套路，忠诚与平和叠在一起，是能一起走很远的安全屋组合。'],
    '7-9': ['快乐漫游二人组', '一个不断发现好玩的新世界，一个微笑着陪你慢慢逛，在一起几乎自带度假滤镜。'],
  };
  if (a === b) {
    return ['同频镜像双子', `两位都是 ${a} 号：一个眼神就懂对方在纠结什么，但也要小心别把同一个盲区叠成双倍。`];
  }
  if (special[key]) return special[key];
  const centerA = types[String(a)].center;
  const centerB = types[String(b)].center;
  if (centerA === centerB) {
    return ['同中心共振搭档', `你们共享同一个底层频段，天然听得懂彼此的起心动念，交流成本极低。`];
  }
  return ['跨中心互补小队', `一个补足视角、一个补足行动方式，只要提前说清彼此的底线，组队上限极高。`];
}
