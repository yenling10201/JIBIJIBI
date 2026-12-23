import type { AiSuggestion } from './types';

interface PromptTemplate {
  pattern: RegExp;
  suggestions: (topic: string) => AiSuggestion[];
}

const DOMAIN_TEMPLATES: PromptTemplate[] = [
  {
    pattern: /(讀書|筆記|閱讀|章節|書|課程|學習|考試|複習)/,
    suggestions: (topic) => [
      { text: `${topic}的核心觀點`, emoji: '📚' },
      { text: '關鍵名詞與定義', emoji: '🔖' },
      { text: '實務案例與舉例', emoji: '💡' },
      { text: '疑問與延伸思考', emoji: '❓' },
      { text: '重點回顧與行動', emoji: '✅' },
    ],
  },
  {
    pattern: /(專案|企劃|計畫|產品|開發|系統|目標|任務|工作)/,
    suggestions: (topic) => [
      { text: `${topic}目標與範圍`, emoji: '🎯' },
      { text: '關鍵里程碑排程', emoji: '🗓️' },
      { text: '資源與分工配置', emoji: '🧩' },
      { text: '潛在風險與對策', emoji: '⚠️' },
      { text: '驗收指標（KPI）', emoji: '📈' },
    ],
  },
  {
    pattern: /(靈感|創意|點子|主題|內容|寫作|行銷|品牌|設計)/,
    suggestions: (topic) => [
      { text: '目標受眾與痛點', emoji: '👥' },
      { text: `${topic}獨特亮點`, emoji: '✨' },
      { text: '表現形式與素材', emoji: '🎨' },
      { text: '反直覺切入角度', emoji: '🚀' },
      { text: '快速驗證小實驗', emoji: '🧪' },
    ],
  },
  {
    pattern: /(旅行|旅遊|行程|生活|習慣|健康|運動|理財)/,
    suggestions: (topic) => [
      { text: `${topic}前置準備`, emoji: '🎒' },
      { text: '必做清單與亮點', emoji: '⭐' },
      { text: '預算與時間安排', emoji: '⏱️' },
      { text: '注意事項與備案', emoji: '📌' },
      { text: '心得紀錄與優化', emoji: '📝' },
    ],
  },
];

const GENERAL_SUGGESTIONS: ((topic: string) => AiSuggestion)[] = [
  (t) => ({ text: `${t}：核心定義與背景`, emoji: '🧭' }),
  (t) => ({ text: `${t}：關鍵構成要素`, emoji: '🧩' }),
  () => ({ text: '具體應用與案例', emoji: '💡' }),
  () => ({ text: '常見盲點與挑戰', emoji: '🔍' }),
  () => ({ text: '下一步行動清單', emoji: '🚀' }),
  () => ({ text: '延伸資源與參考', emoji: '📚' }),
  () => ({ text: '優缺點對照比較', emoji: '⚖️' }),
  () => ({ text: '核心結論與洞見', emoji: '⭐' }),
];

export function generateLocalBrainstorm(params: {
  rootText: string;
  nodeText: string;
  path: string[];
  existingChildren: string[];
}): AiSuggestion[] {
  const topic = params.nodeText.trim() || params.rootText.trim() || '主題';
  const shortTopic = topic.length > 8 ? `${topic.slice(0, 8)}` : topic;
  const combinedContext = [params.rootText, ...params.path, params.nodeText].join(' ');
  const existingSet = new Set(
    params.existingChildren.map((item) => item.trim().toLowerCase()),
  );

  const candidates: AiSuggestion[] = [];
  for (const template of DOMAIN_TEMPLATES) {
    if (template.pattern.test(combinedContext)) {
      candidates.push(...template.suggestions(shortTopic));
    }
  }
  for (const factory of GENERAL_SUGGESTIONS) {
    candidates.push(factory(shortTopic));
  }

  const picked: AiSuggestion[] = [];
  const pickedKeys = new Set<string>();
  for (const item of candidates) {
    const key = item.text.trim().toLowerCase();
    if (existingSet.has(key) || pickedKeys.has(key)) continue;
    pickedKeys.add(key);
    picked.push(item);
    if (picked.length >= 4) break;
  }
  return picked;
}

export function generateLocalNotes(params: {
  rootText: string;
  nodeText: string;
  path: string[];
  existingChildren: string[];
}): string {
  const topic = params.nodeText.trim() || '此節點';
  const contextLine =
    params.path.length > 1
      ? `脈絡定位：${params.path.join(' → ')}`
      : `核心主題：${params.rootText || topic}`;

  const childLines =
    params.existingChildren.length > 0
      ? params.existingChildren
          .slice(0, 4)
          .map((child, idx) => `${idx + 1}. ${child}：補充此分支的關鍵依據與例子。`)
      : [
          `1. 定義與核心：釐清「${topic}」最重要的本質與邊界。`,
          `2. 實務連結：寫下 1～2 個真實案例或書中佐證。`,
          `3. 行動轉化：思考如何把這個觀點應用到日常或下個專案。`,
        ];

  return [
    `【${topic} 重點摘要】`,
    contextLine,
    '',
    '重點拆解：',
    ...childLines,
    '',
    `延伸思考：如果只能保留「${topic}」當中的一個關鍵洞見，會是什麼？`,
  ].join('\n');
}
