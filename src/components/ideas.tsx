"use client";

import { Bookmark, BookmarkCheck, ChevronDown, Layers3 } from "lucide-react";
import { useState } from "react";
import { useStore } from "@/lib/store";
import type { Card, GeneratedIdea, IdeaSource } from "@/lib/types";
import { cardLabel, cn } from "@/lib/util";
import { Badge, Button, Field, inputCls, toast } from "./ui";

export const SOURCE_LABEL: Record<IdeaSource, string> = {
  manual: "自分で考えた",
  random: "ランダムから",
  "ai-internal": "AI・内部知識型",
  "ai-external": "AI・外部知識拡張型",
  "demo-template": "サンプル（AI生成ではありません）",
};

export function IdeaForm({ cardIds, source, onSaved }: { cardIds: string[]; source: IdeaSource; onSaved?: () => void }) {
  const saveIdea = useStore((s) => s.saveIdea);
  const empty = { name: "", concept: "", problem: "", target: "", value: "", monetization: "", note: "" };
  const [f, setF] = useState(empty);
  const [more, setMore] = useState(false);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const save = () => {
    if (!f.name.trim()) return;
    saveIdea({
      name: f.name.trim(),
      concept: f.concept,
      problem: f.problem,
      target: f.target,
      value: f.value,
      product: "",
      monetization: f.monetization,
      reasoning: "",
      novelty: "",
      firstValidation: "",
      note: f.note,
      cardIds,
      source,
    });
    setF(empty);
    setMore(false);
    toast("アイデアを保存しました");
    onSaved?.();
  };

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
      <div className="text-sm font-semibold">ひらめきを記録する</div>
      <Field label="アイデア名" hint="必須">
        <input value={f.name} onChange={set("name")} className={inputCls} placeholder="一言でいうと？" />
      </Field>
      <Field label="概要">
        <textarea value={f.concept} onChange={set("concept")} rows={2} className={inputCls} placeholder="どんなアイデア？" />
      </Field>
      {!more ? (
        <button onClick={() => setMore(true)} className="flex items-center gap-1 text-[13px] text-accent-text hover:underline">
          <ChevronDown className="size-3.5" /> 課題・対象ユーザー・提供価値・収益化も書く（任意）
        </button>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="解決する課題">
            <textarea value={f.problem} onChange={set("problem")} rows={2} className={inputCls} />
          </Field>
          <Field label="対象ユーザー">
            <textarea value={f.target} onChange={set("target")} rows={2} className={inputCls} />
          </Field>
          <Field label="提供価値">
            <textarea value={f.value} onChange={set("value")} rows={2} className={inputCls} />
          </Field>
          <Field label="収益化の可能性">
            <textarea value={f.monetization} onChange={set("monetization")} rows={2} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="メモ">
              <textarea value={f.note} onChange={set("note")} rows={2} className={inputCls} />
            </Field>
          </div>
        </div>
      )}
      <div className="flex justify-end">
        <Button variant="primary" onClick={save} disabled={!f.name.trim()}>
          アイデアとして保存
        </Button>
      </div>
    </div>
  );
}

const FIELDS: { key: keyof GeneratedIdea; label: string }[] = [
  { key: "problem", label: "解決する課題" },
  { key: "target", label: "想定ターゲット" },
  { key: "product", label: "プロダクト・サービスの内容" },
  { key: "value", label: "提供価値" },
  { key: "monetization", label: "マネタイズの可能性" },
  { key: "reasoning", label: "なぜこの組み合わせから生まれたか" },
  { key: "addedKnowledge", label: "AIが足した外部知識" },
  { key: "novelty", label: "新規性・独自性の仮説" },
  { key: "firstValidation", label: "最初に検証すべきこと" },
];

export function GeneratedIdeaCard({
  idea,
  index,
  source,
  cardsById,
  fallbackCardIds,
}: {
  idea: GeneratedIdea;
  index: number;
  source: IdeaSource;
  cardsById: Map<string, Card>;
  fallbackCardIds: string[];
}) {
  const saveIdea = useStore((s) => s.saveIdea);
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(index < 2);
  const used = (idea.usedCardIds.length ? idea.usedCardIds : fallbackCardIds).map((id) => cardsById.get(id)).filter((c): c is Card => !!c);

  return (
    <article className="anim-pop flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5" style={{ animationDelay: `${index * 50}ms` }}>
      <div className="mb-1 flex items-start gap-2">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-xs font-bold text-accent-text">{index + 1}</span>
        <h3 className="flex-1 text-[16px] leading-snug font-bold">{idea.name}</h3>
        <Button
          size="sm"
          variant={saved ? "soft" : "secondary"}
          icon={saved ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />}
          disabled={saved}
          onClick={() => {
            saveIdea({
              name: idea.name,
              concept: idea.concept,
              problem: idea.problem,
              target: idea.target,
              value: idea.value,
              product: idea.product,
              monetization: idea.monetization,
              reasoning: idea.reasoning,
              novelty: idea.novelty,
              firstValidation: idea.firstValidation,
              addedKnowledge: idea.addedKnowledge,
              cardIds: used.map((c) => c.id),
              source,
            });
            setSaved(true);
            toast("アイデア保管庫に保存しました");
          }}
        >
          {saved ? "保存済み" : "保存"}
        </Button>
      </div>
      <p className="mb-3 pl-8 text-[14px] text-accent-text">{idea.concept}</p>

      <div className="mb-3 flex flex-wrap items-center gap-1.5 pl-8">
        <Layers3 className="size-3.5 text-subtle" />
        {used.map((c) => (
          <span key={c.id} className="max-w-full truncate rounded-full bg-surface-2 px-2 py-0.5 text-[11.5px] text-muted" title={c.body}>
            {cardLabel(c, 22)}
          </span>
        ))}
      </div>

      <dl className={cn("grid gap-x-4 gap-y-2.5 pl-8 text-[13.5px] sm:grid-cols-2", !open && "hidden")}>
        {FIELDS.filter((f) => idea[f.key]).map((f) => (
          <div key={f.key} className={cn(["reasoning", "product", "novelty", "addedKnowledge"].includes(f.key) && "sm:col-span-2")}>
            <dt className="text-[11.5px] font-semibold text-subtle">{f.label}</dt>
            <dd className="mt-0.5 leading-relaxed">{String(idea[f.key])}</dd>
          </div>
        ))}
      </dl>
      <button onClick={() => setOpen(!open)} className="mt-3 flex items-center gap-1 self-start pl-8 text-xs text-muted hover:text-ink">
        <ChevronDown className={cn("size-3.5 transition", open && "rotate-180")} />
        {open ? "たたむ" : "詳細を見る（課題・ターゲット・収益化・検証方法など）"}
      </button>
      {source === "demo-template" && (
        <div className="mt-2 pl-8">
          <Badge tone="warn">テンプレートによる動作確認用の出力です（AI生成ではありません）</Badge>
        </div>
      )}
    </article>
  );
}
