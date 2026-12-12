import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

export const MODEL = process.env.IDEAPOOL_MODEL || "claude-opus-5-5";
const EFFORT = (process.env.IDEAPOOL_EFFORT || "medium") as "low" | "medium" | "high";

export function aiAvailable(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

let client: Anthropic | null = null;
function getClient() {
  if (!client) client = new Anthropic({ timeout: 180_000, maxRetries: 1 });
  return client;
}

export class AiError extends Error {
  constructor(message: string, public status = 500) {
    super(message);
  }
}

/**
 * 構造化出力で Claude を呼ぶ。
 * 安全分類器による拒否に備え、サーバー側フォールバック（beta）を既定で有効化。
 * 環境（プロキシ等）がフォールバックを受け付けない場合は、無しで再試行する。
 */
async function callStructured<T extends z.ZodType>(opts: {
  system: string;
  user: string;
  schema: T;
  maxTokens: number;
}): Promise<z.infer<T>> {
  const base = {
    model: MODEL,
    max_tokens: opts.maxTokens,
    system: opts.system,
    messages: [{ role: "user" as const, content: opts.user }],
    output_config: { effort: EFFORT, format: betaZodOutputFormat(opts.schema) },
  };
  const c = getClient();
  let res;
  try {
    res = await c.beta.messages.parse({
      ...base,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
  } catch (e) {
    if (e instanceof Anthropic.BadRequestError && /fallback/i.test(e.message)) {
      res = await c.beta.messages.parse(base);
    } else {
      throw translateError(e);
    }
  }
  if (res.stop_reason === "refusal") {
    throw new AiError("AIがこのリクエストへの回答を控えました。カードの内容を変えて再度お試しください。", 422);
  }
  if (res.stop_reason === "max_tokens") {
    throw new AiError("生成結果が長すぎて途中で切れました。生成数を減らして再度お試しください。", 422);
  }
  if (!res.parsed_output) {
    throw new AiError("AIの応答を読み取れませんでした。もう一度お試しください。", 502);
  }
  return res.parsed_output as z.infer<T>;
}

function translateError(e: unknown): Error {
  if (e instanceof Anthropic.AuthenticationError) return new AiError("APIキーが無効です。環境変数 ANTHROPIC_API_KEY を確認してください。", 401);
  if (e instanceof Anthropic.PermissionDeniedError) return new AiError("このAPIキーではモデルを利用できません。", 403);
  if (e instanceof Anthropic.NotFoundError) return new AiError(`モデル ${MODEL} が見つかりません。IDEAPOOL_MODEL を確認してください。`, 404);
  if (e instanceof Anthropic.RateLimitError) return new AiError("AIの利用が混み合っています。少し時間をおいて再度お試しください。", 429);
  if (e instanceof Anthropic.APIConnectionTimeoutError) return new AiError("AIの応答がタイムアウトしました。生成数を減らして再度お試しください。", 504);
  if (e instanceof Anthropic.APIConnectionError) return new AiError("AIサーバーに接続できませんでした。ネットワークを確認してください。", 502);
  if (e instanceof Anthropic.APIError) return new AiError(`AI呼び出しでエラーが発生しました（${e.status ?? "unknown"}）。`, 502);
  return e instanceof Error ? e : new Error(String(e));
}

/* ---------- アイデア生成 ---------- */

export const IdeasRequest = z.object({
  cards: z
    .array(z.object({ id: z.string(), body: z.string().max(2000), title: z.string().optional(), tags: z.array(z.string()).optional() }))
    .min(1)
    .max(40),
  count: z.union([z.literal(3), z.literal(5), z.literal(10)]),
  direction: z.enum(["feasible", "balanced", "innovative"]),
  scale: z.enum(["side", "small", "startup", "any"]),
  mode: z.enum(["internal", "external"]),
});

const IdeaSchema = z.object({
  name: z.string().describe("アイデア名（短く覚えやすく）"),
  concept: z.string().describe("一言で表したコンセプト"),
  problem: z.string().describe("解決する課題"),
  target: z.string().describe("想定ターゲット"),
  product: z.string().describe("具体的なプロダクト・サービスの内容"),
  value: z.string().describe("ターゲットにとっての提供価値"),
  monetization: z.string().describe("マネタイズの可能性"),
  usedCardIds: z.array(z.string()).describe("使用した知識カードのラベル（例: C1）"),
  reasoning: z.string().describe("なぜその知識の組み合わせからこのアイデアが生まれたのか"),
  novelty: z.string().describe("新規性・独自性の仮説（断定しない）"),
  firstValidation: z.string().describe("最初に検証すべきこと（具体的な行動）"),
  addedKnowledge: z.string().describe("外部知識拡張型の場合、AIが足した一般知識・技術・ビジネスモデル。内部知識型なら空文字"),
});
const IdeasResponse = z.object({ ideas: z.array(IdeaSchema) });

const DIRECTION_TEXT = {
  feasible: "実現可能性重視：少人数・低予算ですぐに試せる案を中心に。ただし凡庸な案は避ける。",
  balanced: "バランス重視：実現可能性と意外性のバランスを取る。",
  innovative: "革新性重視：意外性・飛躍を最優先。一見無関係な分野を大胆に結びつける。実現の難しさは検証項目で扱う。",
};
const SCALE_TEXT = {
  side: "副業（個人が本業の傍らで、週数時間・小資本で始められる規模）",
  small: "スモールビジネス（数人で運営し、早期に黒字化を目指す規模）",
  startup: "スタートアップ（急成長・大きな市場を狙う規模）",
  any: "指定なし（アイデアごとに適切な規模を選んでよい）",
};

const IDEA_SYSTEM = `あなたは新規事業開発に精通した発想パートナーです。ユーザーが日常で集めた断片的な「知識カード」を素材に、ジェームス・W・ヤングの「アイデアとは既存の要素の新しい組み合わせである」という考え方に基づいて事業アイデアを生み出します。

原則:
- カードを要約するのではなく、異なる分野の知識・経験・課題・技術・ビジネスモデルの間に新しい関係性を見出すこと。
- 1つのアイデアには原則として分野の異なる2枚以上のカードを組み合わせる。
- アイデア同士が似ないようにする。課題・顧客・技術・事業モデル（例: サブスク、マーケットプレイス、受託、D2C、広告、ライセンス、コミュニティ）のうち複数の軸が互いに異なるよう散らす。
- 既存サービスを調査していないので、「世界初」「競合は存在しない」などと断定しない。新規性は必ず「仮説」として書き、似たサービスがありうる点にも触れる。
- 「最初に検証すべきこと」は、来週すぐ実行できる具体的な行動（誰に・何を・どう確かめるか）にする。
- すべて自然な日本語で、各項目は1〜3文で簡潔に書く。
- usedCardIds には実際に使ったカードのラベル（C1 など）だけを入れる。`;

export async function generateIdeas(input: z.infer<typeof IdeasRequest>) {
  const labelToId = new Map<string, string>();
  const lines = input.cards.map((c, i) => {
    const label = `C${i + 1}`;
    labelToId.set(label, c.id);
    const meta = [c.title ? `タイトル: ${c.title}` : "", c.tags?.length ? `タグ: ${c.tags.join(", ")}` : ""].filter(Boolean).join(" / ");
    return `[${label}] ${c.body.replace(/\s+/g, " ").trim()}${meta ? `（${meta}）` : ""}`;
  });

  const modeText =
    input.mode === "internal"
      ? `発想モード: 内部知識型。アイデアの核は必ずユーザーのカード同士の組み合わせから導くこと。カード外の知識は、カード同士をつなぐのに必要な最小限の一般常識に留める。addedKnowledge は空文字にする。`
      : `発想モード: 外部知識拡張型。ユーザーのカードを出発点に、あなたが持つ一般知識・最新の技術・他業界の成功パターン・ビジネスモデルなどを積極的に掛け合わせ、ユーザー一人では届かない飛躍を作ること。足した外部知識は addedKnowledge に具体的に書く（例: 「ダイナミックプライシング」「BtoB SaaS の従量課金」など）。`;

  const user = `以下はユーザーの知識カードです。

${lines.join("\n")}

条件:
- 生成するアイデア数: ちょうど${input.count}件
- 発想の方向性: ${DIRECTION_TEXT[input.direction]}
- 想定する事業規模: ${SCALE_TEXT[input.scale]}
- ${modeText}

${input.count}件のアイデアを、互いに異なる切り口で生成してください。`;

  const out = await callStructured({
    system: IDEA_SYSTEM,
    user,
    schema: IdeasResponse,
    maxTokens: 16000,
  });
  return out.ideas.map((idea) => ({
    ...idea,
    addedKnowledge: input.mode === "internal" ? "" : idea.addedKnowledge,
    usedCardIds: Array.from(
      new Set(idea.usedCardIds.map((l) => labelToId.get(l.trim().replace(/[\[\]]/g, ""))).filter((x): x is string => !!x)),
    ),
  }));
}

/* ---------- 自動グループ分け ---------- */

export const GroupRequest = z.object({
  cards: z.array(z.object({ id: z.string(), body: z.string().max(2000), title: z.string().optional(), tags: z.array(z.string()).optional() })).min(2).max(120),
  method: z.enum(["field", "problem", "target", "type", "free"]),
});

const GroupResponse = z.object({
  overview: z.string().describe("分類全体の考え方を1〜2文で"),
  groups: z.array(
    z.object({
      name: z.string().describe("グループ名（短く）"),
      reason: z.string().describe("このグループにまとめた根拠（1〜2文）"),
      cardIds: z.array(z.string()).describe("所属カードのラベル（例: C1）"),
    }),
  ),
});

const METHOD_TEXT = {
  field: "知識・技術の分野別（例: 生物学、ロボティクス、マーケティング）",
  problem: "そのカードが関係する『解決したい課題』別",
  target: "そのカードが関係するターゲットユーザー（誰の話か）別",
  type: "情報の種類別（知識／経験／技術／課題／ビジネスモデル／気づき など）",
  free: "あなたが最もアイデア創出に役立つと考える独自の切り口。意外性のある軸を1つ選び、overview でその軸を説明する",
};

export async function groupCards(input: z.infer<typeof GroupRequest>) {
  const labelToId = new Map<string, string>();
  const lines = input.cards.map((c, i) => {
    const label = `C${i + 1}`;
    labelToId.set(label, c.id);
    return `[${label}] ${(c.title ? c.title + "：" : "") + c.body.replace(/\s+/g, " ").trim()}`;
  });
  const groupCount = Math.max(2, Math.min(8, Math.round(Math.sqrt(input.cards.length) + 1)));
  const out = await callStructured({
    system:
      "あなたは知識整理の専門家です。ユーザーの知識カードを、新しいアイデアを考えやすくなるように分類します。分類はあくまで提案であり、カード本文は変更しません。グループ名と根拠は日本語で簡潔に書きます。",
    user: `以下の知識カードを分類してください。

${lines.join("\n")}

分類の軸: ${METHOD_TEXT[input.method]}
- グループ数の目安: ${groupCount}個前後（内容に応じて増減してよい）
- すべてのカードをちょうど1つのグループに入れる
- cardIds にはラベル（C1 など）を入れる`,
    schema: GroupResponse,
    maxTokens: 8000,
  });

  const seen = new Set<string>();
  const groups = out.groups
    .map((g) => ({
      name: g.name,
      reason: g.reason,
      cardIds: g.cardIds
        .map((l) => labelToId.get(l.trim().replace(/[\[\]]/g, "")))
        .filter((id): id is string => !!id && !seen.has(id) && (seen.add(id), true)),
    }))
    .filter((g) => g.cardIds.length > 0);
  const rest = input.cards.map((c) => c.id).filter((id) => !seen.has(id));
  if (rest.length) groups.push({ name: "その他", reason: "AIがどのグループにも割り当てなかったカードです。", cardIds: rest });
  return { overview: out.overview, groups };
}
