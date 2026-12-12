import type { Card, Idea, WorkspaceData } from "./types";

const SAMPLE_TEXTS: { body: string; tags: string[]; daysAgo: number }[] = [
  { body: "昆虫の脚には効率的な運動機構が存在する。", tags: ["生物", "技術"], daysAgo: 40 },
  { body: "人工筋肉は柔軟な動作を実現できる可能性がある。", tags: ["技術", "ロボット"], daysAgo: 35 },
  { body: "ダンスイベントの情報は複数のSNSに分散している。", tags: ["課題", "イベント"], daysAgo: 30 },
  { body: "大学の研究室では慢性的な人手不足が課題になることがある。", tags: ["課題", "研究"], daysAgo: 28 },
  { body: "サブスクリプションは継続的な収益を生み出す。", tags: ["ビジネスモデル"], daysAgo: 25 },
  { body: "食品の廃棄には需要と供給の予測の難しさが関係する。", tags: ["課題", "食"], daysAgo: 21 },
  { body: "AIは大量の情報から関係性を抽出できる。", tags: ["技術", "AI"], daysAgo: 18 },
  { body: "深海生物は高圧環境に適応した身体構造を持つ。", tags: ["生物"], daysAgo: 14 },
  { body: "副業を始めたいが事業アイデアが浮かばない人がいる。", tags: ["課題", "人"], daysAgo: 10 },
  { body: "メモを取っても後から見返さないことがある。", tags: ["課題", "習慣"], daysAgo: 7 },
  { body: "キャラクター育成はアプリの継続利用の動機になり得る。", tags: ["体験", "習慣"], daysAgo: 4 },
  { body: "研究室では実験設備の導入に高額な費用がかかる。", tags: ["課題", "研究"], daysAgo: 2 },
];

export function buildSampleData(now = Date.now()): WorkspaceData {
  const DAY = 86400000;
  const cards: Card[] = SAMPLE_TEXTS.map((s, i) => ({
    id: `sample-${i + 1}`,
    body: s.body,
    tags: s.tags,
    createdAt: now - s.daysAgo * DAY,
    updatedAt: now - s.daysAgo * DAY,
    groupId: null,
    x: 80 + (i % 4) * 280,
    y: 80 + Math.floor(i / 4) * 200,
  }));

  const ideas: Idea[] = [
    {
      id: "sample-idea-1",
      name: "【サンプル】研究室シェアラボ・マッチング",
      concept: "使われていない実験設備と人手を、研究室同士で貸し借りできる仕組み",
      problem: "研究室の人手不足と、高額な実験設備の導入コスト",
      target: "中小規模の大学研究室、スタートアップの研究開発チーム",
      value: "設備投資を抑えつつ、必要なときに機材と人を確保できる",
      product: "設備の空き状況と技術補佐員のスキルを登録・予約できるWebサービス",
      monetization: "予約手数料、研究機関向けの月額プラン",
      reasoning: "「人手不足」と「設備費の高さ」という2つの研究室の課題を、サブスクリプションの考え方で束ねた",
      novelty: "（仮説）設備と人のシェアを同時に扱う点は、未調査のため独自性は検証が必要",
      firstValidation: "研究室5件に、使っていない設備と人手の悩みを聞き取る",
      note: "これは操作確認用のサンプルです。AIが生成したものではありません。",
      cardIds: ["sample-4", "sample-12", "sample-5"],
      cardSnapshots: [],
      favorite: false,
      source: "demo-template",
      createdAt: now - DAY,
      updatedAt: now - DAY,
    },
  ];
  ideas[0].cardSnapshots = ideas[0].cardIds.map((id) => ({
    id,
    body: cards.find((c) => c.id === id)!.body,
  }));

  return { cards, groups: [], ideas };
}
