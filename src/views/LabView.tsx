"use client";

import { AlertTriangle, Dices, FlaskConical, Hand, Lock, LockOpen, PenLine, Shuffle, Sparkles, Wand2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CardPicker, KnowledgeCard } from "@/components/cards";
import { GeneratedIdeaCard, IdeaForm } from "@/components/ideas";
import { Badge, Button, Empty, PageHeader, Segmented } from "@/components/ui";
import { autoSelectCards, fetchAiStatus, requestIdeas, templateIdeas, type AiStatus } from "@/lib/ai-client";
import { useStore } from "@/lib/store";
import type { AiMode, Card, Direction, GeneratedIdea, IdeaSource, Scale } from "@/lib/types";
import { cn, pickRandom } from "@/lib/util";

type Tab = "manual" | "random" | "ai";

export function LabView() {
  const preset = useStore((s) => s.labPreset);
  const setPreset = useStore((s) => s.setLabPreset);
  const cards = useStore((s) => s.cards);
  const [tab, setTab] = useState<Tab>(preset?.tab ?? "manual");
  const [manualIds, setManualIds] = useState<string[]>(preset?.tab === "manual" ? preset.cardIds : []);
  const [aiIds, setAiIds] = useState<string[]>(preset?.tab === "ai" ? preset.cardIds : []);

  useEffect(() => {
    if (preset) setPreset(null);
  }, [preset, setPreset]);

  const toAi = (ids: string[]) => {
    setAiIds(ids);
    setTab("ai");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-8 md:pt-10">
      <PageHeader title="Idea Lab" subtitle="知識を組み合わせて、新しい事業アイデアを考える" />
      <div className="mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1 sm:inline-grid sm:w-auto">
        {(
          [
            { v: "manual", label: "Manual Mix", sub: "自分で選ぶ", icon: Hand },
            { v: "random", label: "Random Mix", sub: "偶然に任せる", icon: Dices },
            { v: "ai", label: "AI Mix", sub: "AIと発想", icon: Sparkles },
          ] as const
        ).map((t) => (
          <button
            key={t.v}
            onClick={() => setTab(t.v)}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl px-3 py-2 transition sm:flex-row sm:gap-2 sm:px-4",
              tab === t.v ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink",
            )}
          >
            <t.icon className={cn("size-4", tab === t.v && "text-accent")} />
            <span className="text-[13px] font-semibold">{t.label}</span>
            <span className="hidden text-xs text-subtle lg:inline">{t.sub}</span>
          </button>
        ))}
      </div>

      {cards.length === 0 ? (
        <Empty
          icon={<FlaskConical className="size-6" />}
          title="素材となるカードがありません"
          action={
            <Link href="/">
              <Button variant="primary">カードを記録する</Button>
            </Link>
          }
        >
          まずは1〜2枚、気になったことを記録してみましょう。少ない枚数でもAIの発想支援を試せます。設定から「体験モード」を使うこともできます。
        </Empty>
      ) : (
        <>
          {tab === "manual" && <ManualMix ids={manualIds} setIds={setManualIds} onAi={toAi} />}
          {tab === "random" && <RandomMix onAi={toAi} />}
          {tab === "ai" && <AiMix initialIds={aiIds} />}
        </>
      )}
    </div>
  );
}

/* ---------------- Manual ---------------- */
function ManualMix({ ids, setIds, onAi }: { ids: string[]; setIds: (v: string[]) => void; onAi: (ids: string[]) => void }) {
  const cards = useStore((s) => s.cards);
  const selected = ids.map((id) => cards.find((c) => c.id === id)).filter((c): c is Card => !!c);
  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card lg:sticky lg:top-6 lg:self-start">
        <div className="mb-2 flex items-center justify-between text-sm font-semibold">
          組み合わせるカードを選ぶ
          {ids.length > 0 && (
            <button className="text-xs font-normal text-muted hover:text-ink" onClick={() => setIds([])}>
              クリア
            </button>
          )}
        </div>
        <CardPicker selected={ids} onChange={setIds} />
      </div>
      <div className="space-y-4">
        {selected.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center text-sm text-muted">
            左のリストからカードを2枚以上選ぶと、ここに並べて表示されます。
            <br />
            並べて眺めながら、共通点・矛盾・掛け合わせを考えてみましょう。
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {selected.map((c, i) => (
                <div key={c.id} className="relative">
                  <span className="absolute -top-2 -left-2 z-10 flex size-6 items-center justify-center rounded-full bg-ink text-xs font-bold text-bg">{i + 1}</span>
                  <KnowledgeCard card={c} />
                </div>
              ))}
            </div>
            <ThinkingPrompts />
            <div className="flex flex-wrap gap-2">
              <Button variant="soft" icon={<Sparkles className="size-4" />} onClick={() => onAi(ids)}>
                この組み合わせでAIにも聞く
              </Button>
            </div>
            <IdeaForm cardIds={ids} source="manual" />
          </>
        )}
      </div>
    </div>
  );
}

const PROMPTS = [
  "この2つに共通する「困りごと」は？",
  "Aの仕組みを、Bの世界に持ち込んだら？",
  "Aで困っている人に、Bは何を提供できる？",
  "これをサブスク／マッチング／道具にしたら？",
  "一番意外な組み合わせはどれとどれ？",
  "逆に、これらが全部うまくいかない状況は？",
];
function ThinkingPrompts() {
  const [i, setI] = useState(() => Math.floor(Math.random() * PROMPTS.length));
  return (
    <button
      onClick={() => setI((i + 1) % PROMPTS.length)}
      className="flex w-full items-center gap-2 rounded-xl bg-accent-soft px-4 py-2.5 text-left text-sm text-accent-text"
      title="クリックで別の問いへ"
    >
      <PenLine className="size-4 shrink-0" />
      <span className="flex-1">問い：{PROMPTS[i]}</span>
      <span className="text-xs opacity-70">次の問い →</span>
    </button>
  );
}

/* ---------------- Random ---------------- */
function RandomMix({ onAi }: { onAi: (ids: string[]) => void }) {
  const cards = useStore((s) => s.cards);
  const [n, setN] = useState(Math.min(3, Math.max(2, cards.length)));
  const [ids, setIds] = useState<string[]>(() => pickRandom(cards, Math.min(3, cards.length)).map((c) => c.id));
  const [locked, setLocked] = useState<string[]>([]);
  const [round, setRound] = useState(1);
  const [thinking, setThinking] = useState(false);

  const draw = useCallback(
    (count = n) => {
      const keep = locked.filter((id) => cards.some((c) => c.id === id)).slice(0, count);
      const rest = pickRandom(
        cards.filter((c) => !keep.includes(c.id) && !(cards.length - keep.length > count && ids.includes(c.id))),
        count - keep.length,
      );
      // 候補が不足する場合は直前と重複を許す
      const fill = rest.length < count - keep.length ? pickRandom(cards.filter((c) => !keep.includes(c.id)), count - keep.length) : rest;
      setIds([...keep, ...fill.map((c) => c.id)]);
      setRound((r) => r + 1);
      setThinking(false);
    },
    [cards, ids, locked, n],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, button")) return;
      if (e.key === " " || e.key === "r") {
        e.preventDefault();
        draw();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draw]);

  const shown = ids.map((id) => cards.find((c) => c.id === id)).filter((c): c is Card => !!c);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted">枚数</span>
        <Segmented
          value={n}
          onChange={(v) => {
            setN(v);
            draw(v);
          }}
          options={[2, 3, 4, 5].filter((x) => x <= Math.max(2, cards.length)).map((x) => ({ value: x, label: `${x}枚` }))}
        />
        <Button variant="primary" size="lg" icon={<Shuffle className="size-4" />} onClick={() => draw()} className="ml-auto" disabled={cards.length < 2}>
          再抽選
        </Button>
      </div>
      {cards.length < 2 && <p className="text-sm text-muted">ランダムな組み合わせには2枚以上のカードが必要です。</p>}
      <div key={round} className={cn("grid gap-3", shown.length <= 2 ? "sm:grid-cols-2" : shown.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3")}>
        {shown.map((c, i) => {
          const isLocked = locked.includes(c.id);
          return (
            <div key={c.id} className="anim-pop relative" style={{ animationDelay: `${i * 60}ms` }}>
              <KnowledgeCard card={c} className={cn("h-full", isLocked && "border-accent")} />
              <button
                onClick={() => setLocked((l) => (isLocked ? l.filter((x) => x !== c.id) : [...l, c.id]))}
                className={cn("absolute top-2 right-2 rounded-lg p-1.5", isLocked ? "bg-accent text-white" : "text-subtle hover:bg-surface-2 hover:text-ink")}
                title={isLocked ? "固定を解除" : "このカードを固定して再抽選"}
                aria-label={isLocked ? "固定を解除" : "固定"}
              >
                {isLocked ? <Lock className="size-3.5" /> : <LockOpen className="size-3.5" />}
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-subtle">
        {round}回目の組み合わせ・🔒でカードを固定すると残りだけを引き直せます・スペースキーでも再抽選できます
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<PenLine className="size-4" />} onClick={() => setThinking(true)} disabled={shown.length < 1}>
          この組み合わせで考える
        </Button>
        <Button variant="soft" icon={<Sparkles className="size-4" />} onClick={() => onAi(ids)} disabled={shown.length < 1}>
          AIに発想させる
        </Button>
      </div>
      {thinking && (
        <div className="anim-pop space-y-3">
          <ThinkingPrompts />
          <IdeaForm cardIds={ids} source="random" onSaved={() => setThinking(false)} />
        </div>
      )}
    </div>
  );
}

/* ---------------- AI ---------------- */
type RunResult = { mode: AiMode | "template"; ideas: GeneratedIdea[]; error?: string; loading?: boolean };
type LastRun = { cardIds: string[]; results: RunResult[]; settings: string };
let lastRun: LastRun | null = null; // ページ遷移しても直近の結果を残す（セッション内）

function AiMix({ initialIds }: { initialIds: string[] }) {
  const cards = useStore((s) => s.cards);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [selMode, setSelMode] = useState<"auto" | "manual">(initialIds.length ? "manual" : "auto");
  const [manualIds, setManualIds] = useState<string[]>(initialIds);
  const [autoN, setAutoN] = useState(Math.min(8, cards.length));
  const [count, setCount] = useState<3 | 5 | 10>(5);
  const [direction, setDirection] = useState<Direction>("balanced");
  const [scale, setScale] = useState<Scale>("any");
  const [mode, setMode] = useState<AiMode | "compare">("internal");
  const [run, setRun] = useState<LastRun | null>(lastRun);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetchAiStatus().then(setStatus);
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    lastRun = run;
  }, [run]);

  const cardsById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const loading = run?.results.some((r) => r.loading) ?? false;

  const generate = async (useTemplate = false) => {
    const chosen = selMode === "manual" ? manualIds.map((id) => cardsById.get(id)).filter((c): c is Card => !!c) : autoSelectCards(cards, autoN);
    if (!chosen.length) return;
    const modes: AiMode[] = mode === "compare" ? ["internal", "external"] : [mode];
    const settingsLabel = `${count}件・${DIRECTIONS.find((d) => d.value === direction)!.label}・${SCALES.find((s) => s.value === scale)!.label}`;
    if (useTemplate || !status?.available) {
      setRun({
        cardIds: chosen.map((c) => c.id),
        settings: settingsLabel,
        results: [{ mode: "template", ideas: templateIdeas(chosen, count, modes[0]) }],
      });
      return;
    }
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const base: LastRun = { cardIds: chosen.map((c) => c.id), settings: settingsLabel, results: modes.map((m) => ({ mode: m, ideas: [], loading: true })) };
    setRun(base);
    await Promise.all(
      modes.map(async (m, i) => {
        let res: RunResult;
        try {
          res = { mode: m, ideas: await requestIdeas({ cards: chosen, count, direction, scale, mode: m }, ac.signal) };
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
          res = { mode: m, ideas: [], error: (e as Error).message };
        }
        setRun((r) => (r && r.cardIds === base.cardIds ? { ...r, results: r.results.map((x, j) => (j === i ? res : x)) } : r));
      }),
    );
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <Setting label="使用する知識カード">
              <Segmented
                value={selMode}
                onChange={setSelMode}
                options={[
                  { value: "auto", label: "自動選択" },
                  { value: "manual", label: `手動選択${manualIds.length ? `（${manualIds.length}）` : ""}` },
                ]}
              />
            </Setting>
            {selMode === "auto" ? (
              <Setting label={`使用するカードの枚数：${autoN}枚`} hint={`全${cards.length}枚から、分野・新旧が偏らないように選びます`}>
                <input
                  type="range"
                  min={1}
                  max={Math.min(30, cards.length)}
                  value={autoN}
                  onChange={(e) => setAutoN(Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
              </Setting>
            ) : (
              <CardPicker selected={manualIds} onChange={setManualIds} max={30} />
            )}
          </div>
          <div className="space-y-4">
            <Setting label="生成するアイデア数">
              <Segmented value={count} onChange={setCount} options={[3, 5, 10].map((v) => ({ value: v as 3 | 5 | 10, label: `${v}件` }))} />
            </Setting>
            <Setting label="発想の方向性">
              <Segmented value={direction} onChange={setDirection} options={DIRECTIONS} />
            </Setting>
            <Setting label="想定する事業規模">
              <Segmented value={scale} onChange={setScale} options={SCALES} />
            </Setting>
            <Setting label="AI発想モード" hint="どちらが良いアイデアにつながるかは未検証です。比較してみてください">
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { value: "internal", label: "A. 内部知識型" },
                  { value: "external", label: "B. 外部知識拡張型" },
                  { value: "compare", label: "A・Bを比較" },
                ]}
              />
              <p className="mt-1.5 text-xs text-muted">
                {mode === "internal" && "あなたが貯めた知識だけを発想の素材にします。"}
                {mode === "external" && "あなたの知識に、AIが持つ一般知識・技術・ビジネスモデルを掛け合わせます。"}
                {mode === "compare" && "同じカード・同じ条件で、AとBを同時に生成して並べます。"}
              </p>
            </Setting>
          </div>
        </div>

        {status && !status.available && (
          <div className="mt-4 flex gap-2 rounded-xl bg-[var(--g-amber-bg)] px-3 py-2.5 text-[13px] text-[var(--g-amber-text)]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              AIが未設定です（サーバーの環境変数 <code>ANTHROPIC_API_KEY</code> が必要。設定方法はREADME参照）。
              下のボタンでは、動作確認用に<b>テンプレートによる機械的な組み合わせ</b>を表示します（AI生成ではありません）。
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          {selMode === "manual" && manualIds.length === 0 && <span className="text-xs text-muted">カードを1枚以上選んでください</span>}
          <Button
            variant="primary"
            size="lg"
            loading={loading}
            disabled={selMode === "manual" && manualIds.length === 0}
            icon={status?.available === false ? <Wand2 className="size-4" /> : <Sparkles className="size-4" />}
            onClick={() => generate()}
          >
            {loading ? "生成中…" : status?.available === false ? "テンプレートで試す" : "アイデアを生成"}
          </Button>
        </div>
      </div>

      {run && (
        <div className="space-y-3">
          <details className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
            <summary className="cursor-pointer text-muted">
              今回の素材：{run.cardIds.length}枚のカード・{run.settings}
            </summary>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {run.cardIds.map((id) => {
                const c = cardsById.get(id);
                return c ? (
                  <span key={id} className="rounded-lg bg-surface-2 px-2 py-1 text-xs">
                    {c.title || c.body.slice(0, 40)}
                  </span>
                ) : null;
              })}
            </div>
          </details>
          <div className={cn("grid gap-5", run.results.length > 1 && "xl:grid-cols-2")}>
            {run.results.map((r) => (
              <ResultColumn key={r.mode} result={r} cardsById={cardsById} cardIds={run.cardIds} compare={run.results.length > 1} onRetry={() => generate()} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: "feasible", label: "実現可能性重視" },
  { value: "balanced", label: "バランス重視" },
  { value: "innovative", label: "革新性重視" },
];
const SCALES: { value: Scale; label: string }[] = [
  { value: "side", label: "副業" },
  { value: "small", label: "スモールビジネス" },
  { value: "startup", label: "スタートアップ" },
  { value: "any", label: "指定なし" },
];

function Setting({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-[13px] font-semibold">{label}</div>
      {children}
      {hint && <div className="mt-1 text-xs text-subtle">{hint}</div>}
    </div>
  );
}

const MODE_TITLE: Record<RunResult["mode"], string> = {
  internal: "A. 内部知識型",
  external: "B. 外部知識拡張型",
  template: "テンプレート出力（AIではありません）",
};

function ResultColumn({
  result,
  cardsById,
  cardIds,
  compare,
  onRetry,
}: {
  result: RunResult;
  cardsById: Map<string, Card>;
  cardIds: string[];
  compare: boolean;
  onRetry: () => void;
}) {
  const source: IdeaSource = result.mode === "template" ? "demo-template" : result.mode === "internal" ? "ai-internal" : "ai-external";
  return (
    <div className="min-w-0 space-y-3">
      {(compare || result.mode === "template") && (
        <div className="flex items-center gap-2">
          <Badge tone={result.mode === "template" ? "warn" : "accent"}>{MODE_TITLE[result.mode]}</Badge>
        </div>
      )}
      {result.loading && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-muted">
            <Sparkles className="size-4 animate-pulse text-accent" />
            知識の間にある新しい関係を探しています…（数十秒かかることがあります）
          </p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-36 rounded-2xl" />
          ))}
        </div>
      )}
      {result.error && (
        <div className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {result.error}
          <Button size="sm" variant="secondary" className="ml-3" onClick={onRetry}>
            再試行
          </Button>
        </div>
      )}
      {result.ideas.map((idea, i) => (
        <GeneratedIdeaCard key={i} idea={idea} index={i} source={source} cardsById={cardsById} fallbackCardIds={cardIds} />
      ))}
    </div>
  );
}
