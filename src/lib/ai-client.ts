"use client";

import type { AiMode, Card, Direction, GeneratedIdea, GroupMethod, ProposedGroup, Scale } from "./types";
import { cardLabel, shuffle } from "./util";

export interface AiStatus {
  available: boolean;
  model: string | null;
}

let statusCache: Promise<AiStatus> | null = null;
export function fetchAiStatus(force = false): Promise<AiStatus> {
  if (!statusCache || force) {
    statusCache = fetch("/api/ai/status", { cache: "no-store" })
      .then((r) => r.json() as Promise<AiStatus>)
      .catch(() => ({ available: false, model: null }));
  }
  return statusCache;
}

export class AiRequestError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
  }
}

function toPayload(cards: Card[]) {
  return cards.map((c) => ({ id: c.id, body: c.body.slice(0, 2000), title: c.title, tags: c.tags }));
}

async function post<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new AiRequestError("サーバーに接続できませんでした。");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AiRequestError(data.error ?? `エラーが発生しました（${res.status}）`, data.code);
  return data as T;
}

export async function requestIdeas(
  params: { cards: Card[]; count: 3 | 5 | 10; direction: Direction; scale: Scale; mode: AiMode },
  signal?: AbortSignal,
): Promise<GeneratedIdea[]> {
  const data = await post<{ ideas: GeneratedIdea[] }>(
    "/api/ai/ideas",
    { ...params, cards: toPayload(params.cards) },
    signal,
  );
  return data.ideas;
}

export async function requestGrouping(
  cards: Card[],
  method: GroupMethod,
  signal?: AbortSignal,
): Promise<{ overview: string; groups: ProposedGroup[] }> {
  return post("/api/ai/group", { cards: toPayload(cards), method }, signal);
}

/* ------------------------------------------------------------------
 * AI 未接続時の動作確認用（AIではありません）
 * ------------------------------------------------------------------ */

const MODELS = ["サブスクリプション", "マッチングプラットフォーム", "コミュニティ会員制", "受託・代行サービス", "データ提供", "ワークショップ・講座"];
const TARGETS = ["大学生", "副業を始めたい会社員", "地域の小規模事業者", "研究者", "子育て中の保護者", "趣味のコミュニティ運営者"];

export function templateIdeas(cards: Card[], count: number, mode: AiMode): GeneratedIdea[] {
  const out: GeneratedIdea[] = [];
  const models = shuffle(MODELS);
  const targets = shuffle(TARGETS);
  for (let i = 0; i < count && cards.length > 0; i++) {
    const k = Math.min(cards.length, 2 + (i % 2));
    const picked = shuffle(cards).slice(0, k);
    const a = cardLabel(picked[0], 28);
    const b = picked[1] ? cardLabel(picked[1], 28) : "";
    const model = models[i % models.length];
    const target = targets[i % targets.length];
    out.push({
      name: `【テンプレート】${cardLabel(picked[0], 12)} × ${b ? cardLabel(picked[1], 12) : model}`,
      concept: `「${a}」と「${b || "身近な課題"}」を掛け合わせた${model}型のサービス`,
      problem: `${target}が「${b || a}」に関して感じている不便さ`,
      target,
      product: `「${a}」の考え方を応用し、${target}向けに${model}として提供する`,
      value: "これまで結びつかなかった知識を組み合わせた解決策を得られる",
      monetization: `${model}による収益化`,
      usedCardIds: picked.map((c) => c.id),
      reasoning: "（テンプレートによる機械的な組み合わせです。AIによる分析ではありません）",
      novelty: "（仮説）未検証。AIを設定すると、根拠のある仮説が生成されます。",
      firstValidation: `${target}5人に、この課題を実際に感じているか聞いてみる`,
      addedKnowledge: mode === "external" ? `一般的なビジネスモデル: ${model}` : "",
    });
  }
  return out;
}

const TYPE_RULES: { name: string; re: RegExp }[] = [
  { name: "課題・困りごと", re: /課題|不足|難し|困|不便|ない|面倒|浮かばない|かかる|分散|廃棄/ },
  { name: "ビジネスモデル", re: /収益|サブスク|課金|売上|ビジネス|マネタイズ|市場|継続利用/ },
  { name: "技術", re: /AI|技術|人工|ロボ|アプリ|データ|システム|アルゴリズム|センサ/ },
  { name: "自然・生物", re: /生物|昆虫|動物|植物|深海|自然|細胞/ },
];

export function localGrouping(cards: Card[], method: GroupMethod): { overview: string; groups: ProposedGroup[] } {
  const buckets = new Map<string, string[]>();
  const push = (k: string, id: string) => buckets.set(k, [...(buckets.get(k) ?? []), id]);
  if (method === "type" || method === "problem" || method === "free") {
    for (const c of cards) {
      const rule = TYPE_RULES.find((r) => r.re.test(c.body + (c.title ?? "")));
      push(rule?.name ?? "その他の気づき", c.id);
    }
  } else {
    for (const c of cards) push(c.tags[0] ?? "タグなし", c.id);
  }
  return {
    overview: "【簡易分類】AI未接続のため、キーワードやタグによる機械的な分類です。AIによる分析ではありません。",
    groups: Array.from(buckets.entries()).map(([name, ids]) => ({
      name,
      reason: method === "field" || method === "target" ? `タグ「${name}」が付いたカード（簡易分類）` : `キーワードによる簡易分類`,
      cardIds: ids,
    })),
  };
}

/** AI 自動選択: グループ・新旧が偏らないようにカードを選ぶ */
export function autoSelectCards(cards: Card[], n: number): Card[] {
  if (cards.length <= n) return shuffle(cards);
  const byGroup = new Map<string, Card[]>();
  for (const c of shuffle(cards)) {
    const k = c.groupId ?? c.tags[0] ?? "_";
    byGroup.set(k, [...(byGroup.get(k) ?? []), c]);
  }
  const lists = shuffle(Array.from(byGroup.values()));
  const picked: Card[] = [];
  // 最近のカードを1枚は必ず含める（新しい知識と古い知識の出会い）
  const recent = [...cards].sort((a, b) => b.createdAt - a.createdAt)[0];
  picked.push(recent);
  while (picked.length < n) {
    let added = false;
    for (const l of lists) {
      const c = l.shift();
      if (c && !picked.includes(c)) {
        picked.push(c);
        added = true;
        if (picked.length >= n) break;
      }
    }
    if (!added) break;
  }
  return picked;
}
